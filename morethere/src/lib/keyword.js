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

// Counters of a social post («176 likes, 12 comments», «1.204 mi piace») are page furniture, never the point.
const COUNTERS = /^\s*[\d.,]+\s*(?:likes?|mi piace|views|visualizzazioni|followers|follower)\b/i;
const URL_RE = /\bhttps?:\/\/\S+|\bwww\.\S+/gi;

/**
 * The key point as a span of the ORIGINAL string: { start, end, text, rule } with text === original.slice(start, end),
 * or null. Rules in order: figure, name inside the sentence, value of «Label: value», longest meaningful word.
 * Links are masked (same length, so positions stay true); social counters give null.
 */
export function keywordSpan(text) {
  const t = String(text || '');
  if (t.length < 8 || COUNTERS.test(t)) return null;
  const m0 = t.replace(URL_RE, x => ' '.repeat(x.length)); // same positions, no links
  const span = (start, len, rule) => ({ start, end: start + len, text: t.slice(start, start + len), rule });
  const lab = m0.match(/^([^:]{2,24}):\s+(.+)$/);
  const f = m0.match(FIGURE);
  if (f && f[0].trim().length >= 2) return span(f.index, f[0].length, 'figure');
  const name = [...m0.matchAll(/(?<=[\s«"“(])\p{Lu}[\p{L}\p{M}\p{N}'’&-]+(?:\s+(?:di|de|del|della|von|van|da)?\s*\p{Lu}[\p{L}\p{M}\p{N}'’&-]+){0,2}/gu)]
    .filter(m => !STOP.has(m[0].toLowerCase()) && m[0].length >= 3 && (!lab || m.index > lab[1].length));
  if (name.length) { const m = name.sort((a, b) => b[0].length - a[0].length || a.index - b.index)[0]; return span(m.index, m[0].length, 'name'); }
  if (lab) { const v = lab[2].split(/[,;(]/)[0].trim(); if (v.length >= 2 && v.length <= 40) return span(m0.indexOf(v, lab[1].length), v.length, 'label'); }
  const words = [...m0.matchAll(/\p{L}[\p{L}\p{M}'’-]{5,}/gu)].filter(m => !STOP.has(m[0].toLowerCase()));
  if (!words.length) return null;
  const m = words.sort((a, b) => b[0].length - a[0].length || a.index - b.index)[0];
  return span(m.index, m[0].length, 'word');
}

/** Compatible form: [before, key, after] or null. */
export function keywordOf(text) {
  const s = keywordSpan(text); if (!s) return null;
  const t = String(text); return [t.slice(0, s.start), s.text, t.slice(s.end)];
}
