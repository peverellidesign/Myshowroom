import { THEMES, themesTouched } from './interests.js';
import { farApart, regionsIn } from './italia.js';
import { placeOf } from './crossings.js';
import { isPromo, isBlockText, titleFromUrl } from './text.js';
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
// Institutions and common nouns that newspapers write with a capital: «Regione» is any region, never a subject.
const NOT_A_NAME = new Set(('natale capodanno pasqua pasquetta ferragosto epifania befana halloween carnevale vigilia avvento immacolata quaresima ramadan regione regioni comune comuni provincia province stato stati governo parlamento senato camera ministero ministro ministri consiglio giunta assessorato assessore prefettura prefetto questura questore procura procuratore tribunale corte cassazione polizia carabinieri guardia finanza vigili fuoco pronto soccorso ospedale policlinico asl ' +
  'sindaco presidente premier papa vescovo diocesi chiesa duomo cattedrale santuario biblioteca teatro museo musei castello palazzo piazza stazione aeroporto porto autostrada statale canale valico università ateneo scuola istituto liceo fondazione associazione comitato agenzia ente ordine sindacato partito congresso assemblea commissione unione europa ' +
  'città paese paesi capitale centro quartiere borgo villaggio territorio nord sud est ovest oriente occidente terra mondo costa costiera riviera lago monte montagna mare isola parco terme bilancio manovra piano fondo bando premio prezzi mercato mercati borsa autore redazione notizie news esteri stampa festa fiera festival congresso presepe concerto ' +
  'befana epifania pasqua ferragosto carnevale famiglia giovani donna donne uomo comunità popolo cultura sicurezza salute tecnica futuro nazionale internazionale italiana italiano italiani italia attività storica storiche storico').split(' ').map(w => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '')));
const OFFICE = new Set('regione comune provincia consiglio giunta procura questura prefettura tribunale polizia carabinieri asl ospedale sindaco'.split(' '));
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
  // «Regione», and «Regione Lombardia» or «Comune di Como»: an office deals with everything, it is not a subject.
  for (const k of [...out.keys()]) { const ws = k.split(/\s+/).filter(w => !STOP.has(w)); const office = ws.some(w => OFFICE.has(w)); if (ws.every(w => NOT_A_NAME.has(w) || (office && regionsIn(w).size))) out.delete(k); }
  for (const m of t.matchAll(TAG_RE)) { const k = key(m[1]); if (NOT_A_NAME.has(k)) continue; if (!STOP.has(k) && !/^\d+$/.test(k)) out.set(k, m[1]); }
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
  const news = kept.filter(c => c.kind === 'news').sort(byRank);
  return kept.map(c => (c.kind === 'news' ? news.shift() : c)).slice(0, 24);
}
// Follow-ups of what you saved (rank 0), then the names you save (1), then your themes (2); the newest first in each.
const byRank = (a, b) => (a.rank ?? 1) - (b.rank ?? 1) || (b.at || 0) - (a.at || 0);
/** Server side: a local place first when there is one, then the news of every subject, newest first (at most 3 per subject, 6 per theme), a place every few; no fillers. */
export function composeCards(places, lists, max = 24) {
  const cards = []; const seen = new Set();
  const push = c => { if (!c?.url) return; const k = canonicalUrl(c.url); if (seen.has(k)) return; seen.add(k); cards.push(c); };
  const news = lists.flatMap(l => (l || []).slice(0, l?.[0]?.rank === 2 ? 6 : 3)).sort(byRank);
  push(places[0]);
  news.forEach((c, i) => { push(c); if (i % 3 === 2) push(places[(i + 1) / 3]); });
  for (const p of places.slice(1)) push(p);
  return cards.slice(0, max);
}

/**
 * «News on your discoveries»: the stories of the newspaper articles you saved in the last month (newest
 * first), as extra subjects for «Per te». Only the public words of the headline leave the phone.
 */
export function storyTopics(items, { now = Date.now(), max = 4, exclude: friends = [], days = 30 } = {}) {
  const out = []; const seen = new Set(friends.map(t => key(String(t || '')).trim()).filter(Boolean));
  const recent = (items || []).filter(i => i?.url && Number.isFinite(i.created) && now - i.created <= days * 864e5).sort((a, b) => b.created - a.created);
  for (const i of recent) {
    const words = storyWords(i, { exclude: friends }); if (!words) continue;
    const t = updateTopicOf(i, { exclude: friends }); const k = key(String(t || '')).trim();
    if (!t || seen.has(k) || [...seen].some(o => wordIn(o, k) || wordIn(k, o))) continue;
    seen.add(k); out.push({ topic: t, story: true, words: words.title, from: i.title || '' });
    if (out.length >= max) break;
  }
  return out;
}
/**
 * Everything «Per te» looks up today, most telling first (at most `max`):
 *   1. the stories of the articles saved lately (`story`: only what follows that very piece of news);
 *   2. the names that come back in several saves;
 *   3. the names of single saves (`once`): one save alone proves little, so the server shows a piece of news
 *      only when it also shares another word with that save («Lisbona» + «ristoranti», not any news on Lisbona);
 *   4. your themes (`theme`: Design, Cibo…), touched by at least two saves, with the words those saves use most:
 *      the server turns to them only when the first three leave the carousel short.
 */
export function carouselTopics(items, { now = Date.now(), exclude = [], max = 12, days = 120 } = {}) {
  const stories = storyTopics(items, { now, exclude, max: 6, days: 60 });
  const main = topicsOf(items, { now, max: 6, exclude: [...exclude, ...stories.map(t => t.topic)] }).map(t => ({ ...t, words: wordsAround(items, t.topic, { exclude }) }));
  const out = [...stories, ...main]; const seen = out.map(t => key(t.topic));
  const banned = new Set(exclude.flatMap(n => { const k = key(String(n || '').trim()); return k ? [k, ...k.split(/\s+/).filter(w => w.length >= 3)] : []; }));
  const recent = (items || []).filter(i => i?.url && !(Number.isFinite(i.created) && now - i.created > days * 864e5)).sort((a, b) => (b.created || 0) - (a.created || 0));
  for (const i of recent) {
    if (out.length >= max) break;
    const title = contentOf(i.title); const tk = key(title);
    if (stories.some(t => tk.includes(key(t.topic)))) continue; // already followed as a story
    // The names of its title, the longest first; a capital that only opens the sentence is not a name.
    const names = [...subjectsOf(title)].filter(([k]) => k.length >= 4 && tk.indexOf(k) >= 0 && !(tk.indexOf(k) === 0 && !k.includes(' ')) && !STOP.has(k) && !COMMON.has(k) && !HEADLINE_HEAD.has(k)
      && !k.split(/\s+/).some(w => banned.has(w)) && !seen.some(o => wordIn(o, k) || wordIn(k, o))).sort((a, b) => b[0].split(' ').length - a[0].split(' ').length || b[0].length - a[0].length);
    if (!names.length) continue;
    const [k, topic] = names[0]; const own = new Set([...k.split(/\s+/), ...banned]);
    const words = [...new Set(plain(title, 30).map(key))].filter(w => w.length >= 4 && !STOP.has(w) && !own.has(w)).slice(0, 10);
    if (words.length) { seen.push(k); out.push({ topic, n: 1, once: true, words }); }
  }
  return [...out.slice(0, max), ...themeTopics(items, { exclude })];
}
/** The themes of at least two of your saves, the most frequent first, each with the words its titles use most
 *  (a word that comes back in more than one save is there twice: it counts more). */
export function themeTopics(items, { exclude = [], max = 5, min = 2 } = {}) {
  const banned = new Set(exclude.flatMap(n => key(String(n || '')).split(/\s+/))); const by = new Map(); const seen = new Set();
  for (const i of items || []) {
    if (!i?.url) continue; const title = contentOf(i.title); const id = key(title); if (!id || seen.has(id)) continue; seen.add(id);
    const words = [...new Set(plain(title, 30).map(key))].filter(w => w.length >= 4 && !STOP.has(w) && !banned.has(w));
    for (const t of themesTouched(title)) { const x = by.get(t) || { n: 0, words: new Map() }; x.n++; words.forEach(w => x.words.set(w, (x.words.get(w) || 0) + 1)); by.set(t, x); }
  }
  // With few saves, a theme touched once is better than an empty carousel: up to three themes.
  const all = [...by].sort((a, b) => b[1].n - a[1].n); const sure = all.filter(([, x]) => x.n >= min);
  return (sure.length < 3 ? all.slice(0, 3) : sure.slice(0, max))
    .map(([id, x]) => ({ topic: THEMES.find(t => t.id === id).label, n: x.n, theme: true, words: [...x.words].sort((a, b) => b[1] - a[1]).flatMap(([w, n]) => (n > 1 ? [w, w] : [w])).slice(0, 24) }));
}
/**
 * What «Salva» and «Non mi interessa» teach the carousel. It stays on the phone: a subject you turn down twice more
 * than you save is simply not asked for a month, and the themes you save from come first.
 */
const TASTE_DAYS = 30;
export function learn(taste, topic, liked, now = Date.now()) {
  const k = key(topic); if (!k) return taste || {};
  const old = freshTaste(taste, now); const n = Math.max(-3, Math.min(5, (old[k]?.n || 0) + (liked ? 1 : -1)));
  // Saving after having turned it down: back to a clean slate at once.
  return { ...old, [k]: { n: liked ? Math.max(1, n) : n, at: now } };
}
const freshTaste = (taste, now) => Object.fromEntries(Object.entries(taste || {}).filter(([, v]) => v && Number.isFinite(v.n) && now - v.at < TASTE_DAYS * 864e5));
export const muted = (taste, topic, now = Date.now()) => (freshTaste(taste, now)[key(topic)]?.n || 0) <= -2;
export function withTaste(topics, taste, now = Date.now()) {
  const t = freshTaste(taste, now); const n = x => t[key(x.topic)]?.n || 0;
  const left = (topics || []).filter(x => n(x) > -2);
  return [...left.filter(x => !x.theme), ...left.filter(x => x.theme).sort((a, b) => n(b) - n(a))];
}
// Words too common to tie a piece of news to a discovery («lago», «italiana», «inverno»).
const VAGUE = new Set('italia italiana italiano italiane italiani mondo prima primo nuove nuovi anche ancora tutto tutti tutte grande grandi storia storie citta paese centro giorni giorno festa feste natale capodanno estate inverno migliori migliore bella bello belli belle dentro contro senza sopra sotto gennaio weekend settimana'.split(' '));
const wordsKey = t => new Set(plain(contentOf(t), 30).map(key).filter(w => w.length >= 5 && !STOP.has(w) && !COMMON.has(w) && !GENERIC_HEAD.has(w) && !VAGUE.has(w) && !NOT_A_NAME.has(w)).map(stemOf));
const about = (i, topic, theme) => (theme ? themesTouched(contentOf(i.title)).includes(theme.id) : wordIn(key(i.title).replace(/[^\p{L}\p{N}]+/gu, ' '), key(topic.topic).replace(/[^\p{L}\p{N}]+/gu, ' ')));
/**
 * Why a piece of news is on your carousel: the discoveries of yours it comes from (`saved`, the closest first, up to
 * three), `close` when it shares words with the first one, and the friend whose shared discoveries touch it too
 * (`friend`, an id). Worked out on the phone; null when nothing of yours is behind it.
 * A theme alone is no reason («Harry Potter» for who saves museums): a theme's news needs two telling words in common
 * with one discovery and, when that discovery names a place, the same place. Better a short carousel than a random one.
 */
export function reasonFor(card, topics, items, friends = []) {
  const topic = (topics || []).find(t => t.topic === card?.topic); if (!topic) return null;
  const theme = topic.theme ? THEMES.find(t => t.label === topic.topic) : null; const words = wordsKey(card.title);
  const own = key(topic.topic).split(/\s+/).map(stemOf);
  // A theme's news from another part of Italy is never tied to a discovery of yours, even one that names no place.
  const home = theme ? (items || []).filter(i => i?.title && i.url && about(i, topic, theme)).map(i => i.title).join(' · ') : '';
  const far = !!theme && farApart(home, card.title);
  const here = i => { const p = placeOf(i); return !p || wordIn(key(card.title).replace(/[^\p{L}\p{N}]+/gu, ' '), key(p)) || [...regionsIn(i.title)].some(r => regionsIn(card.title).has(r)); };
  const tied = i => shared(i) >= 2 && here(i);
  const shared = i => (far || (theme && farApart(i.title, card.title)) ? [] : [...wordsKey(i.title)]).filter(w => words.has(w) && !own.includes(w)).length;
  const list = (items || []).filter(i => i?.title && (topic.story ? i.title === topic.from : i.url && about(i, topic, theme) && (!theme || tied(i))))
    .map(i => ({ i, s: shared(i) })).sort((a, b) => b.s - a.s || (b.i.created || 0) - (a.i.created || 0));
  // A friend: one of their shared discoveries is on the same name, or close to this very headline. When nothing of
  // yours is behind it, only the second counts: «Sintra, vicino a Lisbona» is no reason for any news from Lisbon.
  const mate = (friends || []).find(i => i?.by && i.title && (theme ? about(i, topic, theme) && tied(i) : about(i, topic, null) && (list.length || shared(i))));
  if (!list.length && !mate) return null;
  return { far, story: !!topic.story, saved: list.slice(0, 3).map(x => x.i), n: list.length, close: !!list[0] && (topic.story || list[0].s > 0 || !theme), friend: mate?.by || null };
}
/** Only the newest request may write: an older answer that arrives later is dropped. */
export function latestOnly() { let n = 0; return () => { const mine = ++n; return () => mine === n; }; }

// ---- «Aggiornamenti» on a discovery ------------------------------------------------------------
// An update is news about the same story, not about anything that shares a word with it. The phone sends the
// words of the article's headline and of its public summary («In breve»), never your notes; our server finds the
// same story among two weeks of Italian news and checks that each link opens (news.mjs).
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
export const stemOf = w => (w.length > 4 ? w.replace(/(?:zioni|zione|mente|i|e|o|a)$/, '').replace(/([cg])h$/, '$1') : w);
/** The same name but someone else: «Jax» saved, «Jax Taylor» in the headline (a capital next to it that is not yours). */
export const otherBearer = (headline, topic, own) => {
  const toks = String(headline || '').split(/[^\p{L}\p{N}'’]+/u).filter(Boolean);
  const nm = topic.split(/\s+/).map(key); const n = nm.length;
  for (let i = 0; i + n <= toks.length; i++) {
    if (!nm.every((w, k) => key(toks[i + k]) === w)) continue;
    const near = [toks[i + n], n === 1 ? toks[i - 1] : null].filter(Boolean);
    if (near.some(t => /^\p{Lu}\p{Ll}/u.test(t) && !own.has(key(t)) && !STOP.has(key(t)) && !COMMON.has(key(t)) && !HEADLINE_HEAD.has(key(t)))) return true;
  }
  return false;
};

// «Aggiornamenti» are for newspaper articles only: not posts, videos, podcasts, music, shops, places or encyclopedias.
const NOT_NEWS = /(^|\.)(instagram|facebook|fb|tiktok|youtube|youtu|x|twitter|threads|pinterest|linkedin|reddit|tumblr|snapchat|vimeo|twitch|spotify|soundcloud|deezer|music\.apple|podcasts\.apple|podcasts\.google|audible|amazon|ebay|etsy|zalando|aliexpress|shein|ikea|booking|airbnb|tripadvisor|expedia|thefork|maps\.google|goo\.gl|wikipedia|wikimedia|github|gitlab|medium|substack|google|apple|netflix|primevideo|disneyplus|raiplay|mediasetinfinity|imdb|goodreads|behance|dribbble|etsy|vinted|subito|idealista|immobiliare|giallozafferano)\.[a-z.]+$/i;
const NEWS_HOST = /(news|today|quicomo|laprovincia|ecodibergamo|bresciaoggi|prealpina|livesicilia|unionesarda|ottopagine|teleborsa|askanews|italpress|lapresse|ilfoglio|linkiesta|valigiablu|formiche|iltempo\.it|secolo|dire\.it|vanityfair|rsi\.ch|tio\.ch|cdt\.ch|euronews|corriere|repubblica|lastampa|stampa|giornale|gazzetta|sole24ore|ilsole24ore|ansa|tgcom|fanpage|ilpost|rainews|skytg24|open\.online|ilfattoquotidiano|huffingtonpost|agi\.it|adnkronos|ilmessaggero|ilmattino|quotidiano|lanazione|ilrestodelcarlino|ilgiorno|leggo|avvenire|internazionale|espresso|panorama|wired|dagospia|money\.it|milanofinanza|tuttosport|corrieredellosport|bbc|nytimes|theguardian|reuters|cnn|washingtonpost|ft\.com|bloomberg|economist|lemonde|elpais|spiegel|apnews|politico|axios|theverge|techcrunch)/i;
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

/** The protagonist of a saved newspaper article: the main proper name of its title, or «». */
export function updateTopicOf(item, { exclude = [] } = {}) {
  if (!item?.url || !/^https?:\/\//i.test(String(item.url)) || !isNewsArticle(item)) return '';
  const title = contentOf(item.title);
  if (!title) return '';
  const banned = new Set(exclude.map(n => key(String(n || '').trim())).filter(Boolean));
  const tk = key(title);
  const names = [...subjectsOf(title)].map(([, v]) => {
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
  return ranked[0]?.v || '';
}

// The words of a text, one by one, with the capital only where it is a name («Ritrovato» after a colon is grammar).
const plain = (text, max) => {
  const out = []; let start = false; const ms = [...String(text || '').matchAll(/[\p{L}\p{N}]+|[^\p{L}\p{N}\s]+/gu)].map(m => m[0]);
  ms.forEach((w, i) => {
    if (!/[\p{L}\p{N}]/u.test(w)) { if (/[.:!?"“«|–—-]/.test(w)) start = true; return; }
    const next = ms[i + 1] || ''; const grammar = start && out.length && /^\p{Lu}\p{Ll}/u.test(w) && !/^\p{Lu}/u.test(next); start = false;
    if (w.length >= 3 && w.length <= 24) out.push(grammar ? w.toLowerCase() : w);
  });
  return out.slice(0, max);
};
const shared = (a, b) => { const B = new Set(b.map(w => stemOf(key(w)))); return a.length ? a.filter(w => B.has(stemOf(key(w)))).length / a.length : 0; };
/**
 * What identifies the story of a saved newspaper article, all public: { title: [words], lead: [words], since: 'YYYY-MM-DD' },
 * or null. Your notes never count. A title you rewrote for yourself is not the headline: then the words of the link
 * are used. The full name of someone you know is left out. `since`: the day the article came out (an update comes after).
 */
export function storyWords(item, { exclude = [] } = {}) {
  if (!item?.url || !isNewsArticle(item)) return null;
  const slug = plain(titleFromUrl(item.url), 24); const head = isBlockText(item.title) ? '' : contentOf(item.title);
  let title = plain(head, 24);
  if (slug.length >= 4 && shared(title, slug) < 0.3 && shared(slug, title) < 0.3) title = slug;
  const bullets = item.summary_public === false ? '' : String(item.note || '').split('\n').filter(l => l.startsWith('• ') && !isPromo(l) && !isBlockText(l)).slice(0, 3).map(l => l.slice(2)).join('. ');
  let lead = plain(bullets, 24);
  const all = ` ${key([...title, '.', ...lead].join(' '))} `;
  for (const n of exclude) { const ws = key(String(n || '').trim()).split(/\s+/).filter(Boolean); if (ws.length && all.includes(` ${ws.join(' ')} `)) { const out = w => !ws.includes(key(w)); title = title.filter(out); lead = lead.filter(out); } }
  if (title.length < 3) return null;
  const m = String(item.url).match(/\/(20\d\d)[/_-]?(0[1-9]|1[0-2])[/_-]?(0[1-9]|[12]\d|3[01])(?!\d)/); const c = String(item.url).match(/\/(\d\d)_([a-z]+)_(\d\d)\//);
  const mon = c ? 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split(' ').indexOf(c[2]) : -1;
  const since = m ? `${m[1]}-${m[2]}-${m[3]}` : mon >= 0 ? `20${c[1]}-${String(mon + 1).padStart(2, '0')}-${c[3]}` : Number.isFinite(item.created) ? localDay(item.created - 2 * 864e5) : '';
  return { title, lead, since };
}
/** What your saved articles say about a subject, most frequent first: it tells «Como» the city from Como the team. */
export function wordsAround(items, topic, { exclude = [], max = 10 } = {}) {
  const t = key(topic); const n = new Map(); const skip = new Set([...t.split(/\s+/), ...exclude.flatMap(x => key(String(x || '')).split(/\s+/))]);
  for (const i of items || []) if (i?.url && wordIn(key(i.title).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), t)) for (const w of new Set(plain(i.title, 30).map(key))) if (w.length >= 4 && !STOP.has(w) && !skip.has(w)) n.set(w, (n.get(w) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, max).map(([w]) => w);
}
/** The updates to show: https only, dated, without the page you saved or copies, newest first. */
export function tidyUpdates(cards, { selfUrl = '', max = 3 } = {}) {
  const seen = new Set([selfUrl ? canonicalUrl(selfUrl) : '']);
  return (cards || []).filter(c => c && /^https:\/\//.test(String(c.url || '')) && c.title && Number.isFinite(c.at))
    .sort((a, b) => b.at - a.at)
    .filter(c => { const u = canonicalUrl(c.url), t = key(c.title); if (seen.has(u) || seen.has(t)) return false; seen.add(u); seen.add(t); return true; }).slice(0, max);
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

/**
 * What the people you know saved where they are, or are going (and, where you are going, what any of them saved):
 * the discoveries they share with you, two or three a person. `trips`: [{ id, person, place, mode, mine }];
 * `shared`: { friendId: { items, share } }; `inPlace(items, city)` is the map's own rule. Nothing leaves the phone.
 */
export function friendCards(trips, shared, { inPlace, people = [], gone = [], saved = [], max = 6 } = {}) {
  const hide = new Set(gone); const mine = new Set(saved.map(canonicalUrl)); const seen = new Set(); const lanes = [];
  for (const t of trips || []) {
    const from = t.mine ? people : [t.person, ...people.filter(p => p.id !== t.person.id)]; const lane = [];
    for (const p of from) for (const i of inPlace(shared?.[p.id]?.items, t.place)) {
      const url = `friend:${i.id}`; const k = i.url ? canonicalUrl(i.url) : key(i.title);
      if (!i.title || hide.has(url) || (i.url && mine.has(k)) || seen.has(k)) continue; seen.add(k);
      lane.push({ kind: 'friend', url, item: i, by: p, trip: t, share: shared[p.id]?.share || null, topic: t.place });
      if (lane.length === 3) break;
    }
    lanes.push(lane.slice(0, 3));
  }
  const out = []; while (out.length < max && lanes.some(l => l.length)) for (const l of lanes) if (l.length && out.length < max) out.push(l.shift());
  return out;
}
/**
 * One carousel: first what comes from your own discoveries (src/lib/crossings.js), then today's news with a
 * friend's place every other one. No fixed number: it ends when there is nothing more worth showing.
 */
export function mixCards({ crossings = [], news = [], friends = [] }, max = 40) {
  const n = [...news], f = [...friends]; const out = [...crossings];
  while (n.length || f.length) { if (n.length) out.push(n.shift()); if (f.length) out.push(f.shift()); }
  return out.slice(0, max);
}
/** An article of the day, by its address: a newspaper, or a date in the link. */
export function isDatedNews(item) { try { const u = new URL(String(item?.url || '')); return NEWS_HOST.test(u.hostname.replace(/^(www|m|amp|mobile)\./, '')) || /\/20\d\d[/_-]?\d{1,2}([/_-]|$)/.test(u.pathname); } catch { return false; } }
/** A card you saw rests a week before coming back; one you turned down does not come back. `seen`: url → the last day it was shown. */
export const resting = (seen, gone, today = localDay()) => { const g = new Set(gone || []); return url => g.has(url) || (!!seen?.[url] && seen[url] !== today && Date.parse(today) - Date.parse(seen[url]) < 7 * 864e5); };
