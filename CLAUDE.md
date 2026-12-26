# IP Unpacked: the updates from IP law

## Goal
A fast, static website that collects new intellectual property law developments
(India first, then global) every 30 minutes and shows them at three speeds:
Live (1 min), Judgments to read (10 min), Tracking (months).
(The Analysis section was removed: owner's decision, 26 Dec 2026.)
Owner: an Indian lawyer and a beginner coder. Explain what you change in plain words.

## Stack
- Astro (static output), TypeScript, plain CSS with custom properties. No CSS framework.
- Collector: Node.js scripts in /scripts using rss-parser (feeds) and cheerio (HTML pages).
- Data: JSON in /data (items.json = last 30 days, law changes 12 months; status.json = per-source health;
  seen.json = links already seen on lists that give no dates).
- Hand-written content: Astro content collections in src/content (judgments, tracking).
- Search: Pagefind, run after the build.
- Automation: GitHub Actions cron every 30 minutes -> collect -> build -> deploy to GitHub Pages.
  GitHub starts only about half of those runs, so the site says "about once an hour": keep that wording (owner's decision, 26 Dec 2026).
- Package manager: npm. Node: current LTS.

## Folder structure
/sources/sources.json        source registry (id, name, url, type, method, right, forum, jurisdiction)
/scripts/collect.mjs         entry point for collection
/scripts/lib/                rss.mjs, page.mjs, normalise.mjs, dedupe.mjs, law-type.mjs, tender.mjs, ai-ip.mjs, federal-register.mjs; judgment finder: finder.mjs,
                             judgment-parse.mjs, judgment-store.mjs, court-dataset.mjs, pdf.mjs
/data/                       items.json, status.json, seen.json, judgments.json (written by scripts only)
/src/styles/tokens.css       design tokens (below); global.css imports it
/src/components/             one .astro file per component
/src/layouts/                Base.astro
/src/pages/                  routes
/src/content/                judgments/, tracking/ (Markdown + frontmatter); case-summaries.json (short approved summaries); key-law-changes.json (approved law changes); ai-ip.json (approved AI & IP entries and questions)
/public/fonts/               self-hosted woff2 files and their licences
/public/photos/              pictures (large, small and thumbnail copies)
/.github/workflows/          collect-and-deploy.yml
/tests/                      node:test unit tests for scripts

## Design tokens
Look: "Chambers" (navy and gold), chosen by the owner on 26 Dec 2026.
Colours (light / dark):
  --paper #FBF8EF / #0F1A2C   --surface #FFFFFF / #16243A
  --ink #14213A / #EEF0F4     --muted #556075 / #A9B3C4
  --rule #DCD5C3 / #2B3A52    --accent #7A5710 / #DDB862 (gold)
  --alert #B5371A / #FF9E7D
  Rights: --patent #1D4ED8/#82B4FF  --trademark #6D28D9/#BFA8FF
          --copyright #04694C/#62D4A4  --design #B01655/#F892C1
          --gi #8A3D0C/#F0AE82  --other #475569/#A9B3C4
  Rights are shown as coloured words, not pills. The header stays navy in both themes.
Images: a picture behind the title of Home, each section page and each /rights/ page (PhotoBanner.astro), always on navy; one per Tracking issue.
  Home and Judgments use real court photographs (free licence, caption and credit always shown). The rest are AI-generated and always
  labelled "AI-generated image": general scenes only, never a real court, person or brand, and no readable text. Details in src/lib/photos.ts,
  files in public/photos (webp). Never put a picture beside an individual judgment or headline (owner's decision, 26 Dec 2026).
Fonts: Libre Caslon Text 400 (headings), Figtree 400/500 (body/UI),
       IBM Plex Mono 400 (citations, case numbers). Self-hosted, font-display: swap.
Type scale: H1 34/44, H2 24/34, H3 18/28, body 16/26, lead 18/28, meta 14/20, badge 13/20 (sentence case).
Spacing: 4px base; steps 4 8 12 16 24 32 48 64. Container 1200px. 12-col grid; 8+4 on desktop.
Breakpoints: 640, 1024, 1280. Cards: 1px --rule border, 3px radius, no shadows.
Focus: 2px --accent outline, always visible. Tap targets >= 44px.
Dark (navy) is the default for everyone; a toggle switches to light, stored in localStorage (data-theme on <html>).

## Data rules
- Every item: id (hash of canonical URL), title, url, source_id, published_at (ISO, IST shown),
  fetched_at, right[], forum, jurisdiction, type, summary (our own words, <= 200 chars, optional).
- Never store or display more than a headline and our own one-line summary from news sites or blogs.
- Judgments: link to the official court or IP India copy where we have it. The automatic list may link to
  the Dattam Labs open dataset, Indian Kanoon or a news report instead, always labelled as such (owner's decision, 26 Dec 2026).
  Full summaries (src/content/judgments) always need the official copy. Never copy law-report headnotes.
- The judgment finder publishes only facts the source gives (parties, court, date, case number, judge, right).
  Credit Dattam Labs (CC BY 4.0) wherever its data is shown; never visit the eCourts portal (it has a CAPTCHA).
  Dataset orders that decide nothing (withdrawn, settled, not pursued) are left out: the finder opens each one first.
  No automatic summaries: the short ones in src/content/case-summaries.json are drafted from the full order (official or
  dataset copy, never a news report), approved by the owner before publishing, and labelled "AI-assisted summary, not legal advice".
  data/judgments.json is permanent: never drop entries by age.
- Law changes: official notices are re-labelled law/consultation from their headline (scripts/lib/law-type.mjs) and kept 12 months;
  every other page shows 30 days (owner's decision, 26 Dec 2026).
- An office's own tender and quotation notices stay on Notices and Live but not in the home page's top stories
  (scripts/lib/tender.mjs; owner's decision, 26 Dec 2026).
- Key law changes (src/content/key-law-changes.json): permanent list; every entry is read from its source, approved by the owner
  before publishing, and labelled AI-assisted.
- AI & IP page (src/pages/ai-ip.astro): a headline must involve both AI and IP (scripts/lib/ai-ip.mjs); India first.
  Its key entries and questions (src/content/ai-ip.json) follow the Key law changes rules; mark based_on_reports when the order or official text was not opened.
  Ideas may come from pry.bebhuvan.com, never its text, code or look (owner's request, 26 Dec 2026).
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
