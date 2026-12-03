import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { locateTerms, parseTerms, readableText, scanText, verifyReservedTerms } from "./verify_reserved_terms.js";

const scratch = [];

function tempDirectory(prefix) {
  // Dentro de prometheus/target (ignorado pelo Git) para não sujar o checkout.
  const base = path.resolve("prometheus", "target");
  mkdirSync(base, { recursive: true });
  const directory = mkdtempSync(path.join(base, prefix));
  scratch.push(directory);
  return directory;
}

function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" });
}

afterEach(() => {
  for (const directory of scratch.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("parseTerms and scanText", () => {
  it("matches plain entries only as whole words, ignoring case", () => {
    const terms = parseTerms("# comment\nkestrel\n");
    expect(scanText("the Kestrel pass", terms)).toEqual([{ line: 1, term: "T002" }]);
    expect(scanText("kestrels and akestrel", terms)).toEqual([]);
    expect(scanText("kestrel_v2", terms)).toEqual([]);
  });

  it("matches ~ entries anywhere and /regex/ entries as patterns", () => {
    const terms = parseTerms("~orbit\n/\\bzz_[a-z]+/\n");
    expect(scanText("ORBITAL", terms)).toEqual([{ line: 1, term: "T001" }]);
    expect(scanText("ok\nuse zz_core here", terms)).toEqual([{ line: 2, term: "T002" }]);
    expect(scanText("buzz_core", terms)).toEqual([]);
  });

  it("only adds word boundaries on word-character edges", () => {
    expect(scanText("dep at C:/Projects/kestrel/src", parseTerms("/kestrel"))).toEqual([{ line: 1, term: "T001" }]);
    expect(scanText("dep at C:/Projects/kestrels/src", parseTerms("/kestrel"))).toEqual([]);
    expect(scanText("dep at C:/Projects/kestrel/src", parseTerms("kestrel/"))).toEqual([{ line: 1, term: "T001" }]);
    expect(scanText("C:/Projects/kestrel-x/src", parseTerms("kestrel-"))).toEqual([{ line: 1, term: "T001" }]);
  });

  it("reports list line ids instead of the reserved text", () => {
    const hits = scanText("kestrel", parseTerms("\n\nkestrel\n"));
    expect(hits).toEqual([{ line: 1, term: "T003" }]);
    expect(JSON.stringify(hits)).not.toContain("kestrel");
  });

  it("rejects invalid patterns and flags without echoing the pattern", () => {
    let message = "";
    try {
      parseTerms("/kestrel(/\n");
    } catch (error) {
      message = error.message;
    }
    expect(message).toMatch(/line 1 is not a valid pattern/u);
    expect(message).not.toContain("kestrel");
    expect(() => parseTerms("ok\n/kestrel/i\n")).toThrow(/line 2: regex flags are not supported/u);
  });
});

describe("readableText", () => {
  it("extracts printable runs from binaries and UTF-16 text", () => {
    const binary = Buffer.concat([Buffer.from([0, 1, 2, 0]), Buffer.from("path C:/kestrel/x"), Buffer.from([0, 0])]);
    expect(readableText(binary).binary).toBe(true);
    expect(readableText(binary).text).toContain("C:/kestrel/x");
    const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("note kestrel", "utf16le")]);
    expect(readableText(utf16).text).toContain("note kestrel");
  });

  it("reads PNG text chunks and ignores compressed pixel data", () => {
    const chunk = (type, data) => {
      const length = Buffer.alloc(4);
      length.writeUInt32BE(data.length);
      return Buffer.concat([length, Buffer.from(type, "latin1"), data, Buffer.alloc(4)]);
    };
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IDAT", Buffer.from("zz kestrel zz")),
      chunk("tEXt", Buffer.from("Software\0orbit tool")),
      chunk("IEND", Buffer.alloc(0)),
    ]);
    const { text } = readableText(png);
    expect(text).toContain("orbit tool");
    expect(text).not.toContain("kestrel");
  });
});

describe("locateTerms", () => {
  it("fails when the configured list is missing instead of skipping", () => {
    expect(() => locateTerms({ PROMETHEUS_RESERVED_TERMS: "missing/terms.txt" }, "unused")).toThrow(
      /does not name a readable file/u,
    );
  });

  it("returns undefined only when nothing is configured", () => {
    expect(locateTerms({}, tempDirectory("terms-home-"))).toBe(undefined);
  });
});

describe("verifyReservedTerms with --range", () => {
  it("catches a term added and removed inside the range, in content, paths and messages", () => {
    const repo = tempDirectory("terms-repo-");
    git(repo, "init", "-q", "-b", "main");
    git(repo, "config", "user.email", "test@example.invalid");
    git(repo, "config", "user.name", "test");
    git(repo, "config", "core.autocrlf", "false");
    writeFileSync(path.join(repo, "a.txt"), "clean\n");
    git(repo, "add", "-A");
    git(repo, "commit", "-q", "-m", "base");
    writeFileSync(path.join(repo, "a.txt"), "clean\nkestrel inside\n");
    writeFileSync(path.join(repo, "kestrel-notes.md"), "x\n");
    git(repo, "add", "-A");
    git(repo, "commit", "-q", "-m", "add orbit");
    writeFileSync(path.join(repo, "a.txt"), "clean\n");
    git(repo, "rm", "-q", "kestrel-notes.md");
    git(repo, "commit", "-q", "-am", "cleanup");
    const terms = parseTerms("kestrel\n~orbit\n");

    expect(verifyReservedTerms({ terms, cwd: repo }).findings).toEqual([]);
    const { findings, commits } = verifyReservedTerms({ terms, range: "main~2..main", cwd: repo });
    expect(commits).toBe(2);
    const report = findings.join("\n");
    expect(report).toMatch(/a\.txt:2 T001/u);
    expect(report).toMatch(/kestrel-notes\.md \(path\) T001/u);
    expect(report).toMatch(/message:1 T002/u);
    expect(report).not.toContain("orbit");
  });
});
