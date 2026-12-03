import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseManifest, verifyPrometheusLayers } from "./verify_prometheus_layers.js";

const workspaces = [];

function crate(root, member, manifest, source = "#![forbid(unsafe_code)]\n") {
  mkdirSync(path.join(root, member, "src"), { recursive: true });
  writeFileSync(path.join(root, member, "Cargo.toml"), manifest);
  writeFileSync(path.join(root, member, "src", "lib.rs"), source);
}

function workspace(members) {
  // O verificador exige que paths fiquem dentro do repositório; a fixture vive
  // em prometheus/target para herdar essa raiz sem tocar no workspace real.
  const base = path.resolve("prometheus", "target");
  mkdirSync(base, { recursive: true });
  const root = mkdtempSync(path.join(base, "layers-"));
  workspaces.push(root);
  writeFileSync(
    path.join(root, "Cargo.toml"),
    `[workspace]\nmembers = [\n${members.map((member) => `  "${member}",`).join("\n")}\n]\n`,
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
