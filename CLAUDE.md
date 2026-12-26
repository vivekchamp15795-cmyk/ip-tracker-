# IP Unpacked: the updates from IP law

## Goal
A fast, static website that collects new intellectual property law developments
(India first, then global) every 30 minutes and shows them at four speeds:
Live (1 min), Judgments to read (10 min), Analysis (20 min), Tracking (months).
Owner: an Indian lawyer and a beginner coder. Explain what you change in plain words.

## Stack
- Astro (static output), TypeScript, plain CSS with custom properties. No CSS framework.
- Collector: Node.js scripts in /scripts using rss-parser (feeds) and cheerio (HTML pages).
- Data: JSON in /data (items.json = last 30 days; status.json = per-source health;
  seen.json = links already seen on lists that give no dates).
- Hand-written content: Astro content collections in src/content (judgments, tracking, analysis).
- Search: Pagefind, run after the build.
- Automation: GitHub Actions cron every 30 minutes -> collect -> build -> deploy to GitHub Pages.
- Package manager: npm. Node: current LTS.

## Folder structure
/sources/sources.json        source registry (id, name, url, type, method, right, forum, jurisdiction)
/scripts/collect.mjs         entry point for collection
/scripts/lib/                rss.mjs, page.mjs, normalise.mjs, dedupe.mjs
/data/                       items.json, status.json, seen.json (written by scripts only)
/src/styles/tokens.css       design tokens (below); global.css imports it
/src/components/             one .astro file per component
/src/layouts/                Base.astro
/src/pages/                  routes
/src/content/                judgments/, tracking/, analysis/ (Markdown + frontmatter)
/public/fonts/               self-hosted IBM Plex woff2 files
/.github/workflows/          collect-and-deploy.yml
/tests/                      node:test unit tests for scripts

## Design tokens
Colours (light / dark):
  --paper #FAF8F3 / #12161C   --surface #FFFFFF / #1A2029
  --ink #1B2433 / #E6E9EE     --muted #5B6573 / #9AA3AF
  --rule #D9D4C7 / #2C3440    --accent #0F766E / #2DD4BF
  --alert #C2410C / #FB923C
  Rights: --patent #1D4ED8/#60A5FA  --trademark #7C3AED/#A78BFA
          --copyright #047857/#34D399  --design #BE185D/#F472B6
          --gi #92400E/#FBBF24  --other #475569/#94A3B8
  Badge background = 12% tint of the right's colour (color-mix with --surface).
Fonts: IBM Plex Serif 600 (headings), IBM Plex Sans 400/500 (body/UI),
       IBM Plex Mono 400 (citations, case numbers, times). Self-hosted, font-display: swap.
Type scale: H1 36/44, H2 28/36, H3 20/28, body 16/26, lead 18/28, meta 13/20, badge 12/16 uppercase.
Spacing: 4px base; steps 4 8 12 16 24 32 48 64. Container 1200px. 12-col grid; 8+4 on desktop.
Breakpoints: 640, 1024, 1280. Cards: 1px --rule border, 6px radius, no shadows.
Focus: 2px --accent outline, always visible. Tap targets >= 44px.
Dark mode: follow prefers-color-scheme, with a toggle stored in localStorage (data-theme on <html>).

## Data rules
- Every item: id (hash of canonical URL), title, url, source_id, published_at (ISO, IST shown),
  fetched_at, right[], forum, jurisdiction, type, summary (our own words, <= 200 chars, optional).
- Never store or display more than a headline and our own one-line summary from news sites or blogs.
- Judgments: link to the official court or IP India copy. Never copy law-report headnotes.
- A tracking entry (src/content/tracking) can have a `deadline` date, shown on that issue's timeline only. No separate deadlines page or home-page box (owner's decision, 26 Dec 2026).
- Dedupe by canonical URL, then by normalised title + date.
- Collector must never crash the whole run because one source fails: log it in status.json.
- Respect robots.txt; User-Agent "IPUnpackedBot/1.0 (+https://vivekchamp15795-cmyk.github.io/ip-tracker-/about/)"; timeout 20s; 1 request per source per run.

## Coding conventions
- Small files, clear names, comments that explain why. Prefer standard library over new packages.
- Ask before adding any dependency. Pin exact versions.
- Semantic HTML first; JavaScript only where needed (theme toggle, filters, search).
- Accessibility: one H1 per page, labelled controls, alt text, WCAG AA contrast.
- Times shown in IST with the date, e.g. "20 Dec 2026, 14:30 IST".
- Run `npm run build` and the tests before saying a task is done.

## Do
- Plan first for anything touching more than 2 files; show the plan and wait.
- Keep changes small and explain each one for a non-programmer.
- Show the "last checked" time on every page and warn when data is older than 2 hours.

## Don't
- Don't copy code, text, images or the look of pry.bebhuvan.com or any other site.
- Don't scrape behind logins or paywalls, or work around rate limits or robots.txt.
- Don't commit secrets or .env files. Don't delete data/ files without asking.
- Don't present AI-written summaries as legal advice; label them.
