import { useEffect, useMemo, useState } from "react";
import {
  DEMO_BASE,
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
  buildSampleLinks,
  clicksInLastDays,
  deviceNames,
  lastClickedDate,
  recentHistory,
  referrerNames,
  todayKey,
  totalClicks,
} from "./data";
import type { ShortLink } from "./data";

type SortKey = "newest" | "oldest" | "clicks" | "recent" | "title";

const reservedAliases = ["admin", "api", "login", "signup", "help", "about", "demo", "www"];

function makeId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function makeCode(existing: ShortLink[]): string {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 200; attempt += 1) {
    let code = "";
    for (let index = 0; index < 6; index += 1) {
      code += letters[Math.floor(Math.random() * letters.length)];
    }
    if (!existing.some((link) => link.code.toLowerCase() === code.toLowerCase())) {
      return code;
    }
  }
  return makeId().slice(0, 7);
}

function formatDate(value: string | null): string {
  if (!value) return "Not clicked yet";
  const date = new Date(value.length === 10 ? value + "T12:00:00" : value);
  if (Number.isNaN(date.getTime())) return "Not clicked yet";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatNumber(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

function isValidLink(value: unknown): value is ShortLink {
  if (typeof value !== "object" || value === null) return false;
  const link = value as Partial<ShortLink>;
  return (
    typeof link.id === "string" &&
    typeof link.code === "string" &&
    typeof link.longUrl === "string" &&
    typeof link.title === "string" &&
    typeof link.createdAt === "string" &&
    Array.isArray(link.history) &&
    typeof link.referrers === "object" &&
    link.referrers !== null &&
    typeof link.devices === "object" &&
    link.devices !== null
  );
}

function loadLinks(): ShortLink[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) return parsed.filter(isValidLink);
    }
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as {
        id: string;
        code: string;
        longUrl: string;
        title: string;
        clicks: number;
        createdAt: string;
      }[];
      if (Array.isArray(legacy) && legacy.length > 0) {
        return legacy.map((link) => ({
          id: link.id,
          code: link.code,
          longUrl: link.longUrl,
          title: link.title,
          createdAt: link.createdAt,
          history: link.clicks > 0 ? [{ date: todayKey(), clicks: link.clicks }] : [],
          referrers: Object.fromEntries(referrerNames.map((name) => [name, name === "Direct" ? link.clicks : 0])),
          devices: Object.fromEntries(deviceNames.map((name) => [name, name === "Mobile" ? link.clicks : 0])),
        }));
      }
    }
    return buildSampleLinks();
  } catch {
    return buildSampleLinks();
  }
}

function cleanUrl(value: string): string {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return "https://" + trimmed;
}

function TrendChart({ link }: { link: ShortLink }) {
  const days = recentHistory(link, 14);
  const max = Math.max(1, ...days.map((day) => day.clicks));
  const width = 520;
  const height = 170;
  const pad = 26;
  const points = days.map((day, index) => ({
    ...day,
    x: pad + (index / Math.max(1, days.length - 1)) * (width - pad * 2),
    y: height - 34 - (day.clicks / max) * (height - 64),
  }));
  const line = points
    .map((point, index) => (index === 0 ? "M" : "L") + point.x.toFixed(1) + " " + point.y.toFixed(1))
    .join(" ");
  const area =
    line +
    " L" +
    String(width - pad) +
    " " +
    String(height - 34) +
    " L" +
    String(pad) +
    " " +
    String(height - 34) +
    " Z";
  const gradientId = "trendFill" + link.id.replace(/[^A-Za-z0-9]/g, "");
  return (
    <svg
      viewBox={"0 0 " + width + " " + height}
      className="trendChart"
      role="img"
      aria-label={"Click trend for " + link.title + " over the last fourteen days"}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fb923c" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      {[0, 1, 2].map((row) => (
        <line key={row} x1={pad} x2={width - pad} y1={30 + row * 53} y2={30 + row * 53} className="gridLine" />
      ))}
      <path d={area} fill={"url(#" + gradientId + ")"} />
      <path d={line} fill="none" stroke="#ea580c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((point, index) => (
        <g key={point.date}>
          <circle cx={point.x} cy={point.y} r="4" fill="#ffffff" stroke="#ea580c" strokeWidth="3" />
          {(index % 3 === 0 || index === points.length - 1) && (
            <text x={point.x} y={height - 10} textAnchor="middle" className="axisText">
              {new Date(point.date + "T12:00:00").toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
              })}
            </text>
          )}
          {point.clicks === max && (
            <text x={point.x} y={Math.max(14, point.y - 11)} textAnchor="middle" className="peakText">
              {point.clicks}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

function Breakdown({ title, counts }: { title: string; counts: Record<string, number> }) {
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, entry) => sum + entry[1], 0);
  return (
    <div className="breakdown">
      <h4>{title}</h4>
      {total === 0 ? (
        <p className="mutedSmall">No clicks recorded yet. Simulate a click and this breakdown will fill in.</p>
      ) : (
        <ul>
          {entries.map(([name, count]) => {
            const share = (count / total) * 100;
            return (
              <li key={name}>
                <div className="breakdownHead">
                  <span>{name}</span>
                  <strong>
                    {formatNumber(count)} · {share.toFixed(0)}%
                  </strong>
                </div>
                <div className="track">
                  <div className="fill" style={{ width: Math.max(2, share) + "%" }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function App() {
  const [links, setLinks] = useState<ShortLink[]>(() => loadLinks());
  const [longUrl, setLongUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [title, setTitle] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("clicks");
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState(
    "Sample links are loaded. Create your own link, open the analytics on any card, or simulate clicks to see the numbers move.",
  );
  const [copiedCode, setCopiedCode] = useState("");
  const [expandedId, setExpandedId] = useState<string>("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string>("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
    } catch {
      // Storage can be blocked in some browsers. The demo still works for this session.
    }
  }, [links]);

  const stats = useMemo(() => {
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
  }, [links]);

  const visibleLinks = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = links.filter(
      (link) =>
        !query ||
        link.code.toLowerCase().includes(query) ||
        link.title.toLowerCase().includes(query) ||
        link.longUrl.toLowerCase().includes(query),
    );
    const sorted = [...filtered];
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
  }, [links, search, sort]);

  const maxClicks = Math.max(1, ...links.map((link) => totalClicks(link)));

  function validate(url: string, chosenAlias: string): string[] {
    const problems: string[] = [];
    if (!url.trim()) {
      problems.push("Paste a long web address to shorten.");
    } else {
      try {
        const parsed = new URL(cleanUrl(url));
        if (!parsed.hostname.includes(".")) {
          problems.push("That web address looks incomplete. Check the domain name and try again.");
        }
        if (parsed.hostname === "demo.example") {
          problems.push("That address already uses the sample short domain. Paste the long destination instead.");
        }
      } catch {
        problems.push("That does not look like a valid web address. Please check it and try again.");
      }
    }
    if (title.trim().length > 80) {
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
      if (links.some((link) => link.code.toLowerCase() === chosenAlias.toLowerCase())) {
        problems.push("That alias is already in use. Choose a different alias.");
      }
    }
    return problems;
  }

  function createLink() {
    const chosenAlias = alias.trim();
    const problems = validate(longUrl, chosenAlias);
    setErrors(problems);
    if (problems.length > 0) {
      setMessage("Please fix the points listed below, then create the link again.");
      return;
    }
    const url = cleanUrl(longUrl);
    const code = chosenAlias || makeCode(links);
    let fallbackTitle: string;
    try {
      fallbackTitle = new URL(url).hostname.replace(/^www\./, "") + " link";
    } catch {
      fallbackTitle = "Untitled link";
    }
    const entry: ShortLink = {
      id: makeId(),
      code,
      longUrl: url,
      title: title.trim() || fallbackTitle,
      createdAt: new Date().toISOString(),
      history: [],
      referrers: Object.fromEntries(referrerNames.map((name) => [name, 0])),
      devices: Object.fromEntries(deviceNames.map((name) => [name, 0])),
    };
    setLinks((current) => [entry, ...current]);
    setLongUrl("");
    setAlias("");
    setTitle("");
    setExpandedId(entry.id);
    setMessage("Short link created and opened below. Copy it, then simulate clicks to build its analytics.");
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(label);
      setMessage("Copied " + text + " to your clipboard.");
    } catch {
      setCopiedCode("");
      setMessage("Copy was blocked by the browser. Select the link text and copy it manually.");
    }
    window.setTimeout(() => setCopiedCode(""), 2500);
  }

  function simulateClick(id: string) {
    const referrer = referrerNames[Math.floor(Math.random() * referrerNames.length)];
    const device = deviceNames[Math.random() < 0.62 ? 0 : Math.random() < 0.85 ? 1 : 2];
    setLinks((current) =>
      current.map((link) => {
        if (link.id !== id) return link;
        const today = todayKey();
        const existing = link.history.find((day) => day.date === today);
        const history = existing
          ? link.history.map((day) => (day.date === today ? { ...day, clicks: day.clicks + 1 } : day))
          : [...link.history, { date: today, clicks: 1 }];
        return {
          ...link,
          history,
          referrers: { ...link.referrers, [referrer]: (link.referrers[referrer] ?? 0) + 1 },
          devices: { ...link.devices, [device]: (link.devices[device] ?? 0) + 1 },
        };
      }),
    );
    setMessage(
      "One simulated click recorded from " +
        referrer.toLowerCase() +
        " on " +
        device.toLowerCase() +
        ". Totals update straight away.",
    );
  }

  function deleteLink(id: string) {
    setLinks((current) => current.filter((link) => link.id !== id));
    setConfirmDeleteId("");
    if (expandedId === id) setExpandedId("");
    setMessage("Link deleted from this browser.");
  }

  function restoreSamples() {
    setLinks(buildSampleLinks());
    setErrors([]);
    setSearch("");
    setExpandedId("");
    setConfirmDeleteId("");
    setMessage("Sample links restored with fresh click histories so you can explore the analytics again.");
  }

  function clearAll() {
    setLinks([]);
    setExpandedId("");
    setConfirmDeleteId("");
    setMessage("All links cleared. The empty state below shows how the page guides a new user.");
  }

  const summaryCards = [
    {
      label: "Saved links",
      value: formatNumber(links.length),
      note: stats.active + " active in the last seven days",
    },
    {
      label: "Total clicks",
      value: formatNumber(stats.total),
      note: formatNumber(stats.average) + " clicks per link on average",
    },
    {
      label: "Clicks this week",
      value: formatNumber(stats.lastSeven),
      note: (stats.change >= 0 ? "Up " : "Down ") + Math.abs(stats.change).toFixed(1) + "% against the week before",
    },
    {
      label: "Top link",
      value: stats.top ? stats.top.code : "None yet",
      note: stats.top
        ? formatNumber(totalClicks(stats.top)) +
          " clicks and " +
          formatNumber(clicksInLastDays(stats.top, 7)) +
          " this week"
        : "Create a link to begin",
    },
  ];

  return (
    <div className="page">
      <header className="hero">
        <div className="heroCopy">
          <p className="eyebrow">Portfolio project by Ibrahim Khalil Ullah</p>
          <h1>URL Shortener with Analytics</h1>
          <p className="lead">
            Turn a long web address into a short, memorable link, then see exactly how it performs. Every link carries
            its own click history, sources and device split.
          </p>
          <p className="sampleNote">Sample data only. Demo links use a sample domain.</p>
        </div>
        <div className="heroCard">
          <span>Total clicks</span>
          <strong>{formatNumber(stats.total)}</strong>
          <small>
            Across {links.length} saved links, with {formatNumber(stats.lastSeven)} clicks in the last seven days.
          </small>
        </div>
      </header>

      <section className="notice">
        <h2>How this demo works</h2>
        <p>
          This demo stores links in your browser through local storage. Links stay on this device, they are not
          published to a public server, and the short address uses a sample domain for display. A production version
          would save links in a database and redirect visitors from a real domain. The sample click histories are
          invented, and every total on this page is computed from them.
        </p>
      </section>

      <p className="status" role="status">
        {message}
      </p>

      {errors.length > 0 && (
        <section className="errorBox" aria-label="Validation messages">
          <h2>Please check these points</h2>
          <ol>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ol>
        </section>
      )}

      <section className="statsGrid" aria-label="Link statistics">
        {summaryCards.map((card) => (
          <article className="stat" key={card.label}>
            <span>{card.label}</span>
            <strong className={card.label === "Top link" ? "topCode" : ""}>{card.value}</strong>
            <p>{card.note}</p>
          </article>
        ))}
      </section>

      <main className="layout">
        <section className="panel creator">
          <h2>Create a short link</h2>
          <p className="panelSub">
            Paste a long address, add a title if you like, and choose a custom alias or let the app generate one.
          </p>
          <label>
            Long web address
            <input
              value={longUrl}
              onChange={(event) => setLongUrl(event.target.value)}
              placeholder="https://example.com/a/very/long/page/address"
              inputMode="url"
            />
          </label>
          <label>
            Link title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Campaign landing page"
              maxLength={90}
            />
          </label>
          <label>
            Custom alias, optional
            <input
              value={alias}
              onChange={(event) => setAlias(event.target.value)}
              placeholder="springOffer"
              maxLength={24}
            />
          </label>
          <p className="hint">
            Letters and numbers only, between three and twenty four characters. Leave the alias blank and the app will
            generate a short code for you.
          </p>
          <button type="button" className="primary big" onClick={createLink}>
            Create short link
          </button>
          <div className="previewBox">
            <span>Your short link will look like this</span>
            <strong>{DEMO_BASE + (alias.trim() || "aB3xY9")}</strong>
            <small>
              {alias.trim()
                ? links.some((link) => link.code.toLowerCase() === alias.trim().toLowerCase())
                  ? "That alias is already taken."
                  : "That alias looks available."
                : "A generated code will appear here once you create the link."}
            </small>
          </div>
          <div className="actions">
            <button type="button" className="ghost" onClick={restoreSamples}>
              Restore samples
            </button>
            <button type="button" className="danger" onClick={clearAll}>
              Clear all links
            </button>
          </div>
        </section>

        <section className="panel listPanel">
          <div className="panelHead">
            <div>
              <h2>Your links</h2>
              <p>Search, sort, copy, open analytics, simulate clicks, or delete a link.</p>
            </div>
            <span className="badge">{visibleLinks.length} shown</span>
          </div>
          <div className="controls">
            <label className="grow">
              Search links
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search title, alias or address"
              />
            </label>
            <label>
              Sort by
              <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
                <option value="clicks">Most clicks</option>
                <option value="recent">Most clicks this week</option>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="title">Title order</option>
              </select>
            </label>
          </div>

          {links.length === 0 ? (
            <div className="empty">
              <h3>No links yet</h3>
              <p>Create your first short link with the form, or restore the sample links to explore the analytics.</p>
              <button type="button" className="primary" onClick={restoreSamples}>
                Restore sample links
              </button>
            </div>
          ) : visibleLinks.length === 0 ? (
            <div className="empty">
              <h3>No links match that search</h3>
              <p>Try a shorter word, or clear the search to see every saved link again.</p>
              <button type="button" className="primary" onClick={() => setSearch("")}>
                Clear search
              </button>
            </div>
          ) : (
            <ul className="linkList">
              {visibleLinks.map((link) => {
                const clicks = totalClicks(link);
                const weekClicks = clicksInLastDays(link, 7);
                const share = stats.total > 0 ? (clicks / stats.total) * 100 : 0;
                const expanded = expandedId === link.id;
                return (
                  <li key={link.id} className={expanded ? "linkCard expanded" : "linkCard"}>
                    <div className="linkMain">
                      <div className="linkTitleRow">
                        <h3>{link.title}</h3>
                        <span className="clickBadge">{formatNumber(clicks)} clicks</span>
                      </div>
                      <p className="shortUrl">{DEMO_BASE + link.code}</p>
                      <p className="longUrl">{link.longUrl}</p>
                      <div className="track" aria-hidden="true">
                        <div className="fill" style={{ width: Math.max(3, (clicks / maxClicks) * 100) + "%" }} />
                      </div>
                      <p className="meta">
                        Created {formatDate(link.createdAt)}. Last clicked {formatDate(lastClickedDate(link))}.{" "}
                        {formatNumber(weekClicks)} clicks this week, which is {share.toFixed(1)}% of all clicks.
                      </p>
                      {expanded && (
                        <div className="analytics">
                          <div className="analyticsHead">
                            <h4>Click trend, last fourteen days</h4>
                            <span>{formatNumber(clicksInLastDays(link, 14))} clicks in this window</span>
                          </div>
                          <TrendChart link={link} />
                          <div className="breakdownGrid">
                            <Breakdown title="Where clicks came from" counts={link.referrers} />
                            <Breakdown title="Devices" counts={link.devices} />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="linkActions">
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => copyText(DEMO_BASE + link.code, link.code)}
                      >
                        {copiedCode === link.code ? "Copied" : "Copy link"}
                      </button>
                      <button
                        type="button"
                        className="ghost"
                        onClick={() => copyText(link.longUrl, link.code + "long")}
                      >
                        {copiedCode === link.code + "long" ? "Copied" : "Copy long address"}
                      </button>
                      <button
                        type="button"
                        className="ghost"
                        aria-expanded={expanded}
                        onClick={() => setExpandedId(expanded ? "" : link.id)}
                      >
                        {expanded ? "Hide analytics" : "View analytics"}
                      </button>
                      <button type="button" className="primary" onClick={() => simulateClick(link.id)}>
                        Simulate click
                      </button>
                      {confirmDeleteId === link.id ? (
                        <>
                          <button type="button" className="dangerSolid" onClick={() => deleteLink(link.id)}>
                            Confirm delete
                          </button>
                          <button type="button" className="ghost" onClick={() => setConfirmDeleteId("")}>
                            Keep link
                          </button>
                        </>
                      ) : (
                        <button type="button" className="danger" onClick={() => setConfirmDeleteId(link.id)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      <footer className="footer">
        <p>
          Built with React and TypeScript by Ibrahim Khalil Ullah. This is a portfolio demo with sample data stored only
          in your browser.
        </p>
      </footer>
    </div>
  );
}
