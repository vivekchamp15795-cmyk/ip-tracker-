// Rules for the three kinds of hand-written content in src/content/.
// Each Markdown file's frontmatter (the block between the --- lines at the top) is checked
// against these rules when the site builds. If a required field is missing or wrong,
// the build stops and names the file and the field, so a mistake never reaches the live site.
// How to add a new file: see src/content/README.md.
import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { RIGHTS } from './lib/taxonomy';

const rightEnum = z.enum(Object.keys(RIGHTS) as [string, ...string[]]);
const rights = z.array(rightEnum).min(1, 'Give at least one right, e.g. [trademark]');

// Courts and offices a judgment can come from (a subset of the forums in src/lib/taxonomy.ts).
const COURTS = ['sc', 'hc-delhi', 'hc-bombay', 'hc-madras', 'hc-calcutta', 'hc-other', 'ip-office', 'foreign'] as const;

// Who wrote it, shown in the provenance line at the foot of every page.
const provenance = {
  added_on: z.coerce.date(),                   // the day you published it
  ai_assisted: z.boolean().default(false),     // true if an AI tool drafted any of the text
  reviewed_on: z.coerce.date().optional(),     // the day you checked AI-assisted text (required if ai_assisted)
  updated_on: z.coerce.date().optional(),      // the last time you changed it, if after added_on
  draft: z.boolean().default(false),           // true = shown while you work locally, left out of the live site
};
// AI-assisted text may sit as a draft before you check it, but can't go live until reviewed_on is set.
const aiNeedsReview = (d: { ai_assisted: boolean; reviewed_on?: Date; draft: boolean }) => !d.ai_assisted || !!d.reviewed_on || d.draft;
const aiNeedsReviewMessage = {
  message: 'ai_assisted is true, so add reviewed_on (the date you checked the text yourself) before removing draft: true',
  path: ['reviewed_on'],
};

const judgments = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/judgments' }),
  schema: z
    .object({
      parties: z.string().min(3),                       // "Acme Pharma Ltd v. Zenith Labs Pvt Ltd"
      court: z.enum(COURTS),
      bench: z.string().min(2),                         // "Mini Pushkarna J."
      decided_on: z.coerce.date(),
      case_no: z.string().min(2),                       // "CS(COMM) 123/2026"
      citation: z.string().optional(),                  // neutral citation, e.g. "2026:DHC:1234"
      statutes: z.array(z.string()).default([]),        // "Trade Marks Act, 1999, s. 29(4)"
      rights,
      outcome: z.string().min(2),                       // "Interim injunction granted"
      official_url: z.url({ message: 'official_url must be a full web address starting with https://' }),
      held: z.string().min(20).max(900, 'Keep "held" to 3–5 lines (about 900 characters at most)'),
      why_it_matters: z.string().min(20).max(600),
      status: z.enum(['pending', 'decided', 'stayed', 'appealed']).optional(),
      tracking: reference('tracking').optional(),       // the tracking issue this belongs to, if any
      ...provenance,
    })
    .refine(aiNeedsReview, aiNeedsReviewMessage),
});

const tracking = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/tracking' }),
  schema: z
    .object({
      question: z.string().min(10).refine((q) => q.trim().endsWith('?'), 'Write the question with a question mark at the end'),
      status: z.enum(['open', 'moving', 'settled']),
      followed_since: z.coerce.date(),
      settles_when: z.string().min(10),                 // the event that would close the issue
      rights: z.array(rightEnum).default([]),
      entries: z
        .array(
          z.object({
            date: z.coerce.date(),
            text: z.string().min(5),
            url: z.url({ message: 'Each entry needs a url: a full web address to its source' }),
            deadline: z.coerce.date().optional(),       // a date readers must act by (shown in orange on that issue's timeline)
          }),
        )
        .min(1, 'Add at least one dated entry'),
      ...provenance,
    })
    .refine(aiNeedsReview, aiNeedsReviewMessage),
});

const analysis = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/analysis' }),
  schema: z
    .object({
      title: z.string().min(5),
      date: z.coerce.date(),
      rights,
      summary: z.string().min(20).max(200, 'Keep the summary to one line (200 characters at most)'),
      judgment: reference('judgments').optional(),     // the judgment this note is about, if any
      tracking: reference('tracking').optional(),
      ...provenance,
    })
    .refine(aiNeedsReview, aiNeedsReviewMessage),
});

export const collections = { judgments, tracking, analysis };
