// Spots an office's own purchasing notices (tenders, invitations to quote), such as one for refreshments.
// They stay on the Notices and Live pages, but are not IP law news, so the home page's top stories skip them.
// Only official notices are checked: a news headline about a tender dispute may well be IP news.
// When in doubt the notice stays in, because hiding a real one is worse than showing a tender.

const TENDER = [
  /\b(invitation|inviting|invites?|request|call)\b.{0,20}\b(quotations?|tenders?|bids?)\b/i,
  /\b(e-?tenders?|tender notice|notice inviting tender|quotation notice|tender (for|document|no\b))/i,
  /\b(GFR|general financial rules)\b/i,
];

export function isTender(item) {
  return item.type === 'notice' && TENDER.some((re) => re.test(item.title));
}
