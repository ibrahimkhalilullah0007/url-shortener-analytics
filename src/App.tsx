import { useEffect, useMemo, useState } from "react";

type ShortLink = {
  id: string;
  code: string;
  longUrl: string;
  title: string;
  clicks: number;
  createdAt: string;
  lastClickedAt: string | null;
};

const STORAGE_KEY = "urlShortenerDemoLinks";
const DEMO_BASE = "https://demo.example/";

const sampleLinks: ShortLink[] = [
  {
    id: "samplePortfolio",
    code: "portfolio",
    longUrl: "https://example.com/portfolio/sample",
    title: "Sample portfolio page",
    clicks: 42,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6).toISOString(),
    lastClickedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
  {
    id: "sampleGuide",
    code: "seoGuide",
    longUrl: "https://example.com/guides/search-engine-optimisation",
    title: "Sample SEO guide",
    clicks: 27,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4).toISOString(),
    lastClickedAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
  },
  {
    id: "samplePricing",
    code: "pricing",
    longUrl: "https://example.com/pricing/sample",
    title: "Sample pricing page",
    clicks: 13,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    lastClickedAt: null,
  },
];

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

function formatDateTime(value: string | null): string {
  if (!value) return "Not clicked yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not clicked yet";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }) + " at " + date.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" });
}

function loadLinks(): ShortLink[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return sampleLinks;
    const parsed = JSON.parse(raw) as ShortLink[];
    return Array.isArray(parsed) ? parsed : sampleLinks;
  } catch {
    return sampleLinks;
  }
}

function cleanUrl(value: string): string {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return "https://" + trimmed;
}

export default function App() {
  const [links, setLinks] = useState<ShortLink[]>(() => loadLinks());
  const [longUrl, setLongUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [title, setTitle] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"newest" | "clicks" | "title">("newest");
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState(
    "Sample links are loaded. Create your own link or simulate clicks to see analytics update."
  );
  const [copiedCode, setCopiedCode] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(links));
  }, [links]);

  const stats = useMemo(() => {
    const totalClicks = links.reduce((sum, link) => sum + link.clicks, 0);
    const top = links.reduce<ShortLink | null>(
      (best, link) => (best === null || link.clicks > best.clicks ? link : best),
      null
    );
    const clickedLinks = links.filter((link) => link.clicks > 0).length;
    const average = links.length > 0 ? totalClicks / links.length : 0;
    return { totalClicks, top, clickedLinks, average };
  }, [links]);

  const visibleLinks = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = links.filter((link) => {
      if (!query) return true;
      return (
        link.code.toLowerCase().includes(query) ||
        link.title.toLowerCase().includes(query) ||
        link.longUrl.toLowerCase().includes(query)
      );
    });
    const sorted = [...filtered];
    if (sort === "clicks") sorted.sort((a, b) => b.clicks - a.clicks);
    if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "newest") {
      sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return sorted;
  }, [links, search, sort]);

  const maxClicks = Math.max(1, ...links.map((link) => link.clicks));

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
      } catch {
        problems.push("That does not look like a valid web address. Please check it and try again.");
      }
    }
    if (chosenAlias) {
      if (!/^[A-Za-z0-9]+$/.test(chosenAlias)) {
        problems.push("A custom alias can use letters and numbers only, with no spaces or symbols.");
      }
      if (chosenAlias.length < 3) {
        problems.push("A custom alias needs at least three characters.");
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
    let fallbackTitle = "Untitled link";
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
      clicks: 0,
      createdAt: new Date().toISOString(),
      lastClickedAt: null,
    };
    setLinks((current) => [entry, ...current]);
    setLongUrl("");
    setAlias("");
    setTitle("");
    setMessage("Short link created. Copy it below, then use Simulate click to record test visits.");
  }

  async function copyLink(link: ShortLink) {
    const text = DEMO_BASE + link.code;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(link.code);
      setMessage("Copied " + text + " to your clipboard.");
    } catch {
      setCopiedCode("");
      setMessage("Copy was blocked by the browser. Select the short link text and copy it manually.");
    }
    window.setTimeout(() => setCopiedCode(""), 2500);
  }

  function simulateClick(id: string) {
    setLinks((current) =>
      current.map((link) =>
        link.id === id
          ? { ...link, clicks: link.clicks + 1, lastClickedAt: new Date().toISOString() }
          : link
      )
    );
    setMessage("One simulated click recorded. Totals and the top link update straight away.");
  }

  function deleteLink(id: string) {
    setLinks((current) => current.filter((link) => link.id !== id));
    setMessage("Link deleted from this browser.");
  }

  function restoreSamples() {
    setLinks(sampleLinks);
    setErrors([]);
    setSearch("");
    setMessage("Sample links restored so you can explore the analytics again.");
  }

  function clearAll() {
    setLinks([]);
    setMessage("All links cleared. The empty state below shows how the page guides a new user.");
  }

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">Portfolio project by Ibrahim Khalil Ullah</p>
          <h1>URL Shortener with Analytics</h1>
          <p className="lead">
            Turn a long web address into a short, memorable link. Track clicks,
            spot your strongest link, and keep every link organised in one place.
          </p>
          <p className="sampleNote">Sample data only. Demo links use a sample domain.</p>
        </div>
        <div className="heroCard">
          <span>Total clicks</span>
          <strong>{stats.totalClicks}</strong>
          <small>Across {links.length} saved links</small>
        </div>
      </header>

      <section className="notice">
        <h2>How this demo works</h2>
        <p>
          This demo stores links in your browser through local storage. Links stay
          on this device, they are not published to a public server, and the short
          address uses a sample domain for display. A production version would save
          links in a database and redirect visitors from a real domain.
        </p>
      </section>

      <p className="status" role="status">{message}</p>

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
        <article className="stat">
          <span>Saved links</span>
          <strong>{links.length}</strong>
          <p>Stored in this browser</p>
        </article>
        <article className="stat">
          <span>Total clicks</span>
          <strong>{stats.totalClicks}</strong>
          <p>Including simulated clicks</p>
        </article>
        <article className="stat">
          <span>Average clicks</span>
          <strong>{stats.average.toFixed(1)}</strong>
          <p>Per saved link</p>
        </article>
        <article className="stat">
          <span>Top link</span>
          <strong className="topCode">{stats.top ? stats.top.code : "None yet"}</strong>
          <p>{stats.top ? String(stats.top.clicks) + " clicks so far" : "Create a link to begin"}</p>
        </article>
      </section>

      <main className="layout">
        <section className="panel creator">
          <h2>Create a short link</h2>
          <p className="panelSub">Paste a long address, add a title if you like, and choose a custom alias or let the app generate one.</p>
          <label>Long web address
            <input
              value={longUrl}
              onChange={(event) => setLongUrl(event.target.value)}
              placeholder="https://example.com/a/very/long/page/address"
            />
          </label>
          <label>Link title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Campaign landing page"
            />
          </label>
          <label>Custom alias, optional
            <input
              value={alias}
              onChange={(event) => setAlias(event.target.value)}
              placeholder="springOffer"
            />
          </label>
          <p className="hint">Letters and numbers only. Leave the alias blank and the app will generate a short code for you.</p>
          <button type="button" className="primary big" onClick={createLink}>Create short link</button>
          <div className="previewBox">
            <span>Your short link will look like this</span>
            <strong>{DEMO_BASE + (alias.trim() || "aB3xY9")}</strong>
          </div>
          <div className="actions">
            <button type="button" className="ghost" onClick={restoreSamples}>Restore samples</button>
            <button type="button" className="danger" onClick={clearAll}>Clear all links</button>
          </div>
        </section>

        <section className="panel listPanel">
          <div className="panelHead">
            <div>
              <h2>Your links</h2>
              <p>Search, sort, copy, simulate clicks, or delete a link.</p>
            </div>
            <span className="badge">{visibleLinks.length} shown</span>
          </div>
          <div className="controls">
            <label className="grow">Search links
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, alias or address" />
            </label>
            <label>Sort by
              <select value={sort} onChange={(event) => setSort(event.target.value as "newest" | "clicks" | "title")}>
                <option value="newest">Newest first</option>
                <option value="clicks">Most clicks</option>
                <option value="title">Title order</option>
              </select>
            </label>
          </div>

          {links.length === 0 ? (
            <div className="empty">
              <h3>No links yet</h3>
              <p>Create your first short link with the form, or restore the sample links to explore the analytics.</p>
              <button type="button" className="primary" onClick={restoreSamples}>Restore sample links</button>
            </div>
          ) : visibleLinks.length === 0 ? (
            <div className="empty">
              <h3>No links match that search</h3>
              <p>Try a shorter word, or clear the search to see every saved link again.</p>
              <button type="button" className="primary" onClick={() => setSearch("")}>Clear search</button>
            </div>
          ) : (
            <ul className="linkList">
              {visibleLinks.map((link) => (
                <li key={link.id} className="linkCard">
                  <div className="linkMain">
                    <div className="linkTitleRow">
                      <h3>{link.title}</h3>
                      <span className="clickBadge">{link.clicks} clicks</span>
                    </div>
                    <p className="shortUrl">{DEMO_BASE + link.code}</p>
                    <p className="longUrl">{link.longUrl}</p>
                    <div className="track" aria-hidden="true">
                      <div className="fill" style={{ width: Math.max(3, (link.clicks / maxClicks) * 100) + "%" }} />
                    </div>
                    <p className="meta">
                      Created {formatDateTime(link.createdAt)}. Last clicked {formatDateTime(link.lastClickedAt)}.
                    </p>
                  </div>
                  <div className="linkActions">
                    <button type="button" className="secondary" onClick={() => copyLink(link)}>
                      {copiedCode === link.code ? "Copied" : "Copy link"}
                    </button>
                    <button type="button" className="primary" onClick={() => simulateClick(link.id)}>
                      Simulate click
                    </button>
                    <button type="button" className="danger" onClick={() => deleteLink(link.id)}>
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <footer className="footer">
        <p>Built with React and TypeScript by Ibrahim Khalil Ullah. This is a portfolio demo with sample data stored only in your browser.</p>
      </footer>
    </div>
  );
}
