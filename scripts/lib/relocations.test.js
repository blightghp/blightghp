import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadRelocations, relocate } from "./relocations.js";

const scratch = [];

function manifest(content) {
  const base = path.resolve("prometheus", "target");
  mkdirSync(base, { recursive: true });
  const directory = mkdtempSync(path.join(base, "relocations-"));
  scratch.push(directory);
  const file = path.join(directory, "RELOCATIONS.json");
  writeFileSync(file, JSON.stringify(content));
  return file;
}

afterEach(() => {
  for (const directory of scratch.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("relocate", () => {
  const prefixes = [
    { from: "docs/audits/0.8/", to: "legacy/docs/audits/0.8/" },
    { from: "artifacts/promotion-0.8.json", to: "legacy/artifacts/promotion-0.8.json" },
  ];

  it("maps directory prefixes and exact files", () => {
    expect(relocate("docs/audits/0.8/AUDIT_0.8_ENTRY.md", prefixes)).toBe("legacy/docs/audits/0.8/AUDIT_0.8_ENTRY.md");
    expect(relocate("artifacts/promotion-0.8.json", prefixes)).toBe("legacy/artifacts/promotion-0.8.json");
  });

  it("leaves unrelated and look-alike paths alone", () => {
    expect(relocate("docs/audits/0.9/AUDIT_0.9_R09_A.md", prefixes)).toBe("docs/audits/0.9/AUDIT_0.9_R09_A.md");
    expect(relocate("docs/audits/0.80/x.md", prefixes)).toBe("docs/audits/0.80/x.md");
    expect(relocate("artifacts/promotion-0.8.json.bak", prefixes)).toBe("artifacts/promotion-0.8.json.bak");
  });

  it("prefers the longest matching prefix", () => {
    const ordered = loadRelocations(
      manifest({
        schemaVersion: 1,
        prefixes: [
          { from: "docs/", to: "elsewhere/" },
          { from: "docs/audits/", to: "legacy/audits/" },
        ],
      }),
    );
    expect(relocate("docs/audits/a.md", ordered)).toBe("legacy/audits/a.md");
    expect(relocate("docs/b.md", ordered)).toBe("elsewhere/b.md");
  });

  it("rejects malformed manifests", () => {
    expect(() => loadRelocations(manifest({ schemaVersion: 2, prefixes: [] }))).toThrow(/schema inválido/u);
    expect(() =>
      loadRelocations(manifest({ schemaVersion: 1, prefixes: [{ from: "a/", to: "b.md" }] })),
    ).toThrow(/ambos diretório/u);
  });
});

describe("the repository manifest", () => {
  it("points every declared target at something that exists", () => {
    for (const { to } of loadRelocations()) {
      expect(existsSync(path.resolve(to)), to).toBe(true);
    }
  });
});
