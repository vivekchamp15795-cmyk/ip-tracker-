import test from 'node:test';
import assert from 'node:assert/strict';
import { isTender } from '../scripts/lib/tender.mjs';

const notice = (title) => ({ type: 'notice', title });

test('purchasing notices are recognised', () => {
  for (const t of [
    'Public Notice: Invitation of Quotation under Rule 155 of GFR, 2017 for Supply and Delivery of tentative 40 Refreshment items',
    'Notice Inviting Tender for housekeeping services',
    'E-Tender for annual maintenance of lifts',
    'Inviting quotations for printing work',
  ]) assert.equal(isTender(notice(t)), true, t);
});

test('real IP notices are left alone', () => {
  for (const t of [
    'Public notes : Special Opportunity under Form TM-M',
    'Clarification Regarding Non-Issuance of Any “Certificate of Excellence” or Similar Certificate of Recognition, Approval or Empanelment',
    'Vacancy Circular dated 27.11.2026 for filling up posts of UDC on deputation basis in Patent Office Delhi',
    'Public notice inviting comments on the draft Manual',
    'Transparency data: IPO government procurement card spending 2026',
  ]) assert.equal(isTender(notice(t)), false, t);
});

test('news about a tender dispute is not treated as a tender', () => {
  assert.equal(isTender({ type: 'commentary', title: 'Delhi HC on patents and the invitation of tenders for vaccines' }), false);
});
