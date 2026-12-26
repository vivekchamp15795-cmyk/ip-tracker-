// The AI & IP page's rule, checked against real headlines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAiIp } from '../scripts/lib/ai-ip.mjs';
import { normaliseEntry } from '../scripts/lib/normalise.mjs';

test('headlines about AI and IP together are kept', () => {
  for (const t of [
    'Bombay High Court Protects Shreya Ghoshal’s Voice and Personality Rights; Restrains AI Platforms From Cloning Her Voice Without Consent',
    'ChatGPT creator OpenAI loses second trademark opposition in Singapore',
    'AI and Copyright in 2026: What We Learned and What’s Ahead',
    'Stability AI wins round two against Getty Images in the Court of Appeal',
    'So Long, and Thanks for All the Training Data: AG Szpunar issues opinion in Like Company v Google',
    'Why the TDM Exception Requires Overriding Mandatory Status in the International Arena',
    'AI reverse engineering: independent discovery or trade secret misappropriation under Thai law?',
    'GenAI Innovation Soaring, With Patent Activity Nearly Tripling in Two Years',
  ]) assert.ok(isAiIp(t), t);
});

test('AI alone, IP alone, and events are left out', () => {
  for (const t of [
    'At SCAORA Conference, Judges & Senior Advocates Flag Risks Of AI Use By Lawyers',
    'Delhi High Court Issues Notice in Plea Seeking Transparency and Fair Play in Use of AI in Litigation',
    'Delhi High Court restrains NBFCs from using AI facial recognition data beyond KYC; cites right to privacy',
    'Brand Visibility in the Age of AI: New Insights into Changing Marketing Priorities',
    'WIPO Pearl Adds Multimodal AI Terminology Developed with the Government of Canada',
    'From $110.7 Million to $2: Judge Slashes Patent Infringement Damages Against Apple',
    'Save the Date: AI, Authorship, and the Public Interest',
    'Air India said the AI flight was delayed',
  ]) assert.ok(!isAiIp(t), t);
});

test('a site wholly about AI copyright cases needs only one of the two', () => {
  const site = { ai_ip_site: true };
  assert.ok(isAiIp('Roblox seeks dismissal of Beaulier’s First Amended Complaint and DMCA CMI claim', site));
  assert.ok(!isAiIp('Roblox seeks dismissal of Beaulier’s First Amended Complaint and DMCA CMI claim'));
  assert.ok(!isAiIp('Happy holidays to all our readers', site));
});

test('a source marked only_ai_ip keeps only those headlines', () => {
  const source = { id: 'x', url: 'https://example.org/', right: ['other'], detect_right: true, only_ai_ip: true, forum: 'media', jurisdiction: 'in', type: 'commentary' };
  const make = (title) => normaliseEntry({ title, link: 'https://example.org/a' }, source, '2026-12-26T00:00:00.000Z');
  assert.equal(make('AI and the future of courts'), null);
  assert.deepEqual(make('OpenAI sued for copyright infringement').right, ['copyright']);
});
