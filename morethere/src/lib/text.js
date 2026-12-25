// Shared reading of a piece of text, for every engine that needs it (Da fare, keywords, Per te…).
// Keeps the original string and positions; the folded form for matching is the same as fold() elsewhere
// (lowercase, no accents). Links, quotes, money and version numbers are told apart before anything is lost.

export const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const URL_RE = /\bhttps?:\/\/[^\s<>«»"“”]+|\bwww\.[^\s<>«»"“”]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|it|org|net|app|io|eu|co|ch|fr|de|es|uk)(?:\/[^\s<>«»"“”]*)?/gi;
// «…», "…", “…”: someone else's words. A promise inside quotes is not yours.
const QUOTE_RE = /«[^»]*»|“[^”]*”|"[^"]*"/g;
// Numbers that are not times: prices, percentages, versions, measures.
const NOT_TIME_RE = /(?:[€$£]\s?\d[\d.,]*)|(?:\d[\d.,]*\s?(?:€|euro|eur|\$|dollari|%|km|kg|mb|gb|cm|mm|ml|lt|mq)\b)|(?:\b(?:versione|version|release|ver|v|ios|android)\.?\s?\d+(?:\.\d+)+)/gi;

/** Removes links and quoted text, keeping the rest. Returns the folded form and what was removed. */
export function analyse(text) {
  const original = String(text || '');
  const links = original.match(URL_RE) || [];
  let rest = original.replace(URL_RE, ' ');
  const quotes = rest.match(QUOTE_RE) || [];
  rest = rest.replace(QUOTE_RE, ' ');
  // Apostrophes become spaces; runs of spaces become one (a new line stays: it ends a clause).
  const plain = fold(rest).replace(/['’`]/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').trim();
  const noNumbers = plain.replace(NOT_TIME_RE, ' ');
  return { original, links, quotes, plain, noNumbers, hasLink: links.length > 0 };
}

/** Clauses: split on sentence ends and question marks, so «Mi mandi il PDF? E a che ora arrivi?» is two. */
export function clauses(plain) {
  // A clause needs a word: «??» or «!!» alone is punctuation, not a second question.
  return String(plain || '').split(/(?<=[?!.;\n])\s*/).map(s => s.trim()).filter(s => /[a-z0-9]/.test(s));
}

/** True when the word is a whole word of the folded text (no stem hidden inside another word). */
export const hasWord = (plain, w) => new RegExp(`(^|[^a-z0-9])${w}([^a-z0-9]|$)`).test(plain);
export const words = plain => (String(plain || '').match(/[a-z0-9]+/g) || []);
