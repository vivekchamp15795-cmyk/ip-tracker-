// Works out the language of a headline so screen readers pronounce it properly.
// The site is in English (lang="en-IN"); some IP India notices are in Hindi, written in
// Devanagari script. Those get lang="hi", otherwise a screen reader reads them with an English voice.

const DEVANAGARI = /[\u0900-\u097F]/g;
const LETTERS = /\p{L}/gu;

/** "hi" if most letters are Devanagari, otherwise undefined (= the page's English). */
export function langOf(text: string): 'hi' | undefined {
  const letters = text.match(LETTERS)?.length ?? 0;
  const devanagari = text.match(DEVANAGARI)?.length ?? 0;
  return letters > 0 && devanagari / letters > 0.5 ? 'hi' : undefined;
}
