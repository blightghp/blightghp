import { describe, expect, it } from "vitest";
import { parseTerms, scanText } from "./verify_reserved_terms.js";

describe("reserved terms", () => {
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

  it("reports list line ids instead of the reserved text", () => {
    const terms = parseTerms("\n\nkestrel\n");
    const hits = scanText("kestrel", terms);
    expect(hits).toEqual([{ line: 1, term: "T003" }]);
    expect(JSON.stringify(hits)).not.toContain("kestrel");
  });

  it("rejects an invalid pattern with its line number", () => {
    expect(() => parseTerms("/([/\n")).toThrow(/line 1/u);
  });
});
