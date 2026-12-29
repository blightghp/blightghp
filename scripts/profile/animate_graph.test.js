import { describe, expect, it, vi } from "vitest";
import graphModule from "./animate_graph.cjs";

const {
  GRAPH_TITLE,
  GRAPH_USERNAME,
  contributionWindow,
  fetchContributionCalendar,
  normalizeContributionDays,
  renderContributionGraph,
} = graphModule;

const calendar = {
  weeks: [{
    contributionDays: [
      { date: "2026-08-30", contributionCount: 0 },
      { date: "2026-08-31", contributionCount: 2 },
      { date: "2026-09-01", contributionCount: 5 },
    ],
  }],
};

describe("contribution graph", () => {
  it("keeps the profile identity stable", () => {
    expect(GRAPH_TITLE).toBe("CONTRIBUIÇÕES");
    expect(GRAPH_USERNAME).toBe("blightghp");
  });

  it("uses a rolling 26-week UTC window that starts on a Sunday", () => {
    expect(contributionWindow(new Date("2026-09-01T12:00:00-04:00"))).toEqual({
      from: "2026-03-08T00:00:00.000Z",
      to: "2026-09-01T23:59:59.999Z",
    });
  });

  it("normalizes, sorts and validates GitHub contribution days", () => {
    expect(normalizeContributionDays(calendar)).toEqual([
      { date: "2026-08-30", count: 0 },
      { date: "2026-08-31", count: 2 },
      { date: "2026-09-01", count: 5 },
    ]);
    expect(() => normalizeContributionDays({ weeks: [] })).toThrow(/number/);
    expect(() => normalizeContributionDays({
      weeks: [{ contributionDays: [
        { date: "2026-09-01", contributionCount: -1 },
      ] }],
    })).toThrow(/count/);
  });

  it("renders a self-contained, accessible SVG with one column per week", () => {
    const days = normalizeContributionDays(calendar);
    const svg = renderContributionGraph({ days });
    expect(svg).toContain('aria-labelledby="graph-title graph-desc"');
    expect(svg).toContain("7 contribuições públicas");
    expect(svg).toContain("prefers-reduced-motion");
    expect(svg.match(/class="week[ "]/g)).toHaveLength(26);
    expect(svg).toContain('class="week now"');
    expect(svg).not.toMatch(/<script|foreignObject|(?:href|url\()\s*=\s*["']?https?:/i);
  });

  it("adds days up by Sunday-based week", () => {
    const svg = renderContributionGraph({
      days: [{ date: "2026-08-29", count: 3 }, ...normalizeContributionDays(calendar)],
    });
    expect(svg).toContain("10 contribuições públicas");
    expect(svg).toContain("Pico de 7 na semana de 2026-08-30.");
  });

  it("queries GitHub GraphQL and derives the total from validated days", async () => {
    const json = vi.fn().mockResolvedValue({
      data: {
        user: {
          contributionsCollection: {
            contributionCalendar: { ...calendar, totalContributions: 999 },
          },
        },
      },
    });
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json });

    await expect(fetchContributionCalendar({
      token: "test-token",
      now: new Date("2026-09-01T12:00:00Z"),
      fetchImpl,
    })).resolves.toEqual({
      days: normalizeContributionDays(calendar),
      total: 7,
    });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });
});
