import { describe, expect, it } from "vitest";
import { buildSampleLinks, clicksInLastDays, lastClickedDate, recentHistory, todayKey, totalClicks } from "./data";
import type { ShortLink } from "./data";
import {
  cleanUrl,
  filterLinks,
  isAliasAvailable,
  makeCode,
  recordClick,
  sortLinks,
  summariseLinks,
  validateLinkInput,
} from "./logic";

function makeLink(overrides: Partial<ShortLink>): ShortLink {
  return {
    id: "test",
    code: "test",
    longUrl: "https://example.com/page",
    title: "Test link",
    createdAt: new Date().toISOString(),
    history: [],
    referrers: { Direct: 0, Search: 0, Social: 0, Email: 0, Referral: 0 },
    devices: { Mobile: 0, Desktop: 0, Tablet: 0 },
    ...overrides,
  };
}

describe("sample links", () => {
  it("builds eight links whose breakdowns match their click totals", () => {
    const links = buildSampleLinks();
    expect(links).toHaveLength(8);
    const codes = new Set(links.map((link) => link.code.toLowerCase()));
    expect(codes.size).toBe(links.length);
    for (const link of links) {
      const total = totalClicks(link);
      expect(total).toBeGreaterThan(0);
      expect(Object.values(link.referrers).reduce((sum, value) => sum + value, 0)).toBe(total);
      expect(Object.values(link.devices).reduce((sum, value) => sum + value, 0)).toBe(total);
      expect(lastClickedDate(link)).not.toBeNull();
    }
  });

  it("recent history always returns the requested number of days", () => {
    const link = buildSampleLinks()[0];
    const days = recentHistory(link, 14);
    expect(days).toHaveLength(14);
    expect(days[days.length - 1].date).toBe(todayKey());
    expect(days.reduce((sum, day) => sum + day.clicks, 0)).toBe(clicksInLastDays(link, 14));
  });
});

describe("alias and address validation", () => {
  const base = { longUrl: "https://example.com/a/long/page", alias: "", title: "", existingCodes: ["taken"] };

  it("accepts a valid address with no alias", () => {
    expect(validateLinkInput(base)).toEqual([]);
    expect(validateLinkInput({ ...base, longUrl: "example.com/page" })).toEqual([]);
  });

  it("rejects empty and incomplete addresses", () => {
    expect(validateLinkInput({ ...base, longUrl: "" }).length).toBeGreaterThan(0);
    expect(validateLinkInput({ ...base, longUrl: "notanaddress" }).length).toBeGreaterThan(0);
    expect(validateLinkInput({ ...base, longUrl: "https://demo.example/abc" }).length).toBeGreaterThan(0);
  });

  it("enforces alias rules", () => {
    expect(validateLinkInput({ ...base, alias: "goodAlias1" })).toEqual([]);
    expect(validateLinkInput({ ...base, alias: "ab" }).length).toBeGreaterThan(0);
    expect(validateLinkInput({ ...base, alias: "has space" }).length).toBeGreaterThan(0);
    expect(validateLinkInput({ ...base, alias: "admin" }).length).toBeGreaterThan(0);
    expect(validateLinkInput({ ...base, alias: "TAKEN" }).length).toBeGreaterThan(0);
    expect(validateLinkInput({ ...base, alias: "a".repeat(25) }).length).toBeGreaterThan(0);
  });

  it("checks alias availability without case sensitivity", () => {
    expect(isAliasAvailable("fresh", ["taken"])).toBe(true);
    expect(isAliasAvailable("Taken", ["taken"])).toBe(false);
    expect(isAliasAvailable("", ["taken"])).toBe(false);
  });

  it("never calls a reserved or malformed alias available", () => {
    expect(isAliasAvailable("admin", [])).toBe(false);
    expect(isAliasAvailable("ab", [])).toBe(false);
    expect(isAliasAvailable("has space", [])).toBe(false);
    expect(isAliasAvailable("a".repeat(25), [])).toBe(false);
  });

  it("rejects unsafe schemes and addresses carrying a password", () => {
    expect(validateLinkInput({ ...base, longUrl: "javascript:alert(1)" }).length).toBeGreaterThan(0);
    expect(validateLinkInput({ ...base, longUrl: "ftp://example.com/file" }).length).toBeGreaterThan(0);
    expect(validateLinkInput({ ...base, longUrl: "https://user:secret@example.com/page" }).length).toBeGreaterThan(0);
    expect(validateLinkInput({ ...base, longUrl: "example.com:8080/page" })).toEqual([]);
    expect(validateLinkInput({ ...base, longUrl: "//example.com/page" })).toEqual([]);
    expect(cleanUrl("//example.com/page")).toBe("https://example.com/page");
  });

  it("adds a protocol when the address has none", () => {
    expect(cleanUrl("example.com/page")).toBe("https://example.com/page");
    expect(cleanUrl("http://example.com/page")).toBe("http://example.com/page");
    expect(cleanUrl("  https://example.com/page  ")).toBe("https://example.com/page");
  });

  it("generates codes that avoid existing aliases", () => {
    let tick = 0;
    const random = () => {
      tick += 0.137;
      return tick % 1;
    };
    const code = makeCode(["aaaaaa"], random);
    expect(code).toHaveLength(6);
    expect(code.toLowerCase()).not.toBe("aaaaaa");
  });

  it("still returns a fresh code when every random roll collides", () => {
    expect(makeCode(["aaaaaa", "link1", "link2"], () => 0)).toBe("link3");
    expect(makeCode([], () => 1)).toHaveLength(6);
    expect(makeCode([], () => Number.NaN)).toBe("aaaaaa");
  });
});

describe("click counting", () => {
  it("records a click into history, referrers and devices together", () => {
    const link = makeLink({});
    const once = recordClick(link, todayKey(), "Search", "Mobile");
    expect(totalClicks(once)).toBe(1);
    expect(once.referrers.Search).toBe(1);
    expect(once.devices.Mobile).toBe(1);
    const twice = recordClick(once, todayKey(), "Social", "Desktop");
    expect(totalClicks(twice)).toBe(2);
    expect(twice.history).toHaveLength(1);
    expect(twice.history[0].clicks).toBe(2);
    expect(totalClicks(link)).toBe(0);
  });

  it("counts only the clicks inside the requested window", () => {
    const old = new Date();
    old.setDate(old.getDate() - 20);
    const link = makeLink({
      history: [
        { date: old.toISOString().slice(0, 10), clicks: 10 },
        { date: todayKey(), clicks: 3 },
      ],
    });
    expect(totalClicks(link)).toBe(13);
    expect(clicksInLastDays(link, 7)).toBe(3);
    expect(clicksInLastDays(link, 30)).toBe(13);
  });
});

describe("search, sorting and summary", () => {
  const links = [
    makeLink({
      id: "a",
      code: "alpha",
      title: "Alpha guide",
      createdAt: "2026-12-01T10:00:00.000Z",
      history: [{ date: todayKey(), clicks: 5 }],
    }),
    makeLink({
      id: "b",
      code: "beta",
      title: "Beta offer",
      createdAt: "2026-12-10T10:00:00.000Z",
      history: [{ date: todayKey(), clicks: 50 }],
    }),
    makeLink({
      id: "c",
      code: "gamma",
      title: "Gamma page",
      longUrl: "https://example.com/pricing",
      createdAt: "2026-12-05T10:00:00.000Z",
      history: [{ date: todayKey(), clicks: 20 }],
    }),
  ];

  it("searches title, alias and long address", () => {
    expect(filterLinks(links, "alpha")).toHaveLength(1);
    expect(filterLinks(links, "BETA")).toHaveLength(1);
    expect(filterLinks(links, "pricing")).toHaveLength(1);
    expect(filterLinks(links, "missing")).toHaveLength(0);
    expect(filterLinks(links, "")).toHaveLength(3);
  });

  it("sorts by clicks, date and title without mutating the input", () => {
    expect(sortLinks(links, "clicks")[0].code).toBe("beta");
    expect(sortLinks(links, "newest")[0].code).toBe("beta");
    expect(sortLinks(links, "oldest")[0].code).toBe("alpha");
    expect(sortLinks(links, "title").map((link) => link.code)).toEqual(["alpha", "beta", "gamma"]);
    expect(links[0].code).toBe("alpha");
  });

  it("summarises totals, the top link and weekly change", () => {
    const summary = summariseLinks(links);
    expect(summary.total).toBe(75);
    expect(summary.lastSeven).toBe(75);
    expect(summary.top?.code).toBe("beta");
    expect(summary.active).toBe(3);
    expect(summary.average).toBeCloseTo(25);
    expect(summariseLinks([]).top).toBeNull();
    expect(summariseLinks([]).average).toBe(0);
  });
});
