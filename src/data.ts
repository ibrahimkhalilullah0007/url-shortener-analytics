export type ClickDay = {
  date: string;
  clicks: number;
};

export type ShortLink = {
  id: string;
  code: string;
  longUrl: string;
  title: string;
  createdAt: string;
  history: ClickDay[];
  referrers: Record<string, number>;
  devices: Record<string, number>;
};

export const DEMO_BASE = "https://demo.example/";
export const STORAGE_KEY = "urlShortenerDemoLinksV2";
export const LEGACY_STORAGE_KEY = "urlShortenerDemoLinks";

export const referrerNames = ["Direct", "Search", "Social", "Email", "Referral"];
export const deviceNames = ["Mobile", "Desktop", "Tablet"];

function seededNoise(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function dateKey(daysAgo: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

function buildHistory(seed: number, days: number, base: number, growth: number): ClickDay[] {
  const history: ClickDay[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const age = days - 1 - offset;
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    const weekend = date.getDay() === 0 || date.getDay() === 6 ? 0.72 : 1;
    const wave = 1 + Math.sin(age / 4.3 + seed) * 0.28;
    const launchSpike = age === 0 ? 1.7 : age === 1 ? 1.3 : 1;
    const clicks = Math.max(
      0,
      Math.round(
        base * (1 + age * growth) * wave * weekend * launchSpike * (0.65 + seededNoise(seed * 31 + age) * 0.7),
      ),
    );
    history.push({ date: dateKey(offset), clicks });
  }
  return history;
}

function splitCounts(total: number, weights: number[], names: string[]): Record<string, number> {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const counts: Record<string, number> = {};
  let assigned = 0;
  names.forEach((name, index) => {
    if (index === names.length - 1) {
      counts[name] = Math.max(0, total - assigned);
    } else {
      const value = Math.round((total * weights[index]) / weightSum);
      counts[name] = value;
      assigned += value;
    }
  });
  return counts;
}

type SampleSeed = {
  code: string;
  title: string;
  longUrl: string;
  days: number;
  base: number;
  growth: number;
  referrerWeights: number[];
  deviceWeights: number[];
};

const sampleSeeds: SampleSeed[] = [
  {
    code: "portfolio",
    title: "Sample portfolio page",
    longUrl: "https://example.com/portfolio/sample",
    days: 30,
    base: 16,
    growth: 0.018,
    referrerWeights: [34, 22, 26, 6, 12],
    deviceWeights: [58, 35, 7],
  },
  {
    code: "seoGuide",
    title: "Sample SEO guide",
    longUrl: "https://example.com/guides/search-engine-optimisation",
    days: 28,
    base: 11,
    growth: 0.024,
    referrerWeights: [18, 52, 14, 5, 11],
    deviceWeights: [49, 44, 7],
  },
  {
    code: "springOffer",
    title: "Sample spring offer",
    longUrl: "https://example.com/offers/spring/sample",
    days: 21,
    base: 19,
    growth: 0.006,
    referrerWeights: [12, 16, 44, 18, 10],
    deviceWeights: [71, 24, 5],
  },
  {
    code: "pricing",
    title: "Sample pricing page",
    longUrl: "https://example.com/pricing/sample",
    days: 24,
    base: 7,
    growth: 0.012,
    referrerWeights: [38, 28, 10, 14, 10],
    deviceWeights: [44, 50, 6],
  },
  {
    code: "caseStudy",
    title: "Sample case study",
    longUrl: "https://example.com/case-studies/sample",
    days: 18,
    base: 6,
    growth: 0.02,
    referrerWeights: [26, 24, 18, 20, 12],
    deviceWeights: [52, 41, 7],
  },
  {
    code: "webinar",
    title: "Sample webinar signup",
    longUrl: "https://example.com/events/webinar/sample",
    days: 12,
    base: 14,
    growth: 0.03,
    referrerWeights: [15, 12, 38, 27, 8],
    deviceWeights: [63, 31, 6],
  },
  {
    code: "checklist",
    title: "Sample marketing checklist",
    longUrl: "https://example.com/resources/marketing-checklist",
    days: 26,
    base: 9,
    growth: 0.015,
    referrerWeights: [20, 40, 20, 12, 8],
    deviceWeights: [55, 38, 7],
  },
  {
    code: "bookCall",
    title: "Sample booking page",
    longUrl: "https://example.com/book-a-call/sample",
    days: 9,
    base: 5,
    growth: 0.026,
    referrerWeights: [44, 18, 16, 16, 6],
    deviceWeights: [61, 33, 6],
  },
];

export function buildSampleLinks(): ShortLink[] {
  return sampleSeeds.map((seed, index) => {
    const history = buildHistory(index + 3, seed.days, seed.base, seed.growth);
    const total = history.reduce((sum, day) => sum + day.clicks, 0);
    const created = new Date();
    created.setHours(10, 30, 0, 0);
    created.setDate(created.getDate() - (seed.days - 1));
    return {
      id: "sample" + seed.code,
      code: seed.code,
      longUrl: seed.longUrl,
      title: seed.title,
      createdAt: created.toISOString(),
      history,
      referrers: splitCounts(total, seed.referrerWeights, referrerNames),
      devices: splitCounts(total, seed.deviceWeights, deviceNames),
    };
  });
}

export function totalClicks(link: ShortLink): number {
  return link.history.reduce((sum, day) => sum + day.clicks, 0);
}

export function clicksInLastDays(link: ShortLink, days: number): number {
  const cutoff = dateKey(days - 1);
  return link.history.filter((day) => day.date >= cutoff).reduce((sum, day) => sum + day.clicks, 0);
}

export function lastClickedDate(link: ShortLink): string | null {
  const clicked = link.history.filter((day) => day.clicks > 0);
  return clicked.length > 0 ? clicked[clicked.length - 1].date : null;
}

export function recentHistory(link: ShortLink, days: number): ClickDay[] {
  const byDate = new Map(link.history.map((day) => [day.date, day.clicks]));
  const result: ClickDay[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const key = dateKey(offset);
    result.push({ date: key, clicks: byDate.get(key) ?? 0 });
  }
  return result;
}

export function todayKey(): string {
  return dateKey(0);
}
