// «Per te»: the subjects you keep saving, read from your discoveries without AI.
// A subject is a proper name (brand, person, place) or a hashtag that comes back
// across several saves; recent saves weigh more. Returns the strongest few.
const STOP = new Set(('il lo la i gli le un uno una di a da in con su per tra fra e o ma che chi non più come dove quando cosa questo questa quello quella mio tuo suo nostro loro the a an of and or to in on for with at by from is are was this that these those my your our new best top how why what who when where your nel nella nei negli delle dei degli della dello alla allo alle agli sul sulla sui come ecco tutto tutti oggi ieri domani ' +
  'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre january february march april may june july august september october november december ' +
  'lunedì martedì mercoledì giovedì venerdì sabato domenica monday tuesday wednesday thursday friday saturday sunday ' +
  'instagram tiktok youtube facebook google pinterest reddit twitter linkedin whatsapp spotify amazon wikipedia apple maps www com it http https video foto reel post story stories likes comments commenti temi cucina indirizzo prezzo voto orari sito home pagina').split(/\s+/));
// Ordinary nouns that open titles: never a subject on their own.
const COMMON = new Set(('sport watch watches video foto photo ricetta ricette recipe hotel albergo casa home viaggio viaggi travel design moda fashion arte art musica music cibo food news notizie guida guide idee idea ideas regalo regali gift gifts libro libri book books film serie show mostra evento eventi concerto ristorante bar caffè cafe pizza vino wine birra beer orologio orologi auto car moto bici bike scarpe shoes borsa bag tecnologia tech scienza salute health fitness yoga mercato mercati economia finanza politica storia cultura natura mare montagna città city weekend vacanza vacanze offerta offerte nuovo nuova nuovi nuove primo prima migliori migliore best top tutto tutti cosa come perché quando dove ecco questo questa').split(/\s+/));
// First words shared by unrelated names (New York / New Balance, San Siro / San Pellegrino): never a subject by themselves.
const GENERIC_HEAD = new Set(('new san santa saint sainte st grand gran grande big little old nuovo nuova villa palazzo casa museo hotel lago monte porta piazza via corso ponte castello real royal united north south east west nord sud est ovest upper lower').split(' '));
const NAME_RE = /(?:^|[\s(«"“'’-])((?:[A-ZÀ-Ý][\p{L}\p{N}&'’.-]{1,24})(?:\s+(?:di|de|del|della|da|von|van|&)?\s*[A-ZÀ-Ý][\p{L}\p{N}&'’.-]{1,24}){0,2})/gu;
const TAG_RE = /#([\p{L}\p{N}_]{3,30})/gu;
const clean = s => s.replace(/[.'’-]+$/g, '').trim();
const key = s => { const l = String(s ?? '').toLowerCase(); return /[^\x00-\x7f]/.test(l) ? l.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : l; };

export function subjectsOf(text) {
  const out = new Map();
  const t = String(text || '');
  for (const sentence of t.split(/(?<=[.!?\n•])\s+/)) {
    for (const m of sentence.matchAll(NAME_RE)) {
      const name = clean(m[1]);
      const words = name.split(/\s+/);
      // A lone capitalised word opening a sentence is just grammar («Sport watches»), unless it is an acronym.
      const atStart = sentence.slice(0, m.index + m[0].indexOf(m[1])).trim() === '';
      if (atStart && words.length === 1 && COMMON.has(key(name))) continue;
      // The first word of a sentence is capitalised anyway: keep it only if it is a name elsewhere too (handled by counting).
      if (words.every(w => STOP.has(key(w)))) continue;
      const rest = words.slice(); if (rest.length > 1 && STOP.has(key(rest[0])) && !GENERIC_HEAD.has(key(rest[0]))) rest.shift();
      while (rest.length > 1 && /^(di|de|del|della|da|von|van|&)$/i.test(rest[0])) rest.shift();
      const trimmed = rest.join(' ');
      if (trimmed.length < 3 || /^\d/.test(trimmed)) continue;
      out.set(key(trimmed), trimmed);
      // «Musei di New York», «Scarpe New Balance»: the capital of the opening word is grammar, the rest is the name.
      if (atStart && rest[0] === words[0]) { const tail = trimmed.split(/\s+/).slice(1); while (tail.length && /^(di|de|del|della|da|von|van|&)$/i.test(tail[0])) tail.shift(); const tn = tail.join(' '); if (tn.length >= 3 && /^[A-ZÀ-Ý]/.test(tn) && !tail.every(w => STOP.has(key(w)))) out.set(key(tn), tn); }
      // «Rolex Daytona», «Rolex Submariner»: the brand alone is a subject too.
      const head = trimmed.split(/\s+/);
      if (head.length > 1 && head[0].length >= 4 && !STOP.has(key(head[0])) && !GENERIC_HEAD.has(key(head[0]))) out.set(key(head[0]), head[0]);
    }
  }
  for (const m of t.matchAll(TAG_RE)) { const k = key(m[1]); if (!STOP.has(k) && !/^\d+$/.test(k)) out.set(k, m[1]); }
  return out;
}

/** A link without what only tracks the click: utm_*, fbclid, gclid…, the fragment, «www.» and a trailing slash. */
const canonCache = new Map();
export function canonicalUrl(u) {
  const raw = String(u ?? ''); const hit = canonCache.get(raw); if (hit !== undefined) return hit;
  const v = canonicalNow(raw); if (canonCache.size > 20000) canonCache.clear(); canonCache.set(raw, v); return v;
}
function canonicalNow(u) {
  // Plain links (no query, no fragment, no credentials, no port) need no parser: the same result, much cheaper.
  const m = /^(https?):\/\/(?:www\.)?([a-z0-9.-]+)(\/[^?#\s@]*)?$/i.exec(u);
  if (m) return `${m[1].toLowerCase()}://${m[2].toLowerCase()}${(m[3] || '/').replace(/\/$/, '') || ''}`.replace(/^(https?:\/\/[^/]+)$/, '$1');
  try {
    const x = new URL(String(u)); x.hash = ''; x.hostname = x.hostname.replace(/^www\./, '').toLowerCase();
    [...x.searchParams.keys()].forEach(k => { if (/^(utm_|fbclid|gclid|dclid|mc_|igshid|igsh|si$|ref$|ref_src|spm|_hs)/i.test(k)) x.searchParams.delete(k); });
    x.searchParams.sort(); return x.toString().replace(/\/(\?|$)/, '$1');
  } catch { return String(u || ''); }
}
const wordIn = (big, small) => ` ${big} `.includes(` ${small} `);

/**
 * The subjects you keep saving. Only public material counts: the title and the «In breve» lines of a saved link
 * (never your own notes, never items without a link). Copies of the same link or title count once; a subject
 * needs two distinct saves; names of friends (`exclude`) never leave the phone. A month-old save counts half.
 */
// What one discovery says (its link, title key and subjects) depends only on its own fields: read once per
// item object, again only if one of those fields changed. Editing one discovery does not re-read the others.
const itemReading = new WeakMap();
function readItem(i) {
  const hit = itemReading.get(i);
  if (hit && hit.url === i.url && hit.title === i.title && hit.note === i.note && hit.pub === i.summary_public) return hit;
  const bullets = i.summary_public === false ? '' : String(i.note || '').split('\n').filter(l => l.startsWith('• ')).slice(0, 3).join('\n');
  const r = { url: i.url, title: i.title, note: i.note, pub: i.summary_public, id: canonicalUrl(i.url), tk: key(String(i.title || '')).trim(), seen: [...subjectsOf(`${i.title || ''}\n${bullets}`)] };
  itemReading.set(i, r); return r;
}
export function topicsOf(items, { now = Date.now(), max = 4, exclude = [] } = {}) {
  const score = new Map(); const label = new Map(); const count = new Map();
  const banned = new Set(exclude.flatMap(n => { const k = key(String(n || '').trim()); return k ? [k, ...k.split(/\s+/).filter(w => w.length >= 3)] : []; }));
  const seenItems = new Set();
  for (const i of items || []) {
    if (!i?.url) continue;
    const r = readItem(i); const { id, tk } = r;
    if (seenItems.has(id) || (tk && seenItems.has('t:' + tk))) continue;
    seenItems.add(id); if (tk) seenItems.add('t:' + tk);
    const age = Math.max(0, (now - (Number.isFinite(i.created) ? i.created : now)) / 86400000);
    const w = 1 / (1 + age / 30);
    for (const [k, v] of r.seen) {
      if (banned.size && (banned.has(k) || k.split(/\s+/).some(w2 => banned.has(w2)))) continue;
      score.set(k, (score.get(k) || 0) + w);
      count.set(k, (count.get(k) || 0) + 1);
      if (!label.has(k) || /[A-Z]/.test(v[0])) label.set(k, v);
    }
  }
  const ranked = [...score.entries()]
    .filter(([k]) => (count.get(k) || 0) >= 2)
    .sort((a, b) => b[1] - a[1] || (count.get(b[0]) - count.get(a[0])) || (a[0] < b[0] ? -1 : 1));
  // «Rolex Daytona» and «Rolex»: one stays (whole words only: «Art» is not inside «Smart»). Each entry is checked
  // against every entry above it, as before; the scan stops as soon as there are enough.
  const out = [];
  for (let idx = 0; idx < ranked.length && out.length < max; idx++) {
    const k = ranked[idx][0];
    let clash = false; for (let j = 0; j < idx && !clash; j++) { const p = ranked[j][0]; clash = wordIn(p, k) || wordIn(k, p); }
    if (!clash) out.push({ topic: label.get(k), n: count.get(k) });
  }
  return out;
}

export const NEWS_MAX_AGE_MS = 30 * 3600_000;
/**
 * The cards to show from what the server (or the phone's cache) returned: news older than 30 hours drop out
 * even from the cache, copies of the same link (tracking parameters aside) once, no Wikipedia, nothing you
 * dismissed or already saved, at most 14.
 */
export function visibleCards(cards, { now = Date.now(), gone = [], saved = [] } = {}) {
  const hide = new Set([...gone, ...saved].map(canonicalUrl)); const seen = new Set();
  return (cards || []).filter(c => {
    if (!c?.url || c.kind === 'wiki' || /(^|\.)wikipedia\.org$/i.test((() => { try { return new URL(c.url).hostname; } catch { return ''; } })())) return false;
    if (c.kind === 'news' && (!c.at || now - c.at > NEWS_MAX_AGE_MS)) return false;
    const k = canonicalUrl(c.url); if (hide.has(k) || seen.has(k)) return false; seen.add(k); return true;
  }).slice(0, 14);
}
/** Server side: a local place first when there is one, then one news per subject in turn, places in between; no fillers. */
export function composeCards(places, lists, max = 14) {
  const cards = []; const seen = new Set();
  const push = c => { if (!c?.url) return; const k = canonicalUrl(c.url); if (seen.has(k)) return; seen.add(k); cards.push(c); };
  push(places[0]);
  for (let i = 0; i < 3; i++) { for (const l of lists) push(l[i]); push(places[i + 1]); }
  return cards.slice(0, max);
}
/** Only the newest request may write: an older answer that arrives later is dropped. */
export function latestOnly() { let n = 0; return () => { const mine = ++n; return () => mine === n; }; }

// ---- «Aggiornamenti» on a discovery ------------------------------------------------------------
// The subject to follow: the main proper name of the title of a saved link (public material only: a note or
// a photo of yours has no subject that leaves the phone). Multi-word names first («Rolex Daytona» over «Rolex»),
// then the first in the title. A name made only of a generic first word («New») is not a subject.
export function updateTopicOf(item, { exclude = [] } = {}) {
  if (!item?.url || !/^https?:\/\//i.test(String(item.url))) return '';
  const title = String(item.title || '').replace(/\s[—–|·-]\s.*$/, m => (m.length > 40 ? '' : m));
  const banned = new Set(exclude.map(n => key(String(n || '').trim())).filter(Boolean));
  const order = [...subjectsOf(title)].map(([k, v]) => ({ k, v, at: key(title).indexOf(k), n: v.split(/\s+/).length }))
    .filter(x => x.at >= 0 && !banned.has(x.k) && !x.k.split(/\s+/).some(w => banned.has(w)) && /^[\p{L}\p{N}][\p{L}\p{N} .'’&-]{1,40}$/u.test(x.v));
  order.sort((a, b) => b.n - a.n || a.at - b.at);
  return order[0]?.v || '';
}

/**
 * The updates to show: news about the subject (its name in the title), newest first, without the page you
 * saved itself or copies of one link, at most `max`. Cards: { title, url, source, at }.
 */
export function pickUpdates(cards, { topic, selfUrl = '', max = 3 } = {}) {
  const words = key(topic).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const self = selfUrl ? canonicalUrl(selfUrl) : ''; const seen = new Set(); const seenTitle = new Set();
  return (cards || [])
    .filter(c => c && /^https:\/\//.test(String(c.url || '')) && c.title && Number.isFinite(c.at))
    .filter(c => { const t = ` ${key(c.title).replace(/[^\p{L}\p{N}]+/gu, ' ')} `; return words.every(w => t.includes(` ${w} `)); })
    .sort((a, b) => b.at - a.at || (a.url < b.url ? -1 : 1))
    .filter(c => { const u = canonicalUrl(c.url); const tk = key(c.title).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); if (u === self || seen.has(u) || seenTitle.has(tk)) return false; seen.add(u); seenTitle.add(tk); return true; })
    .slice(0, max);
}

/** «adesso», «12 min fa», «3 ore fa», «ieri», «4 giorni fa», then the date. */
export function agoLabel(at, now = Date.now()) {
  const d = Math.max(0, now - at);
  if (d < 60e3) return 'adesso';
  if (d < 3600e3) return `${Math.floor(d / 60e3)} min fa`;
  if (d < 24 * 3600e3) { const h = Math.floor(d / 3600e3); return h === 1 ? '1 ora fa' : `${h} ore fa`; }
  const days = Math.floor(d / 864e5);
  if (days === 1) return 'ieri';
  if (days < 7) return `${days} giorni fa`;
  return new Date(at).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: new Date(at).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' });
}
