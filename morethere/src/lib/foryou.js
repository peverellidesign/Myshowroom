import { isPromo } from './text.js';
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

export const NEWS_MAX_AGE_MS = 30 * 3600_000; // kept for older callers; «Per te» now goes by the calendar day
/** The phone's calendar day («2026-12-26»): «Per te» starts again every day. */
export const localDay = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/**
 * The cards to show from what the server (or the phone's cache) returned: only news published today (the
 * phone's calendar day; yesterday's drop out at midnight, even from the cache), newest first, with places
 * to try kept in their slots; copies of the same link (tracking parameters aside) once, no Wikipedia,
 * nothing you dismissed or already saved, at most 14.
 */
export function visibleCards(cards, { now = Date.now(), gone = [], saved = [] } = {}) {
  const hide = new Set([...gone, ...saved].map(canonicalUrl)); const seen = new Set(); const today = localDay(now);
  const kept = (cards || []).filter(c => {
    if (!c?.url || c.kind === 'wiki' || /(^|\.)wikipedia\.org$/i.test((() => { try { return new URL(c.url).hostname; } catch { return ''; } })())) return false;
    if (c.kind === 'news' && (!c.at || c.at > now + 3600e3 || localDay(c.at) !== today)) return false;
    const k = canonicalUrl(c.url); if (hide.has(k) || seen.has(k)) return false; seen.add(k); return true;
  });
  const news = kept.filter(c => c.kind === 'news').sort((a, b) => b.at - a.at);
  return kept.map(c => (c.kind === 'news' ? news.shift() : c)).slice(0, 14);
}
/** Server side: a local place first when there is one, then the news of every subject, newest first (at most 3 per subject), a place every few; no fillers. */
export function composeCards(places, lists, max = 14) {
  const cards = []; const seen = new Set();
  const push = c => { if (!c?.url) return; const k = canonicalUrl(c.url); if (seen.has(k)) return; seen.add(k); cards.push(c); };
  const news = lists.flatMap(l => (l || []).slice(0, 3)).sort((a, b) => (b.at || 0) - (a.at || 0));
  push(places[0]);
  news.forEach((c, i) => { push(c); if (i % 3 === 2) push(places[(i + 1) / 3]); });
  for (const p of places.slice(1)) push(p);
  return cards.slice(0, max);
}

/**
 * «News on your discoveries»: the stories of the newspaper articles you saved in the last 14 days (newest
 * first, see storyOf), as extra subjects for «Per te». Only the story's public name leaves the phone.
 */
export function storyTopics(items, { now = Date.now(), max = 4, exclude = [], days = 30 } = {}) {
  const out = []; const seen = new Set(exclude.map(t => key(String(t || '')).trim()).filter(Boolean));
  const recent = (items || []).filter(i => i?.url && Number.isFinite(i.created) && now - i.created <= days * 864e5).sort((a, b) => b.created - a.created);
  for (const i of recent) {
    const t = storyOf(i).topic; const k = key(String(t || '')).trim();
    if (!t || seen.has(k) || [...seen].some(o => wordIn(o, k) || wordIn(k, o))) continue;
    seen.add(k); out.push({ topic: t, story: true, from: i.title || '' });
    if (out.length >= max) break;
  }
  return out;
}
/** Only the newest request may write: an older answer that arrives later is dropped. */
export function latestOnly() { let n = 0; return () => { const mine = ++n; return () => mine === n; }; }

// ---- «Aggiornamenti» on a discovery ------------------------------------------------------------
// An update is news about the same story, not about anything that shares a word with it. A story is
// its protagonist (the main proper name) and what it is about: the words of the title and of the public
// summary («In breve», read from the page; never your notes), plus the family of the subject (a trial, a
// company's accounts, a match…), whose usual words count too: «la Cassazione conferma» continues
// «condannati in appello».
const FAMILIES = {
  giustizia: 'processo processi sentenza sentenze condanna condanne condannato condannata condannati condannate assolto assolta assolti assoluzione appello cassazione udienza udienze tribunale giudice giudici procura procuratore pm accusa accusato accusata accusati imputato imputati difesa avvocato avvocati pena pene carcere ricorso indagine indagini indagato indagati inchiesta inchieste arresto arrestato arrestati violenza stupro reato reati verdetto giuria testimone testimoni prescrizione patteggiamento'.split(' '),
  conti: 'utili utile ricavi fatturato perdite perdita trimestre trimestrale bilancio conti borsa azioni titolo quotazione ipo dividendo dividendi guidance acquisizione acquisisce fusione investimento investimenti valutazione round miliardi milioni'.split(' '),
  sport: 'partita partite gol vittoria vince vinto sconfitta pareggio classifica campionato coppa finale semifinale allenatore mercato trasferimento squadra gara gare torneo derby champions scudetto medaglia record'.split(' '),
  evento: 'mostra mostre concerto concerti tour festival biglietti date data apertura inaugurazione rassegna esposizione spettacolo prima'.split(' '),
  politica: 'governo ministro ministra elezioni voto voti legge decreto parlamento senato camera partito sondaggio sondaggi premier presidente maggioranza opposizione riforma'.split(' '),
  prodotto: 'lancio lancia nuovo nuova modello modelli prezzo prezzi uscita versione presentato presenta svelato edizione limitata collezione asta aggiornamento'.split(' '),
  salute: 'malattia ricovero ricoverato ospedale morto morta morte lutto salute diagnosi cura terapia'.split(' '),
};
const FAMILY_OF = new Map(Object.entries(FAMILIES).flatMap(([f, ws]) => ws.map(w => [w, f])));
// Headline words that open a title but are not part of a name («Processo Grillo jr», «Caso Regeni»).
const HEADLINE_HEAD = new Set('anno anni giorno giorni settimana mese mesi oggi ieri domani puntata episodio capitolo parte numero processo caso sentenza inchiesta indagine omicidio morte intervista video foto mostra concerto nuovo nuova ecco ultime ultima esclusiva breaking guerra crisi elezioni addio festa lutto'.split(' '));
// «Fanpage.it on Instagram: "…"», «Il Post su TikTok: …»: the account is the messenger, the quote is the content.
const SOCIAL_PREFIX = /^\s*[^:"“«]{1,60}?\s+(?:on|su|da)\s+(?:instagram|tiktok|facebook|youtube|x|twitter|threads|linkedin)\s*:?\s*/i;
const contentOf = title => {
  let t = String(title || '');
  const social = SOCIAL_PREFIX.test(t); t = t.replace(SOCIAL_PREFIX, '');
  const q = t.match(/^["“«](.+?)["”»]?\s*$/); if (q) t = q[1];
  if (social && !/[\p{L}]{3}/u.test(t)) return '';
  return t.replace(/\s[—–|·-]\s.*$/, m => (m.length > 40 ? '' : m)).trim();
};
// Singular and plural, masculine and feminine meet: bottega/botteghe → botteg, storica/storiche → storic.
const QUERY_SKIP = new Set('anche nuove nuovi nuova nuovo suoi sue suo loro tutti tutte tutto ecco cosa come dove quando perché perche oggi ieri anni anno dopo prima ancora sempre molto più piu nostro nostra vostro'.split(' '));
const stemOf = w => (w.length > 4 ? w.replace(/(?:zioni|zione|mente|i|e|o|a)$/, '').replace(/([cg])h$/, '$1') : w);
// The same thing said otherwise: «botteghe storiche» are also «negozi», «attività», «imprese storiche».
const SAME_AS = [['bottega', 'negozio', 'attività', 'impresa', 'esercizio', 'locale'], ['ristorante', 'trattoria', 'osteria', 'locale'], ['mostra', 'esposizione', 'rassegna'], ['concerto', 'tour', 'live']]
  .map(g => g.map(w => stemOf(key(w))));
const sameAs = stem => new Set(SAME_AS.filter(g => g.includes(stem)).flat());
const otherBearer = (headline, topic, own) => {
  const toks = String(headline || '').split(/[^\p{L}\p{N}'’]+/u).filter(Boolean);
  const nm = topic.split(/\s+/).map(key); const n = nm.length;
  for (let i = 0; i + n <= toks.length; i++) {
    if (!nm.every((w, k) => key(toks[i + k]) === w)) continue;
    const near = [toks[i + n], n === 1 ? toks[i - 1] : null].filter(Boolean);
    if (near.some(t => /^\p{Lu}\p{Ll}/u.test(t) && !own.has(key(t)) && !STOP.has(key(t)) && !COMMON.has(key(t)) && !HEADLINE_HEAD.has(key(t)) && !FAMILY_OF.has(key(t)))) return true;
  }
  return false;
};
const wordsOf = t => key(t).replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(Boolean);

// «Aggiornamenti» are for newspaper articles only: not posts, videos, podcasts, music, shops, places or encyclopedias.
const NOT_NEWS = /(^|\.)(instagram|facebook|fb|tiktok|youtube|youtu|x|twitter|threads|pinterest|linkedin|reddit|tumblr|snapchat|vimeo|twitch|spotify|soundcloud|deezer|music\.apple|podcasts\.apple|podcasts\.google|audible|amazon|ebay|etsy|zalando|aliexpress|shein|ikea|booking|airbnb|tripadvisor|expedia|thefork|maps\.google|goo\.gl|wikipedia|wikimedia|github|gitlab|medium|substack|google|apple|netflix|primevideo|disneyplus|raiplay|mediasetinfinity|imdb|goodreads|behance|dribbble|etsy|vinted|subito|idealista|immobiliare|giallozafferano)\.[a-z.]+$/i;
const NEWS_HOST = /(news|today|corriere|repubblica|lastampa|stampa|giornale|gazzetta|sole24ore|ilsole24ore|ansa|tgcom|fanpage|ilpost|rainews|skytg24|open\.online|ilfattoquotidiano|huffingtonpost|agi\.it|adnkronos|ilmessaggero|ilmattino|quotidiano|lanazione|ilrestodelcarlino|ilgiorno|leggo|avvenire|internazionale|espresso|panorama|wired|dagospia|money\.it|milanofinanza|tuttosport|corrieredellosport|bbc|nytimes|theguardian|reuters|cnn|washingtonpost|ft\.com|bloomberg|economist|lemonde|elpais|spiegel|apnews|politico|axios|theverge|techcrunch)/i;
const MEDIA_PATH = /\/(reel|reels|p|video|videos|watch|shorts|podcast|podcasts|episode|episodes|episodio|puntata|track|album|playlist|product|prodotto|dp|shop|store|maps|place|hotel|ristorante|recipe|ricetta|ricette)(\/|$)/i;
export function isNewsArticle(item) {
  let u; try { u = new URL(String(item?.url || '')); } catch { return false; }
  if (!/^https?:$/.test(u.protocol)) return false;
  const host = u.hostname.replace(/^(www|m|amp|mobile)\./, '');
  if (NOT_NEWS.test(host) || MEDIA_PATH.test(u.pathname)) return false;
  if (/podcast|episodio|puntata/i.test(`${item?.category || ''} ${item?.collection || ''}`)) return false;
  const segs = u.pathname.split('/').filter(Boolean);
  const slug = segs.some(sg => sg.split(/[-_]+/).filter(w => /[a-z]{2}/i.test(w)).length >= 4);
  const dated = /\/20\d\d[\/_-]?\d{1,2}|\/\d{1,2}_[a-z]+_\d{2}\//i.test(u.pathname);
  return (NEWS_HOST.test(host) && (slug || dated || segs.length >= 2)) || ((slug || dated) && /\.s?html?$|\/$|[a-z0-9]$/i.test(u.pathname) && segs.length >= 2);
}

/** The story of a saved link: { topic, terms (stems of what it is about), families, query (up to 4 public words) }. */
export function storyOf(item, { exclude = [] } = {}) {
  const none = { topic: '', terms: [], families: [], core: '', query: [], own: [] };
  if (!item?.url || !/^https?:\/\//i.test(String(item.url)) || !isNewsArticle(item)) return none;
  const title = contentOf(item.title);
  if (!title) return none;
  const banned = new Set(exclude.map(n => key(String(n || '').trim())).filter(Boolean));
  const tk = key(title);
  const names = [...subjectsOf(title)].map(([k, v]) => {
    let ws = v.split(/\s+/);
    while (ws.length > 1 && HEADLINE_HEAD.has(key(ws[0]))) ws = ws.slice(1);
    const name = ws.join(' ');
    return { k: key(name), v: name, at: tk.indexOf(key(name)), n: ws.length };
  }).filter(x => x.at >= 0 && x.v.length >= 3 && !HEADLINE_HEAD.has(x.k) && !STOP.has(x.k) && !COMMON.has(x.k) && !banned.has(x.k) && !x.k.split(/\s+/).some(w => banned.has(w)) && /^[\p{L}\p{N}][\p{L}\p{N} .'’&-]{1,40}$/u.test(x.v));
  // A capitalised word opening the title is often just grammar («Botteghe storiche di Como»): when the title
  // has another name, that one is the protagonist.
  // A name set off by punctuation («Jax, il pitbull…») or not shaped like an Italian word («Nvidia» is, «Jax»
  // is not) stays a name.
  const opener = x => x.at === 0 && x.n === 1 && !new RegExp(`^\\W*${x.v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[,:;—–-]`).test(title) && /[aeiouàèéìòù]$/i.test(x.v);
  const ranked = names.length > 1 && names.some(x => !opener(x)) ? names.filter(x => !opener(x)) : names;
  ranked.sort((a, b) => b.n - a.n || a.at - b.at);
  const topic = ranked[0]?.v || '';
  if (!topic) return none;
  const nameWords = new Set(wordsOf(topic));
  const bullets = item.summary_public === false ? '' : String(item.note || '').split('\n').filter(l => l.startsWith('• ') && !isPromo(l)).slice(0, 4).join(' ');
  const raw = [...wordsOf(title), ...wordsOf(bullets)].filter(w => w.length >= 5 && !STOP.has(w) && !QUERY_SKIP.has(w) && !nameWords.has(w) && !/^\d+$/.test(w) && !banned.has(w));
  const terms = [...new Set(raw.map(stemOf))].slice(0, 10);
  const families = [...new Set([...wordsOf(title), ...wordsOf(bullets)].map(w => FAMILY_OF.get(w)).filter(Boolean))];
  // The theme the title opens with («Le botteghe storiche di Como» → botteghe): when the title does not open
  // with the protagonist, an update must speak of it too, not of anything else in Como.
  const lead = wordsOf(title).filter(w => !STOP.has(w));
  const core = lead.length && !nameWords.has(lead[0]) && lead[0].length >= 4 && !/^\d+$/.test(lead[0]) ? lead[0] : '';
  // What the search adds to the name: the story's own words from the title first, then the family's core words.
  const titleWords = [...new Set(wordsOf(title).filter(w => w.length >= 4 && !STOP.has(w) && !nameWords.has(w) && !QUERY_SKIP.has(w) && !/^\d+$/.test(w)))];
  const query = [...new Set([...(core ? [core] : []), ...titleWords.filter(w => FAMILY_OF.has(w)), ...titleWords, ...families.flatMap(f => FAMILIES[f].slice(0, 3))])].slice(0, 4);
  // Every word of the saved title: «Jax Taylor» in a headline is someone else when «Taylor» is not in yours.
  const own = [...new Set(wordsOf(String(item.title || '')))];
  return { topic, terms, families, core: core ? stemOf(core) : '', query, own };
}
/** Compatible: the protagonist only. */
export const updateTopicOf = (item, opts) => storyOf(item, opts).topic;

/**
 * The updates to show: news that name the protagonist and touch the same story (a word of it, or of its
 * family), newest first, without the page you saved or copies, at most `max`. With no story words known,
 * the name alone decides. Cards: { title, url, source, at }.
 */
export function pickUpdates(cards, { topic, terms = [], families = [], core = '', own = [], selfUrl = '', max = 3 } = {}) {
  const names = wordsOf(topic);
  if (!names.length) return [];
  const stems = new Set(terms); const fam = new Set(families);
  const self = selfUrl ? canonicalUrl(selfUrl) : ''; const seen = new Set(); const seenTitle = new Set();
  const alike = core ? sameAs(core) : new Set();
  const related = c => {
    const ws = wordsOf(c.title); const st = ws.map(stemOf);
    const storyHits = new Set(st.filter(w => w.length >= 4 && stems.has(w))).size;
    const famHits = new Set(ws.filter(w => fam.has(FAMILY_OF.get(w)) && !stems.has(stemOf(w)))).size;
    // The full name; or, for a person, the surname with two words of the story («Grillo jr … appello … condannati»).
    const named = names.every(n => ws.includes(n)) || (names.length > 1 && ws.includes(names[names.length - 1]) && storyHits >= 1 && storyHits + famHits >= 2);
    if (!named) return false;
    // The same name but someone else: «Jax» saved, «Jax Taylor» in the headline (a capitalised word right after
    // or before the name that your title does not have).
    if (own.length && otherBearer(c.title, topic, new Set(own))) return false;
    // A single name is weak («Jax», «Como»): it needs a word of the story itself, not only of its family.
    if (names.length === 1 && !core && stems.size && !storyHits) return false;
    if (core) {
      if (st.includes(core)) return true;
      // Said otherwise («attività storiche» for «botteghe storiche»): only with another word of the story.
      return st.some(w => alike.has(w)) && new Set(st.filter(w => w !== core && stems.has(w))).size >= 1;
    }
    if (!stems.size && !fam.size) return true;
    return storyHits > 0 || ws.some(w => fam.has(FAMILY_OF.get(w)));
  };
  return (cards || [])
    .filter(c => c && /^https:\/\//.test(String(c.url || '')) && c.title && Number.isFinite(c.at))
    .filter(related)
    .sort((a, b) => b.at - a.at || (a.url < b.url ? -1 : 1))
    .filter(c => { const u = canonicalUrl(c.url); const tk = wordsOf(c.title).join(' '); if (u === self || seen.has(u) || seenTitle.has(tk)) return false; seen.add(u); seenTitle.add(tk); return true; })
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
