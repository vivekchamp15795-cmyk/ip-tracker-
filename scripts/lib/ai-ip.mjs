// Decides whether a headline belongs on the AI & IP page: it must involve BOTH artificial intelligence
// AND intellectual property. "AI in courtrooms" or "a patent for a pump" alone is not enough.
// Used by the collector (sources marked "only_ai_ip") and by the page itself, so the two always agree.
import { isAboutIP } from './normalise.mjs';

// Short names are case-sensitive, so "ai" inside another word or language never counts.
const AI_NAMES = /\bA\.?I\.?(?![A-Za-z])|\bGenAI\b|\bLLMs?\b|\bTDM\b|\bChatGPT\b|\bOpenAI\b|\bAnthropic\b|\bMidjourney\b|\bSuno\b|\bUdio\b|\bPerplexity\b/;
const AI_WORDS = /\bartificial intelligence\b|\bgenerative\b|\bmachine learning\b|\blarge language models?\b|\bchatbots?\b|\bdeep ?fakes?\b|\btext and data mining\b|\btraining data\b|\bdigital replicas?\b|\bvoice clon/i;

// Ways an AI headline can be about IP without naming a right, e.g. "Stability AI wins against Getty Images".
const IP_NAMES = /\bIP\b|\bTDM\b|\bDMCA\b/;
const IP_WORDS = /\b(personality|publicity|image) rights?\b|\blikeness\b|\bvoice clon|\bcloning (her|his|their|a|the)? ?voice|\bdigital replicas?\b|\bfair (use|dealing)\b|\btraining data\b|\btext and data mining\b|\bauthor(s|ship)?\b|\binventor(s|ship)?\b|\bwho owns\b|\bownership\b|\binfring|\broyalt(y|ies)\b|\bcreative industries\b|\bgetty images\b/i;

// Events and adverts are not developments.
const NOT_NEWS = /\bcall for papers\b|\bsave the date\b|\bwebinar\b|\bmoot\b|\binternship\b|\binvites? (research )?papers\b|\bconference\b|\bworkshop\b/i;

const mentionsAI = (title) => AI_NAMES.test(title) || AI_WORDS.test(title);
const mentionsIP = (title) => isAboutIP(title) || IP_NAMES.test(title) || IP_WORDS.test(title);

/**
 * True if a headline is about AI and IP together.
 * `source.ai_ip_site`: the whole website is about AI copyright cases, so either half is enough.
 */
export function isAiIp(title, source = {}) {
  if (NOT_NEWS.test(title)) return false;
  return source.ai_ip_site ? mentionsAI(title) || mentionsIP(title) : mentionsAI(title) && mentionsIP(title);
}
