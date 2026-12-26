// Polite fetching: every request says who we are, gives up after 20 seconds,
// and turns failures into plain-English errors for data/status.json.

export const USER_AGENT = 'IPUnpackedBot/1.0 (+https://vivekchamp15795-cmyk.github.io/ip-tracker-/about/)';
export const BOT_TOKEN = 'IPUnpackedBot'; // the name robots.txt rules would use for us
export const TIMEOUT_MS = 20_000;

/**
 * Downloads a URL as text. Throws an Error with a readable message on failure;
 * for HTTP errors the Error also carries `.status` (e.g. 404).
 * `fetchImpl` lets tests pass a fake instead of going to the network.
 */
export async function fetchText(url, { timeoutMs = TIMEOUT_MS, fetchImpl = globalThis.fetch } = {}) {
  let res;
  try {
    res = await fetchImpl(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, */*;q=0.5',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new Error(describeNetworkError(err, timeoutMs));
  }
  if (!res.ok) {
    const error = new Error(`Server answered ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`);
    error.status = res.status;
    throw error;
  }
  try {
    return await res.text();
  } catch (err) {
    throw new Error(describeNetworkError(err, timeoutMs));
  }
}

/** Downloads a file as bytes (used for the open dataset's compressed files). */
export async function fetchBytes(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw Object.assign(new Error(`Server answered ${res.status}`), { answered: true });
    return Buffer.from(await res.arrayBuffer());
  } catch (err) {
    throw err.answered ? err : new Error(describeNetworkError(err, TIMEOUT_MS));
  }
}

function describeNetworkError(err, timeoutMs) {
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
    return `Timed out after ${timeoutMs / 1000} seconds`;
  }
  const code = err?.cause?.code;
  if (code === 'ENOTFOUND') return 'Could not find the website (DNS lookup failed)';
  if (code === 'ECONNREFUSED') return 'The website refused the connection';
  if (code === 'ECONNRESET') return 'The connection was cut off';
  if (code && code.startsWith('CERT') || code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') return 'The website\'s security certificate could not be verified';
  return `Could not connect${code ? ` (${code})` : ''}: ${err?.message ?? 'unknown error'}`;
}
