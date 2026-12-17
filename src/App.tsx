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
import type { SortKey } from "./logic";

function makeId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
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
          <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      {[0, 1, 2].map((row) => (
        <line key={row} x1={pad} x2={width - pad} y1={30 + row * 53} y2={30 + row * 53} className="gridLine" />
      ))}
      <path d={area} fill={"url(#" + gradientId + ")"} />
      <path d={line} fill="none" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((point, index) => (
        <g key={point.date}>
          <circle cx={point.x} cy={point.y} r="4" fill="#ffffff" stroke="#2563eb" strokeWidth="3" />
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

function SparkTrend({ link }: { link: ShortLink }) {
  const days = recentHistory(link, 7);
  const max = Math.max(1, ...days.map((day) => day.clicks));
  const points = days.map((day, index) => index * 14 + "," + (26 - (day.clicks / max) * 22).toFixed(1)).join(" ");
  return (
    <svg viewBox="0 0 84 30" className="spark" role="img" aria-label={"Seven day click trend for " + link.title}>
      <polyline
        points={points}
        fill="none"
        stroke="#06b6d4"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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

const journeySteps = [
  {
    title: "Paste your long address",
    detail:
      "Add a title if you like. Choose a custom alias with letters and numbers, or leave it blank and the app will generate a short code. The preview shows the finished shape and whether your alias looks available.",
  },
  {
    title: "Create the link",
    detail:
      "The app checks the address and alias first and lists anything to fix. When the checks pass, your new link card opens below, ready to copy.",
  },
  {
    title: "Copy and share it",
    detail:
      "Use Copy link to put the short address on your clipboard, ready to share. In this demo the short address uses a sample domain for display, so it does not redirect visitors from a public server.",
  },
  {
    title: "Watch clicks arrive",
    detail:
      "The sample links already carry clearly labelled sample click histories. On any card, Simulate click records one visit with a source and a device, and every total updates straight away.",
  },
  {
    title: "Open the analytics",
    detail:
      "Choose View analytics to see the fourteen day click trend, where clicks came from and the device split for that one link. The summary cards above the list show totals, weekly change and your top link.",
  },
  {
    title: "Manage your links",
    detail:
      "Search by title, alias or address, sort the list, copy the long address, or delete a link after confirming, with Undo ready if you change your mind. Links stay in this browser, and Restore samples brings the sample set back at any time.",
  },
];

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
  const [confirmClear, setConfirmClear] = useState(false);
  const [undoLinks, setUndoLinks] = useState<ShortLink[] | null>(null);
  const [activeSection, setActiveSection] = useState("journey");
  const [touched, setTouched] = useState({ url: false, title: false, alias: false });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
    } catch {
      // Storage can be blocked in some browsers. The demo still works for this session.
    }
  }, [links]);

  useEffect(() => {
    const sections = ["journey", "create", "links"]
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (typeof IntersectionObserver === "undefined" || sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: "-30% 0px -55% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target !== null &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "/") {
        event.preventDefault();
        document.getElementById("linkSearch")?.focus();
      }
      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        document.getElementById("longUrl")?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const stats = useMemo(() => summariseLinks(links), [links]);

  const urlProblem = touched.url
    ? validateLinkInput({ longUrl, alias: "", title: "", existingCodes: [] })[0]
    : undefined;
  const titleProblem = touched.title
    ? validateLinkInput({ longUrl: "https://example.com", alias: "", title, existingCodes: [] })[0]
    : undefined;
  const aliasProblem = touched.alias
    ? validateLinkInput({
        longUrl: "https://example.com",
        alias: alias.trim(),
        title: "",
        existingCodes: links.map((link) => link.code),
      })[0]
    : undefined;

  const aliasPreview = (() => {
    if (!alias.trim()) return "A generated code will appear here once you create the link.";
    if (
      isAliasAvailable(
        alias,
        links.map((link) => link.code),
      )
    )
      return "That alias looks available.";
    const taken = links.some((link) => link.code.toLowerCase() === alias.trim().toLowerCase());
    return taken ? "That alias is already taken." : "That alias needs a small fix. Check the alias rules above.";
  })();

  const visibleLinks = useMemo(() => sortLinks(filterLinks(links, search), sort), [links, search, sort]);

  const maxClicks = Math.max(1, ...links.map((link) => totalClicks(link)));

  function createLink() {
    const chosenAlias = alias.trim();
    const problems = validateLinkInput({
      longUrl,
      alias: chosenAlias,
      title,
      existingCodes: links.map((link) => link.code),
    });
    setErrors(problems);
    setTouched({ url: true, title: true, alias: true });
    if (problems.length > 0) {
      setMessage("Please fix the points listed below, then create the link again.");
      document.getElementById("longUrl")?.focus();
      return;
    }
    const url = cleanUrl(longUrl);
    const code = chosenAlias || makeCode(links.map((link) => link.code));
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
    setUndoLinks(null);
    setLongUrl("");
    setAlias("");
    setTitle("");
    setTouched({ url: false, title: false, alias: false });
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
      current.map((link) => (link.id === id ? recordClick(link, todayKey(), referrer, device) : link)),
    );
    setUndoLinks(null);
    setMessage(
      "One simulated click recorded from " +
        referrer.toLowerCase() +
        " on " +
        device.toLowerCase() +
        ". Totals update straight away.",
    );
  }

  function deleteLink(id: string) {
    setUndoLinks(links);
    setLinks((current) => current.filter((link) => link.id !== id));
    setConfirmDeleteId("");
    if (expandedId === id) setExpandedId("");
    setMessage("Link deleted from this browser. You can undo this below.");
  }

  function undoLastChange() {
    if (undoLinks === null) return;
    setLinks(undoLinks);
    setUndoLinks(null);
    setConfirmClear(false);
    setMessage("Undone. Your links are back exactly as they were.");
  }

  function restoreSamples() {
    setUndoLinks(links);
    setConfirmClear(false);
    setLinks(buildSampleLinks());
    setErrors([]);
    setSearch("");
    setExpandedId("");
    setConfirmDeleteId("");
    setMessage(
      "Sample links restored with fresh click histories. You can undo this below if you need your links back.",
    );
  }

  function clearAll() {
    setUndoLinks(links);
    setConfirmClear(false);
    setLinks([]);
    setExpandedId("");
    setConfirmDeleteId("");
    setMessage("All links cleared. You can undo this below, or create a fresh link to begin again.");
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
      <nav className="topNav" aria-label="Page sections">
        <a className="topBrand" href="#journey">
          Short Links
        </a>
        <div className="topNavLinks">
          <a
            href="#journey"
            className={activeSection === "journey" ? "active" : ""}
            aria-current={activeSection === "journey" ? "true" : undefined}
          >
            How it works
          </a>
          <a
            href="#create"
            className={activeSection === "create" ? "active" : ""}
            aria-current={activeSection === "create" ? "true" : undefined}
          >
            Create
          </a>
          <a
            href="#links"
            className={activeSection === "links" ? "active" : ""}
            aria-current={activeSection === "links" ? "true" : undefined}
          >
            Your links
          </a>
        </div>
        <span className="topSummary">
          {links.length} links · {formatNumber(stats.lastSeven)} clicks this week
        </span>
        <a className="topCta" href="#create">
          Create a link
        </a>
      </nav>

      <header className="hero">
        <div className="heroCopy">
          <p className="eyebrow">Portfolio project by Ibrahim Khalil Ullah</p>
          <h1>URL Shortener with Analytics</h1>
          <p className="lead">
            Turn a long web address into a short, memorable link, then see exactly how it performs. Every link carries
            its own click history, sources and device split.
          </p>
          <div className="heroActions">
            <a className="primaryLink" href="#create">
              Create a short link
            </a>
            <a className="ghostLink" href="#links">
              See your links
            </a>
          </div>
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

      <section className="journey" id="journey" aria-labelledby="journeyTitle">
        <p className="eyebrow">Customer journey</p>
        <h2 id="journeyTitle">How it works</h2>
        <p className="journeyWho">
          For a marketer sharing campaign links who wants a memorable address and a clear answer on where every click
          came from.
        </p>
        <ol className="journeySteps">
          {journeySteps.map((step) => (
            <li key={step.title}>
              <h3>{step.title}</h3>
              <p>{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel creator shortenBar" id="create" aria-label="Create a short link">
        <form
          className="creatorForm"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            createLink();
          }}
        >
          <h2>Create a short link</h2>
          <p className="panelSub">
            Paste a long address, add a title if you like, and choose a custom alias or let the app generate one.
          </p>
          <label className="fieldUrl" htmlFor="longUrl">
            Long web address
            <input
              id="longUrl"
              value={longUrl}
              onChange={(event) => setLongUrl(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, url: true }))}
              placeholder="https://example.com/a/very/long/page/address"
              inputMode="url"
              autoComplete="url"
              aria-invalid={urlProblem ? true : undefined}
              aria-describedby={urlProblem ? "urlHelp urlError" : "urlHelp"}
            />
            <span className="fieldHelp" id="urlHelp">
              Paste the full destination address. The protocol is optional, and pressing Enter creates the link.
            </span>
            {urlProblem && (
              <span className="fieldError" id="urlError" aria-live="polite">
                {urlProblem}
              </span>
            )}
          </label>
          <label className="fieldTitle" htmlFor="linkTitle">
            Link title, optional
            <input
              id="linkTitle"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, title: true }))}
              placeholder="Campaign landing page"
              maxLength={80}
              aria-invalid={titleProblem ? true : undefined}
              aria-describedby={titleProblem ? "titleHelp titleError" : "titleHelp"}
            />
            <span className="fieldHelp" id="titleHelp">
              {title.length} of 80 characters. Leave it blank and the app will name the link from the domain.
            </span>
            {titleProblem && (
              <span className="fieldError" id="titleError" aria-live="polite">
                {titleProblem}
              </span>
            )}
          </label>
          <label className="fieldAlias" htmlFor="linkAlias">
            Custom alias, optional
            <input
              id="linkAlias"
              value={alias}
              onChange={(event) => setAlias(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, alias: true }))}
              placeholder="springOffer"
              maxLength={24}
              aria-invalid={aliasProblem ? true : undefined}
              aria-describedby={aliasProblem ? "aliasHelp aliasError" : "aliasHelp"}
            />
            <span className="fieldHelp" id="aliasHelp">
              {alias.length} of 24 characters. Letters and numbers only, between three and twenty four characters.
            </span>
            {aliasProblem && (
              <span className="fieldError" id="aliasError" aria-live="polite">
                {aliasProblem}
              </span>
            )}
          </label>
          <p className="hint">
            Leave the alias blank and the app will generate a short code for you. Press <kbd>N</kbd> anywhere on this
            page to jump back to the address field.
          </p>
          <button type="submit" className="primary big">
            Create short link
          </button>
          <div className="previewBox">
            <span>Your short link will look like this</span>
            <strong>{DEMO_BASE + (alias.trim() || "aB3xY9")}</strong>
            <small aria-live="polite">{aliasPreview}</small>
          </div>
          <div className="actions">
            <button type="button" className="ghost" onClick={restoreSamples}>
              Restore samples
            </button>
            {confirmClear ? (
              <>
                <span className="confirmText">Clear every saved link from this browser?</span>
                <button type="button" className="dangerSolid" onClick={clearAll}>
                  Confirm clear all
                </button>
                <button type="button" className="ghost" onClick={() => setConfirmClear(false)}>
                  Keep my links
                </button>
              </>
            ) : (
              <button type="button" className="danger" onClick={() => setConfirmClear(true)}>
                Clear all links
              </button>
            )}
          </div>
        </form>
      </section>

      <details className="notice">
        <summary>How this demo works</summary>
        <p>
          This demo stores links in your browser through local storage. Links stay on this device, they are not
          published to a public server, and the short address uses a sample domain for display. A production version
          would save links in a database and redirect visitors from a real domain. The sample click histories are
          invented, and every total on this page is computed from them.
        </p>
      </details>

      <div className="status" role="status" aria-live="polite">
        <span>{message}</span>
        {undoLinks !== null && (
          <button type="button" className="undoButton" onClick={undoLastChange}>
            Undo
          </button>
        )}
      </div>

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
        <section className="panel listPanel" id="links">
          <div className="panelHead">
            <div>
              <h2>Your links</h2>
              <p>Search, sort, copy, open analytics, simulate clicks, or delete a link.</p>
            </div>
            <span className="badge">
              Showing {visibleLinks.length} of {links.length}
            </span>
          </div>
          <div className="controls">
            <label className="grow">
              Search links
              <input
                id="linkSearch"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search title, alias or address"
                aria-describedby="searchHelp"
              />
              <span className="fieldHelp" id="searchHelp">
                Press <kbd>/</kbd> anywhere on this page to jump to search.
              </span>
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

          <div className="resultLine" aria-live="polite">
            <span>
              {search.trim()
                ? visibleLinks.length + " of " + links.length + " links match your search."
                : links.length + " saved links, sorted and ready."}
            </span>
            {search.trim() && (
              <button type="button" className="clearChip" onClick={() => setSearch("")}>
                Clear search
              </button>
            )}
          </div>

          {links.length === 0 ? (
            <div className="empty">
              <h3>No links yet</h3>
              <p>Create your first short link with the form, or restore the sample links to explore the analytics.</p>
              <div className="emptyActions">
                <a className="primaryLink" href="#create">
                  Create a link
                </a>
                <button type="button" className="ghost" onClick={restoreSamples}>
                  Restore sample links
                </button>
              </div>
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
                        <span className="titleMeta">
                          <SparkTrend link={link} />
                          <span className="clickBadge">{formatNumber(clicks)} clicks</span>
                        </span>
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
                        {copiedCode === link.code ? "✓ Copied" : "Copy link"}
                      </button>
                      <button
                        type="button"
                        className="ghost"
                        onClick={() => copyText(link.longUrl, link.code + "long")}
                      >
                        {copiedCode === link.code + "long" ? "✓ Copied" : "Copy long address"}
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
