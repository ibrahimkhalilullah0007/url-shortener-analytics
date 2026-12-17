import { clicksInLastDays, totalClicks } from "./data";
import type { ShortLink } from "./data";

export type SortKey = "newest" | "oldest" | "clicks" | "recent" | "title";

export const reservedAliases = ["admin", "api", "login", "signup", "help", "about", "demo", "www"];

export function cleanUrl(value: string): string {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return "https:" + trimmed;
  return "https://" + trimmed;
}

export function validateLinkInput(input: {
  longUrl: string;
  alias: string;
  title: string;
  existingCodes: string[];
}): string[] {
  const problems: string[] = [];
  const chosenAlias = input.alias.trim();
  if (!input.longUrl.trim()) {
    problems.push("Paste a long web address to shorten.");
  } else if (
    (/^[a-z][a-z0-9+-]*:(?!\d)/i.test(input.longUrl.trim()) || /^[a-z][a-z0-9+.-]*:\/\//i.test(input.longUrl.trim())) &&
    !/^https?:\/\//i.test(input.longUrl.trim())
  ) {
    problems.push("Use a web address that starts with http or https, or paste the domain on its own.");
  } else {
    try {
      const parsed = new URL(cleanUrl(input.longUrl));
      if (!parsed.hostname.includes(".")) {
        problems.push("That web address looks incomplete. Check the domain name and try again.");
      }
      if (parsed.username || parsed.password) {
        problems.push("Remove the username and password from that address before shortening it.");
      }
      if (parsed.hostname === "demo.example") {
        problems.push("That address already uses the sample short domain. Paste the long destination instead.");
      }
    } catch {
      problems.push("That does not look like a valid web address. Please check it and try again.");
    }
  }
  if (input.title.trim().length > 80) {
    problems.push("Keep the link title to eighty characters or fewer.");
  }
  if (chosenAlias) {
    if (!/^[A-Za-z0-9]+$/.test(chosenAlias)) {
      problems.push("A custom alias can use letters and numbers only, with no spaces or symbols.");
    }
    if (chosenAlias.length < 3 || chosenAlias.length > 24) {
      problems.push("A custom alias needs between three and twenty four characters.");
    }
    if (reservedAliases.includes(chosenAlias.toLowerCase())) {
      problems.push("That alias is reserved. Choose a different alias.");
    }
    if (input.existingCodes.some((code) => code.toLowerCase() === chosenAlias.toLowerCase())) {
      problems.push("That alias is already in use. Choose a different alias.");
    }
  }
  return problems;
}

export function isAliasAvailable(alias: string, existingCodes: string[]): boolean {
  const chosen = alias.trim();
  if (!/^[A-Za-z0-9]{3,24}$/.test(chosen)) return false;
  if (reservedAliases.includes(chosen.toLowerCase())) return false;
  return !existingCodes.some((code) => code.toLowerCase() === chosen.toLowerCase());
}

export function makeCode(existingCodes: string[], random: () => number = Math.random): string {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const taken = new Set(existingCodes.map((code) => code.toLowerCase()));
  for (let attempt = 0; attempt < 200; attempt += 1) {
    let code = "";
    for (let index = 0; index < 6; index += 1) {
      const roll = random();
      const safeRoll = Number.isFinite(roll) ? Math.min(0.999999, Math.max(0, roll)) : 0;
      code += letters[Math.floor(safeRoll * letters.length)];
    }
    if (!taken.has(code.toLowerCase())) return code;
  }
  let suffix = 1;
  while (taken.has("link" + String(suffix))) suffix += 1;
  return "link" + String(suffix);
}

export function filterLinks(links: ShortLink[], search: string): ShortLink[] {
  const query = search.trim().toLowerCase();
  if (!query) return links;
  return links.filter(
    (link) =>
      link.code.toLowerCase().includes(query) ||
      link.title.toLowerCase().includes(query) ||
      link.longUrl.toLowerCase().includes(query),
  );
}

export function sortLinks(links: ShortLink[], sort: SortKey): ShortLink[] {
  const sorted = [...links];
  if (sort === "clicks") sorted.sort((a, b) => totalClicks(b) - totalClicks(a));
  if (sort === "recent") sorted.sort((a, b) => clicksInLastDays(b, 7) - clicksInLastDays(a, 7));
  if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "newest") {
    sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  if (sort === "oldest") {
    sorted.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }
  return sorted;
}

export function summariseLinks(links: ShortLink[]) {
  const total = links.reduce((sum, link) => sum + totalClicks(link), 0);
  const lastSeven = links.reduce((sum, link) => sum + clicksInLastDays(link, 7), 0);
  const previousSeven = links.reduce((sum, link) => sum + clicksInLastDays(link, 14) - clicksInLastDays(link, 7), 0);
  const top = links.reduce<ShortLink | null>(
    (best, link) => (best === null || totalClicks(link) > totalClicks(best) ? link : best),
    null,
  );
  const active = links.filter((link) => clicksInLastDays(link, 7) > 0).length;
  const change = previousSeven > 0 ? ((lastSeven - previousSeven) / previousSeven) * 100 : 0;
  return {
    total,
    lastSeven,
    previousSeven,
    change,
    top,
    active,
    average: links.length > 0 ? total / links.length : 0,
  };
}

export function recordClick(link: ShortLink, date: string, referrer: string, device: string): ShortLink {
  const existing = link.history.find((day) => day.date === date);
  const history = existing
    ? link.history.map((day) => (day.date === date ? { ...day, clicks: day.clicks + 1 } : day))
    : [...link.history, { date, clicks: 1 }];
  return {
    ...link,
    history,
    referrers: { ...link.referrers, [referrer]: (link.referrers[referrer] ?? 0) + 1 },
    devices: { ...link.devices, [device]: (link.devices[device] ?? 0) + 1 },
  };
}
