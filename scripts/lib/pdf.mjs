// Downloads a court's PDF and reads its text with "pdftotext", a free program (part of Poppler)
// installed on GitHub's machine by the workflow. The PDF is kept only while it is read, in the computer's temporary folder.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { USER_AGENT, TIMEOUT_MS } from './fetch.mjs';

const run = promisify(execFile);
const MAX_BYTES = 30_000_000;

export async function fetchPdfText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/pdf' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Server answered ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error('The PDF is too large');
  if (bytes.subarray(0, 5).toString() !== '%PDF-') throw new Error('The link did not return a PDF');
  const text = await pdfToText(bytes);
  if (text.trim().length < 500) throw new Error('The PDF has no readable text (it may be a scan)');
  return text;
}

/** PDF bytes → text. The temporary copy is always removed. */
export async function pdfToText(bytes) {
  const folder = await mkdtemp(join(tmpdir(), 'ip-unpacked-'));
  try {
    const file = join(folder, 'judgment.pdf');
    await writeFile(file, bytes);
    const { stdout } = await run('pdftotext', ['-layout', '-enc', 'UTF-8', file, '-'], { timeout: 30_000, maxBuffer: 50_000_000 });
    return stdout;
  } catch (err) {
    throw new Error(err.code === 'ENOENT' ? 'The PDF reader (pdftotext) is not installed' : 'The PDF could not be read');
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
