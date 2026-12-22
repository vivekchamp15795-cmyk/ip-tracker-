# Adding judgments, tracking issues and analysis

Everything you write for the site lives here, one Markdown file per entry:

| Folder | What goes in it | Page it makes |
|---|---|---|
| `judgments/` | one significant judgment | `/judgments/<file-name>/` |
| `tracking/` | one long-running issue | `/tracking/<file-name>/` |
| `analysis/` | one case note or explainer | `/analysis/<file-name>/` |

Each folder has an example file full of `[PLACEHOLDER]` text. Delete the examples once you have
real entries of your own.

## The three steps

1. **Copy the example** in the right folder and rename the copy. The file name becomes the page
   address, so use lower case and hyphens, no spaces:
   - judgments: `<court>-<year>-<short-party-names>.md`, e.g. `hc-delhi-2026-acme-v-zenith.md`
   - tracking and analysis: a few words, e.g. `bombay-hc-ip-division-rules.md`
2. **Fill in the top block** (between the two `---` lines). Keep the field names exactly as they
   are; change only what comes after the colon. Put text containing a colon in "double quotes".
   Dates are written `2026-12-20`.
3. **Check it**: run `npm run dev` and open the page at http://localhost:4321/ip-tracker-/. If you
   made a mistake, the terminal names the file and the field (for example *"official_url must be a
   full web address"*). Fix it and save; the page reloads by itself.

When you're happy, commit and push. The site rebuilds within 30 minutes.

## The fields

**Every kind** ends with these, which make the "provenance" line at the foot of the page:

- `added_on`: the day you publish it.
- `ai_assisted`: `true` if an AI tool drafted any of the text, otherwise `false`. If `true`, you
  must also give `reviewed_on`, the day you checked it yourself, before it can go live. The page
  then shows an "AI-assisted" label. An AI-assisted draft without `reviewed_on` is allowed while
  `draft: true`; your local preview marks it "AI-assisted · not reviewed".
- `updated_on` (optional): the day of your last change.
- `draft` (optional): `true` keeps it off the live site while you work on it.

**Judgments**: `parties`, `court` (one of `sc`, `hc-delhi`, `hc-bombay`, `hc-madras`,
`hc-calcutta`, `hc-other`, `ip-office`, `foreign`), `bench`, `decided_on`, `case_no`, `citation`
(optional), `statutes` (a list), `rights` (a list from `patent`, `trademark`, `copyright`,
`design`, `gi`, `plant-varieties`, `confidential`, `domain`, `other`), `outcome`, `official_url`,
`held` (3–5 lines, your own words), `why_it_matters`, `status` (optional: `pending`, `decided`,
`stayed`, `appealed`), and `tracking` (optional: the file name, without `.md`, of the tracking
issue it belongs to).

- `official_url` must point to the court's or IP India's own copy. Never paste text from law
  reports or their headnotes.
- Write `statutes` the same way each time (e.g. `"Trade Marks Act, 1999, s. 29(4)"`). Judgments
  citing the same section are then linked to each other under "Related".

**Tracking**: `question` (ends with `?`), `status` (`open`, `moving` or `settled`),
`followed_since`, `settles_when` (the event that would close it), `rights` (optional), and
`entries`. Each entry has a `date`, a `text` and a `url` to its source. It can also have a
`deadline`: if that date falls in the next 7 days, it appears under "Deadlines this week" on the
home page. Under the top block, write "the story so far" as a short paragraph. To update an issue,
add a new entry and change `status` if needed.

**Analysis**: `title`, `date`, `rights`, `summary` (one line, 200 characters at most),
`judgment` and `tracking` (optional file names, as above). Under the top block, write the note
using these four headings exactly. The build stops if one is missing:

```
## Facts
## Held
## Why it matters
## What would change it
```

## Where the rules live

The full rules are in `src/content.config.ts`, if you ever want to add a field. Ask before changing
them, because the pages rely on them.
