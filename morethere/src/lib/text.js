// Shared reading of a piece of text, for every engine that needs it (Da fare, keywords, Per te…).
// Keeps the original string and positions; the folded form for matching is the same as fold() elsewhere
// (lowercase, no accents). Links, quotes, money and version numbers are told apart before anything is lost.

// Plain ASCII needs no decomposition (NFD leaves it as it is): the same result, without the cost.
export const fold = s => { const l = String(s || '').toLowerCase(); return /[^\x00-\x7f]/.test(l) ? l.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : l; };

const URL_RE = /\bhttps?:\/\/[^\s<>«»"“”]+|\bwww\.[^\s<>«»"“”]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|it|org|net|app|io|eu|co|ch|fr|de|es|uk)(?:\/[^\s<>«»"“”]*)?/gi;
// «…», "…", “…”: someone else's words. A promise inside quotes is not yours.
const QUOTE_RE = /«[^»]*»|“[^”]*”|"[^"]*"/g;
// Numbers that are not times: prices, percentages, versions, measures.
const NOT_TIME_RE = /(?:[€$£]\s?\d[\d.,]*)|(?:\d[\d.,]*\s?(?:€|euro|eur|\$|dollari|%|km|kg|mb|gb|cm|mm|ml|lt|mq)\b)|(?:\b(?:versione|version|release|ver|v|ios|android)\.?\s?\d+(?:\.\d+)+)/gi;

/** Removes links and quoted text, keeping the rest. Returns the folded form and what was removed. */
// The same message is read many times (every chat, every render): its analysis is kept, bounded. Callers never change it.
const analysed = new Map();
export function analyse(text) {
  const key = String(text ?? ''); const hit = analysed.get(key); if (hit) return hit;
  const a = analyseNow(key); if (analysed.size > 4000) analysed.clear(); analysed.set(key, a); return a;
}
function analyseNow(text) {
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
const wordRe = new Map();
export const hasWord = (plain, w) => { let re = wordRe.get(w); if (!re) { re = new RegExp(`(^|[^a-z0-9])${w}([^a-z0-9]|$)`); if (wordRe.size > 2000) wordRe.clear(); wordRe.set(w, re); } return re.test(plain); };
export const words = plain => (String(plain || '').match(/[a-z0-9]+/g) || []);

// A site's own calls to action are not the content: «Segui La Zampa su Facebook (clicca qui)…»,
// «iscriviti alla newsletter», «leggi anche», «abbonati». Sentences (or « - » pieces) that are only that go.
const PROMO = [
  /\bsegui(?:ci|teci)?\b[^.!?]{0,60}\b(?:su|on)\s+(?:facebook|instagram|x|twitter|telegram|whatsapp|tiktok|youtube|threads|linkedin|google news)\b/i,
  /\(?\bclicca qui\b\)?/i, /\bclick here\b/i,
  /\biscriviti\b[^.!?]{0,40}\bnewsletter\b/i, /\bnewsletter\b[^.!?]{0,30}\b(?:settimanale|gratuita|quotidiana)\b/i,
  /\bnon perder(?:ti|e)\b[^.!?]{0,40}\b(?:notizie|aggiornamenti|storie|novità)\b/i,
  /^\s*(?:leggi anche|potrebbe interessarti|guarda anche|abbonati|scarica l['’]app|riproduzione riservata)\b/i,
  /\b(?:follow us|sign up for|subscribe to)\b/i, /©\s*riproduzione riservata/i,
];
export const isPromo = s => PROMO.some(re => re.test(String(s || '')));
export function stripPromo(text) {
  const t = String(text || '').trim();
  if (!t || !isPromo(t)) return t;
  return t.split(/(?<=[.!?…])\s+|\s+[-–—]\s+/).filter(p => p.trim() && !isPromo(p)).join(' ').replace(/\s*\.{3}$|…$/, m => m).trim();
}

// Anti-bot walls and error pages answer instead of the article: «Accesso limitato… attività insolita, tipica dei
// programmi automatici», «Just a moment…», «Access denied». Their words are not the content.
const BLOCK = [
  /\baccesso limitato\b/i, /\battività insolita\b/i, /\bprogrammi automatici\b/i, /\bindirizzo ip\b[^.]{0,60}\b(?:limitat|bloccat)/i,
  /\bse pensi che il blocco sia un errore\b/i, /\bvietato l['’]uso di qualsiasi dispositivo\b/i, /\bnon sono un robot\b/i,
  /^\s*just a moment/i, /\battention required\b/i, /\baccess denied\b/i, /\bverify (?:you are|that you are) (?:a )?human\b/i,
  /\bare you a robot\b/i, /\bunusual (?:traffic|activity)\b/i, /\benable javascript and cookies\b/i, /\bcaptcha\b/i,
  /^\s*(?:403 forbidden|forbidden|404 not found|pagina non trovata|errore 40[34])\s*$/i, /\brequest (?:blocked|rejected)\b/i,
];
export const isBlockText = s => BLOCK.some(re => re.test(String(s || '')));

/** A readable title from the link itself: …/cronaca/sala-processo-santa-giulia-12345.html → «Sala processo santa giulia». */
export function titleFromUrl(raw) {
  let u; try { u = new URL(raw); } catch { return ''; }
  const segs = u.pathname.split('/').filter(Boolean).map(s => decodeURIComponent(s).replace(/\.(s?html?|php|aspx?)$/i, ''));
  const best = segs.filter(s => /[a-z]/i.test(s) && s.split(/[-_]+/).filter(w => /[a-z]{2}/i.test(w)).length >= 3).pop() || '';
  const words = best.split(/[-_]+/).filter(w => w && !/^\d+$/.test(w) && !/^[a-z]?\d{3,}[a-z]?$/i.test(w) && !/^(?=.*\d)(?=.*[a-z])[a-z\d]{6,}$/i.test(w) && !/^(amp|index|html|news|articolo|article)$/i.test(w));
  const t = words.join(' ').trim();
  return t ? (t[0].toUpperCase() + t.slice(1)).slice(0, 140) : '';
}
