// Decides whether an official headline is really about a law change.
// IP offices publish everything in one list, so a source's fixed type ("notice") hides new Acts,
// rules and consultations. This looks at the words of the headline (and, on GOV.UK, the web address).
// Only official "notice" sources are re-labelled: a blog's headline about a new law stays commentary.
// When in doubt it stays a notice, because a wrong "law" label is worse than a missed one.

const CONSULTATION = [
  /\b(public|stakeholder|written|initiates?|launch(es|ed)?|opens?|joint) consultations?\b/i,
  /\bconsultations? (on|paper|document|regarding|concerning)\b/i,
  /\bcalls? for (evidence|views|comments)\b/i,
  /\b(seek(s|ing)?|invit(es?|ing|ation of|ation for)|requests? for) (public |stakeholder |written )?(comments|views|feedback|suggestions|objections)\b/i,
  /\b(notice of )?proposed (rule(s|making)?|amendments?|regulations?)\b/i,
  /\bdraft (rules|bill|regulations|amendment|guidelines|manual)\b/i,
  /\b(tomada p[úu]blica de subs[íi]dios|consulta p[úu]blica|consultation publique)\b/i,
];
const CONSULTATION_LINK = /^https:\/\/www\.gov\.uk\/government\/(consultations|calls-for-evidence)\//;

// An instrument (Act, Rules, Treaty…) together with something happening to it.
const INSTRUMENT = String.raw`(acts?|bill|rules?|regulations?|ordinance|decree|directive|treaty|agreement|protocol|convention|legislation|statute|(?<!\bcase )laws?)`;
const CHANGE = String.raw`(amend(s|ed|ing|ments?)?|revis(es|ed|ion|ions)|enact(s|ed|ment)|promulgat\w+|adopt(s|ed|ion)|passe[sd]|enter(s|ed|ing)? into force|entry into force|com(es?|ing) into (force|effect|operation)|commence(s|d|ment)|takes? effect|accedes?|accession|ratif\w+|implement(s|ed|ing|ation)|repeal(s|ed)?|changes? to)`;
const LAW = [
  new RegExp(String.raw`\b${INSTRUMENT}\b.*\b${CHANGE}\b`, 'i'),
  new RegExp(String.raw`\b${CHANGE}\b.*\b${INSTRUMENT}\b`, 'i'),
  /\b(final|interim) rule\b/i,
  /\bnew (\w+ ){0,3}(act|rules|regulations?|law|decree|ordinance)\b/i,
  // A country joining a treaty changes the law there.
  /\b(joins|accedes to|ratifies)\b.*\b(act|agreement|protocol|treaty|convention)\b/i,
];

// Events, anniversaries and broken web forms that merely mention an Act or a consultation.
const NOT_A_CHANGE = /\b(celebrat\w+|anniversary|years of|webinar|seminar|workshop|unavailable|indispon[íi]vel)\b/i;

/** 'consultation', 'law', or the source's own type if the headline doesn't clearly say so. */
export function typeFor(title, url, source) {
  if (source.type !== 'notice') return source.type;
  if (NOT_A_CHANGE.test(title)) return source.type;
  if (CONSULTATION_LINK.test(url) || CONSULTATION.some((re) => re.test(title))) return 'consultation';
  if (LAW.some((re) => re.test(title))) return 'law';
  return source.type;
}

// Gazette headlines often leave out the word "draft" ("Trademark amendment rules 2025" was only a proposal),
// so the list's own description decides. It must say that a draft is being published, not merely that one came before.
const DRAFT = /\bpublish(es|ing)? draft\b|^draft\b|\bpublication of draft\b|\binvit(es|ing) (public )?(objections|comments|suggestions)\b/i;

/** True if the description (or, without one, the headline) says this is a draft open to change. */
export function isDraft(title, hint) {
  return hint !== undefined && (DRAFT.test(hint) || DRAFT.test(title));
}
