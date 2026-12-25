// The word that carries a key point, to set in bold and highlight — no AI.
// In order: a figure (amounts, percentages, ratings, years, dates), else a name
// (capitalised words inside the sentence), else the value of a "Label: value" fact,
// else the longest meaningful word. Returns [before, key, after] or null.

const STOP = new Set('il lo la i gli le un uno una di a da in con su per tra fra e ed o ma se che chi non più come anche già solo del della dei delle al alla ai alle dal dalla nel nella nei sul sulla è sono era ha hanno questo questa quello quella loro dopo prima sempre ancora molto tutto tutti ogni dove quando perché the and of to in on for with'.split(' '));
const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december|gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic';
const FIGURE = new RegExp([
  `\\d{1,2}\\s(?:${MONTHS})\\b(?:\\s\\d{4})?`, // 12 giugno 2027
  `(?:${MONTHS})\\s\\d{1,2},?\\s\\d{4}`, // December 13, 2026
  '[€$£]\\s?\\d[\\d.,]*(?:\\s?(?:mila|milioni|miliardi|mln|mld|k)\\b)?', // € 590
  '[+-]?\\d[\\d.,]*\\s?(?:%|€|euro|dollari|\\$|mila|milioni|miliardi|mln|mld|km|kg|min|minuti|ore|anni|giorni|stelle|posti)(?![\\p{L}])', // 100 miliardi, +12%
  '\\d[\\d,.]*\\s?/\\s?\\d+', // 4,6/5
  '\\b(?:19|20)\\d{2}\\b', // 1962
].join('|'), 'iu');

export function keywordOf(text) {
  const t = String(text || '');
  if (t.length < 8) return null;
  const cut = (i, len) => [t.slice(0, i), t.slice(i, i + len), t.slice(i + len)];
  // "Cucina: Lombarda" — the value is the point.
  const lab = t.match(/^([^:]{2,24}):\s+(.+)$/);
  const f = t.match(FIGURE);
  if (f && f[0].trim().length >= 2) return cut(f.index, f[0].length);
  // A name inside the sentence (not its first word): one to three capitalised words.
  const name = [...t.matchAll(/(?<=[\s«"“(])\p{Lu}[\p{L}\p{N}'’&-]+(?:\s+(?:di|de|del|della|von|van|da)?\s*\p{Lu}[\p{L}\p{N}'’&-]+){0,2}/gu)]
    .filter(m => !STOP.has(m[0].toLowerCase()) && m[0].length >= 3 && (!lab || m.index > lab[1].length));
  if (name.length) { const m = name.sort((a, b) => b[0].length - a[0].length)[0]; return cut(m.index, m[0].length); }
  if (lab) { const v = lab[2].split(/[,;(]/)[0].trim(); if (v.length >= 2 && v.length <= 40) return cut(t.indexOf(v, lab[1].length), v.length); }
  const words = [...t.matchAll(/\p{L}[\p{L}'’-]{5,}/gu)].filter(m => !STOP.has(m[0].toLowerCase()));
  if (!words.length) return null;
  const m = words.sort((a, b) => b[0].length - a[0].length)[0];
  return cut(m.index, m[0].length);
}
