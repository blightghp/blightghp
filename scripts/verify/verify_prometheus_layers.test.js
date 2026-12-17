import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { LINT_DEBT, parseManifest, parseWorkspaceSources, verifyPrometheusLayers } from "./verify_prometheus_layers.js";

const workspaces = [];

function crate(root, member, manifest, source = "#![forbid(unsafe_code)]\n") {
  mkdirSync(path.join(root, member, "src"), { recursive: true });
  writeFileSync(path.join(root, member, "Cargo.toml"), manifest);
  writeFileSync(path.join(root, member, "src", "lib.rs"), source);
}

function workspace(members, extra = "") {
  // O verificador exige que paths fiquem dentro do repositório; a fixture vive
  // em prometheus/target para herdar essa raiz sem tocar no workspace real.
  const base = path.resolve("prometheus", "target");
  mkdirSync(base, { recursive: true });
  const root = mkdtempSync(path.join(base, "layers-"));
  workspaces.push(root);
  writeFileSync(
    path.join(root, "Cargo.toml"),
    `[workspace]\nmembers = [\n${members.map((member) => `  "${member}",`).join("\n")}\n]\n${extra}`,
  );
  return root;
}

const lints = "\n[lints]\nworkspace = true\n";

afterEach(() => {
  for (const root of workspaces.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("parseManifest", () => {
  it("reads inline and table dependencies", () => {
    const parsed = parseManifest(
      '[package]\nname = "x"\n\n[dependencies]\na = { workspace = true }\n\n[dev-dependencies.b]\npath = "../b"\n\n[lints]\nworkspace = true\n',
    );
    expect(parsed.name).toBe("x");
    expect(parsed.lintsWorkspace).toBe(true);
    expect(parsed.dependencies.map((dependency) => dependency.name)).toEqual(["a", "b"]);
    expect(parsed.dependencies[1].spec).toContain('path = "../b"');
  });

  it("folds dotted keys, reads renames and ignores array-of-tables sections", () => {
    const parsed = parseManifest(
      '[package]\nname = "x"\n\n[dependencies]\nhigh.workspace = true\nhigh.features = ["a"]\ngfx = { package = "high", workspace = true } # renamed\n\n[[bench]]\nname = "throughput"\nharness = false\n',
    );
    expect(parsed.name).toBe("x");
    expect(parsed.dependencies.map((dependency) => [dependency.name, dependency.package])).toEqual([
      ["high", "high"],
      ["gfx", "high"],
    ]);
    expect(parsed.dependencies[0].spec).toContain("workspace = true");
  });

  it("reads workspace dependencies, patch and replace sources", () => {
    const sources = parseWorkspaceSources(
      '[workspace]\nmembers = []\n[workspace.dependencies]\na = { path = "x" }\n[workspace.dependencies.b]\ngit = "https://example.invalid/b"\n[patch.crates-io]\nc.git = "https://example.invalid/c"\n[replace]\n"d:1.0.0" = { path = "y" }\n',
    );
    expect(sources.map((source) => [source.kind, source.name])).toEqual([
      ["workspace.dependencies", "a"],
      ["workspace.dependencies", "b"],
      ["patch.crates-io", "c"],
      ["replace", "d:1.0.0"],
    ]);
  });
});

describe("verifyPrometheusLayers", () => {
  it("accepts the real workspace", () => {
    expect(verifyPrometheusLayers()).toEqual([]);
  });

  it("rejects an upward dependency and an unknown layer", () => {
    const root = workspace(["crates/foundation/low", "crates/gpu/high", "crates/misc/stray"]);
    crate(root, "crates/foundation/low", `[package]\nname = "low"\n[dependencies]\nhigh = { path = "../../gpu/high" }\n${lints}`);
    crate(root, "crates/gpu/high", `[package]\nname = "high"\n${lints}`);
    crate(root, "crates/misc/stray", `[package]\nname = "stray"\n${lints}`);
    const errors = verifyPrometheusLayers(root).join("\n");
    expect(errors).toMatch(/PX-L03 dependencies on high \(gpu\) points above foundation/u);
    expect(errors).toMatch(/PX-L01/u);
  });

  it("rejects science links outside apps, git sources and escaping paths", () => {
    const root = workspace(["crates/substrate/port"]);
    crate(
      root,
      "crates/substrate/port",
      `[package]\nname = "port"\n[dependencies]\nbrain-engine = { path = "../../../../../../crates/brain-engine" }\nlab = { git = "https://example.invalid/lab" }\nfar = { path = "../../../../../../../outside" }\n${lints}`,
    );
    const errors = verifyPrometheusLayers(root).join("\n");
    expect(errors).toMatch(/PX-L04/u);
    expect(errors).toMatch(/PX-L05 git dependency lab/u);
    expect(errors).toMatch(/PX-L05 path dependency far leaves the repository/u);
  });

  it("checks sources declared in the workspace manifest, patch and replace", () => {
    const root = workspace(
      ["crates/foundation/low"],
      '[workspace.dependencies]\nlab = { git = "https://example.invalid/lab" }\nfar = { path = "../../../../outside" }\n[patch.crates-io]\nglam = { git = "https://example.invalid/glam" }\n[replace]\n"half:2.0.0" = { path = "../../../../elsewhere" }\n',
    );
    crate(root, "crates/foundation/low", `[package]\nname = "low"\n[dependencies]\nlab = { workspace = true }\n${lints}`);
    const errors = verifyPrometheusLayers(root).join("\n");
    expect(errors).toMatch(/\[workspace\.dependencies\]: PX-L05 git dependency lab/u);
    expect(errors).toMatch(/\[workspace\.dependencies\]: PX-L05 path dependency far leaves the repository/u);
    expect(errors).toMatch(/\[patch\.crates-io\]: PX-L05 git dependency glam/u);
    expect(errors).toMatch(/\[replace\]: PX-L05 path dependency half:2\.0\.0 leaves the repository/u);
  });

  it("resolves dotted keys and renames before checking layers and science links", () => {
    const root = workspace(
      ["crates/foundation/low", "crates/gpu/high"],
      '[workspace.dependencies]\nhigh = { path = "crates/gpu/high" }\nscience = { package = "brain-engine", path = "../../../crates/brain-engine" }\n',
    );
    crate(
      root,
      "crates/foundation/low",
      `[package]\nname = "low"\n[dependencies]\nhigh.workspace = true\ngfx = { package = "high", path = "../../gpu/high" }\nscience = { workspace = true }\n${lints}`,
    );
    crate(root, "crates/gpu/high", `[package]\nname = "high"\n${lints}`);
    const errors = verifyPrometheusLayers(root);
    expect(errors.filter((error) => /PX-L03 dependencies on high \(gpu\)/u.test(error))).toHaveLength(2);
    expect(errors.join("\n")).toMatch(/PX-L04/u);
  });

  it("rejects cargo config that redirects sources", () => {
    const root = workspace(["crates/foundation/low"]);
    crate(root, "crates/foundation/low", `[package]\nname = "low"\n${lints}`);
    mkdirSync(path.join(root, ".cargo"), { recursive: true });
    writeFileSync(path.join(root, ".cargo", "config.toml"), 'paths = ["../../elsewhere"]\n');
    expect(verifyPrometheusLayers(root).join("\n")).toMatch(/PX-L05 cargo config must not redirect sources/u);
  });

  it("rejects missing lints, unsafe and product vocabulary in engine crates", () => {
    const root = workspace(["crates/gpu/shader_host"]);
    crate(root, "crates/gpu/shader_host", '[package]\nname = "shader_host"\n', "// renders the cortex\n");
    const errors = verifyPrometheusLayers(root).join("\n");
    expect(errors).toMatch(/PX-L06/u);
    expect(errors).toMatch(/PX-L07/u);
    expect(errors).toMatch(/PX-L08/u);
  });

  it("allows apps to carry product vocabulary and link science", () => {
    const root = workspace(["apps/viewer"]);
    crate(
      root,
      "apps/viewer",
      `[package]\nname = "viewer"\n[dependencies]\nbrain-engine = { path = "../../../../../crates/brain-engine" }\n${lints}`,
      "// shows the brain\n",
    );
    expect(verifyPrometheusLayers(root)).toEqual([]);
  });
});

// PX-0.2 fechou a dívida de lints: a lista está vazia e nenhum crate, nem os quatro
// que antes estavam nela, pode ficar sem `[lints] workspace = true`.
describe("PX-L06 · lints do workspace", () => {
  const formerDebtors = [
    ["crates/foundation/prometheus-error", "prometheus-error"],
    ["crates/foundation/prometheus-math", "prometheus-math"],
    ["crates/foundation/prometheus-alloc", "prometheus-alloc"],
    ["crates/substrate/prometheus-ecs", "prometheus-ecs"],
  ];
  const members = formerDebtors.map(([member]) => member);

  it("keeps the debt list closed", () => {
    expect(LINT_DEBT.size).toBe(0);
  });

  it("rejects every crate without inherited lints, including the former debtors", () => {
    const root = workspace(members);
    for (const [member, name] of formerDebtors) crate(root, member, `[package]\nname = "${name}"\n`);
    const errors = verifyPrometheusLayers(root);
    expect(errors.filter((error) => /PX-L06 crate must declare/u.test(error))).toHaveLength(formerDebtors.length);
    for (const [member] of formerDebtors) {
      expect(errors.join("\n")).toContain(`prometheus/${member}: PX-L06 crate must declare [lints] workspace = true`);
    }
  });

  it("accepts the former debtors once they inherit the workspace lints", () => {
    const root = workspace(members);
    for (const [member, name] of formerDebtors) crate(root, member, `[package]\nname = "${name}"\n${lints}`);
    expect(verifyPrometheusLayers(root)).toEqual([]);
  });

  it("keeps the exception mechanism working and forces its removal once the debt closes", () => {
    // Object.freeze não congela o conteúdo de um Set: a entrada é removida em `finally`.
    const root = workspace(["crates/foundation/legacy"]);
    LINT_DEBT.add("legacy");
    try {
      crate(root, "crates/foundation/legacy", '[package]\nname = "legacy"\n');
      expect(verifyPrometheusLayers(root).filter((error) => /PX-L06/u.test(error))).toEqual([]);

      crate(root, "crates/foundation/legacy", `[package]\nname = "legacy"\n${lints}`);
      expect(verifyPrometheusLayers(root).join("\n")).toMatch(
        /PX-L06 debt is closed; remove the crate from LINT_DEBT/u,
      );
    } finally {
      LINT_DEBT.delete("legacy");
    }
    expect(LINT_DEBT.size).toBe(0);
  });
});
