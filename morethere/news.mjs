// The news behind «Aggiornamenti» and «Per te».
//
// Source: the GDELT Article List (https://www.gdeltproject.org, open data, any use allowed with credit): the
// title, the opening line and the publisher's own link of every article its newsroom monitor sees. We read the
// Italian ones into memory and search them here, so what a user follows never leaves our server, and the link we
// show is the newspaper's: no page in the middle.
//
// Two promises, kept here:
//   * same story: an update shares what is distinctive of the saved article (its rare words, a name), not a city
//     or a word that happens to match (NewsIndex.story);
//   * it opens: before a link is shown we open it once, as robots.txt allows, and drop what is behind a paywall,
//     an anti-bot wall, a redirect to the home page, or undated (openArticle).

import { gunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { otherBearer, stemOf } from './src/lib/foryou.js';
import { isBlockText, fold } from './src/lib/text.js';
import { farApart, regionsIn } from './src/lib/italia.js';
import { THEMES } from './src/lib/interests.js';

const unzip = promisify(gunzip);
const DAY = 864e5;
const LEAD = 0.45; // a word of the opening line counts less than one of the title
const CAP = 0x80000000; // flag on a word: written with a capital where grammar did not ask for it

// Re-publishers and archives: their links do not lead to the article, or not to a new one.
const NOT_A_NEWSROOM = /(^|\.)(zazoom\.it|nazioneindiana\.com|hookii\.org|borsaitaliana\.it|intesasanpaolo\.com|legavolley\.it|dreamstime\.com|virgilio\.it|msn\.com)$/i;

/** The words of a text in order: [{ w: stem, cap }]. Short words and small numbers say nothing about a story. */
export function wordsIn(text) {
  const t = String(text || ''); const shout = !/\p{Ll}/u.test(t);
  const out = []; let start = true;
  for (const m of t.matchAll(/[\p{L}\p{N}]+|[^\p{L}\p{N}\s]+/gu)) {
    const s = m[0];
    if (!/[\p{L}\p{N}]/u.test(s)) { if (/[.:!?"“«|–—-]/.test(s)) start = true; continue; }
    const f = fold(s);
    if (f.length >= 3 && !/^\d{1,3}$/.test(f)) out.push({ w: stemOf(f), cap: !shout && !start && /^\p{Lu}/u.test(s) && !FEAST.has(stemOf(f)), up: /^\p{Lu}/u.test(s) });
    start = false;
  }
  return out;
}
/** «Titolo - Ansa.it», «Titolo | Il Giorno»: the newspaper's name is not part of the headline. */
export function headlineOf(title, host = '') {
  let t = String(title || '').replace(/\s+/g, ' ').trim(); const h = fold(host).replace(/^www\./, '').replace(/\.[a-z]+$/, '').replace(/[^a-z0-9]/g, ''); let cut = false;
  for (let k = 0; k < 4; k++) {
    const m = t.match(/^(.{15,})\s+[|•·»–—-]\s+(\S.{1,60})$/); if (!m) break;
    const tail = fold(m[2]).replace(/\.(it|com|net|eu)\b/g, '').replace(/[^a-z0-9]/g, '');
    const outlet = tail.length >= 3 && h.length >= 3 && (h.includes(tail) || tail.includes(h));
    // «… - America Latina - Ansa.it»: once the newspaper's name is off, a short tail is its section.
    const section = cut && m[2].split(' ').length <= 3 && !/[:«"“,]/.test(m[2]);
    if (!outlet && !section && !/^(notizie|news|cronaca|politica|economia|attualita|sport|ultime notizie|il fatto quotidiano|corriere(\.it| della sera)|la repubblica|la stampa|agenzia di stampa .*|(ultime )?notizie .{2,25})$/.test(fold(m[2]))) break;
    cut = cut || outlet; t = m[1].trim();
  }
  return t;
}
/** The day written in a link («/2026/12/25/», «26_dicembre_25»), or 0. */
const MONTHS = 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split(' ');
export function dayInUrl(url) {
  const u = String(url || '');
  const m = u.match(/\/(20\d\d)[/_-]?(0[1-9]|1[0-2])[/_-]?(0[1-9]|[12]\d|3[01])(?!\d)/); if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const c = u.match(/\/(\d\d)_([a-z]+)_(\d\d)\//); if (c && MONTHS.includes(c[2])) return Date.UTC(2000 + +c[1], MONTHS.indexOf(c[2]), +c[3]);
  const y = u.match(/\/(20\d\d)\/(0[1-9]|1[0-2])\//); if (y) return Date.UTC(+y[1], +y[2], 0); // the month's last day: never «too new»
  return 0;
}
// Written with a capital, but nobody's name: sharing them says nothing.
const FEAST = new Set('natale vigilia capodanno epifania befana pasqua ferragosto santo stefano comune regione provincia governo stato paese comunicato stampa italia'.split(' ').map(stemOf));
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const alike = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n); };
const titleSet = t => new Set(wordsIn(t).map(x => x.w));

// Published today, but nothing happened: recipes, horoscopes, offers, how-to pages.
const NOT_NEWS = /\b(ricett[ae]|oroscopo|offert[ae]|scont[oi]|coupon|quiz|come (fare|preparare|cucinare)|cosa (cucinare|mangiare))\b/i;
// Where a newspaper files an article says what it is about better than any word of its headline (wine stolen from a
// cellar is not food news): the section in its link, or a newsroom that covers nothing else.
const SECTIONS = {
  Design: [/^(design|architettura|arredamento|arredo|architecture|casa-e-design|design-e-arredamento)$/, /(^|\.)(domusweb|elledecor|abitare|architetturaecosostenibile|archiportale|internimagazine|professionearchitetto|theplan|designdiffusion|ad-italia)\./],
  Cibo: [/^(cucina|food|cibo|gusto|ristoranti|enogastronomia|gastronomia|vino|vini|sapori|il-gusto|gusto-e-sapori|food-wine|wine)$/, /(^|\.)(gamberorosso|dissapore|winenews|foodandwineitalia|finedininglovers|identitagolose|scattidigusto|lucianopignataro|cronachedigusto|italiaatavola|intravino|reportergourmet|puntarellarossa|cibotoday)\./],
  Viaggi: [/^(viaggi|viaggi-e-turismo|turismo|travel|viaggiare|itinerari|vacanze|destinazioni)$/, /(^|\.)(siviaggia|lonelyplanetitalia|turismo-italianews|weekendpremium|travelnostop|touringclub|latitudeslife)\./],
  'Arte e cultura': [/^(cultura|arte|libri|mostre|cultura-e-spettacoli|cultura-spettacoli|cultura-e-spettacolo|arte-e-cultura|cinema|teatro|musei|letteratura)$/, /(^|\.)(artribune|finestresullarte|exibart|ilgiornaledellarte|artemagazine|illibraio|artslife)\./],
  Moda: [/^(moda|fashion|moda-e-bellezza|sfilate|moda-e-stile|lusso)$/, /(^|\.)(vogue|fashionnetwork|mffashion|pambianconews|nssmag|fashionmagazine|laconceria)\./],
  Tecnologia: [/^(tecnologia|tech|hi-tech|hitech|tecnologie|innovazione|scienza-e-tecnologia|scienza-tecnologia|digitale|intelligenza-artificiale|smartphone)$/, /(^|\.)(hdblog|punto-informatico|tomshw|wired|hwupgrade|macitynet|iphoneitalia|tuttoandroid|dday|agendadigitale|startupitalia|smartworld|ai4business|telefonino)\./],
  Economia: [/^(economia|finanza|mercati|economia-e-finanza|economia-finanza|imprese|borsa|risparmio)$/, /(^|\.)(milanofinanza|finanzaonline|wallstreetitalia|investireoggi|soldionline|forbes|firstonline|economyup)\./],
  Sport: [/^(sport|calcio|tennis|serie-a|motori|formula-1|basket|sci|olimpiadi|sport-invernali)$/, /(^|\.)(gazzetta|corrieredellosport|tuttosport|eurosport|ubitennis|supertennis|oasport)\./],
  'Attualità': [/^(politica|esteri|mondo|politica-estera|internazionale)$/, /(^|\.)(internazionale|ilpost|formiche|ispionline)\./],
};
const LABELS = Object.keys(SECTIONS);
export function sectionsOf(url) {
  let host = '', segs = []; try { const u = new URL(url); host = u.hostname.toLowerCase(); segs = [host.split('.')[0], ...u.pathname.toLowerCase().split('/').slice(1, -1)]; } catch { return 0; }
  return LABELS.reduce((m, l, i) => (SECTIONS[l][1].test(host) || segs.some(x => SECTIONS[l][0].test(x)) ? m | (1 << i) : m), 0);
}
// Crime and accidents get filed anywhere: nobody who saves restaurants or lamps asked for them.
const GRIM = /\b(mort[eoi]|omicid\w+|uccis[oiae]|arrest\w+|ladr[oi]|rapin\w+|furt[oi]|ruba(to|no)?|violenz\w+|stupr\w+|suicid\w+|incident\w+|sparator\w+|accoltell\w+|indagat\w+|lutto|cadaver\w+|incendi\w*|sequestr\w+|droga|ferit[oi]|truff\w+|condannat\w+|strage|vittim[ae]|funeral\w*|boss|camorr\w+|mafi\w+|clan|ndrangheta)\b/;
// Pages that are not one piece of news: lists, archives, TV guides, weather, tenders.
const NOT_A_STORY = /\b(archivi|notizie dalla zona|stasera in tv|programmi tv|in streaming|diretta|meteo|almanacco|bando|webinar|sponsorizzat\w+|risultati e classific\w+|estrazion\w+)\b/;
export class NewsIndex {
  constructor({ days = 14, now = Date.now } = {}) {
    this.days = days; this.now = now; this.size = 0;
    this.vocab = new Map(); this.df = new Uint32Array(1 << 16); this.mark = new Uint32Array(1 << 16); this.turn = 0;
    this.shelf = new Map(); // day number -> { title, url, at, end, lead, words }
    this.seen = new Set();
  }
  id(w) {
    let i = this.vocab.get(w);
    if (i === undefined) {
      i = this.vocab.size; this.vocab.set(w, i);
      if (i >= this.df.length) { for (const k of ['df', 'mark']) { const b = new Uint32Array(this[k].length * 2); b.set(this[k]); this[k] = b; } }
    }
    return i;
  }
  /** One article: { title, url, lead, at }. False when it is not one we would show. */
  add({ title, url, lead = '', at }) {
    let u; try { u = new URL(String(url)); } catch { return false; }
    if (!/^https?:$/.test(u.protocol) || !Number.isFinite(at)) return false;
    if (u.port === '443' || u.port === '80') u.port = ''; if (u.protocol === 'http:') u.protocol = 'https:';
    if (NOT_A_NEWSROOM.test(u.hostname) || u.pathname.length < 6) return false;
    const link = u.href; const now = this.now(); at = Math.min(at, now);
    const written = dayInUrl(link);
    if (at < now - this.days * DAY || (written && at - written > 3 * DAY) || this.seen.has(link)) return false; // the monitor also re-reads old pages
    const head = headlineOf(title, u.hostname).slice(0, 220); const tw = wordsIn(head);
    if (tw.length < 3) return false;
    this.seen.add(link);
    const key = Math.floor(at / DAY); let s = this.shelf.get(key);
    if (!s) this.shelf.set(key, s = { title: [], url: [], at: [], end: [], lead: [], sec: [], words: new Uint32Array(4096), n: 0 });
    const put = (x, cap) => { if (s.n >= s.words.length) { const b = new Uint32Array(s.words.length * 2); b.set(s.words); s.words = b; } s.words[s.n++] = (this.id(x.w) | (cap ? CAP : 0)) >>> 0; };
    const from = s.n;
    for (const x of tw) put(x, x.up); s.lead.push(s.n);
    for (const x of wordsIn(String(lead).slice(0, 240))) put(x, x.cap);
    s.title.push(head); s.url.push(link); s.at.push(at); s.end.push(s.n);
    this.count(s, from, s.n, 1); this.size++;
    return true;
  }
  count(s, from, to, by) { const t = ++this.turn; for (let k = from; k < to; k++) { const i = (s.words[k] & ~CAP) >>> 0; if (this.mark[i] !== t) { this.mark[i] = t; this.df[i] += by; } } }
  /** Days older than the window leave the memory. */
  prune() {
    const oldest = Math.floor((this.now() - this.days * DAY) / DAY);
    for (const [k, s] of this.shelf) if (k < oldest) { let a = 0; for (let i = 0; i < s.end.length; i++) { this.count(s, a, s.end[i], -1); a = s.end[i]; this.seen.delete(s.url[i]); } this.size -= s.end.length; this.shelf.delete(k); }
  }
  /** A word headlines often write in lower case too («regione», «piano») is nobody's name, whatever its capital. */
  common(i) {
    let up = 0, low = 0;
    for (const s of this.shelf.values()) { let from = 0; for (let a = 0; a < s.end.length; a++) { for (let k = from; k < s.lead[a]; k++) if (((s.words[k] & ~CAP) >>> 0) === i) s.words[k] >= CAP ? up++ : low++; from = s.end[a]; } }
    return up + low >= 20 && low / (up + low) >= 0.12;
  }
  weight(i) { return Math.log((this.size + 1) / (1 + this.df[i])); }
  bag(s, start, mid, end) { const b = new Map(); for (let k = start; k < end; k++) { const i = (s.words[k] & ~CAP) >>> 0; if (!b.has(i)) b.set(i, this.weight(i) * (k < mid ? 1 : LEAD)); } return b; }
  *shelves(since) { for (const k of [...this.shelf.keys()].sort((a, b) => b - a)) if ((k + 1) * DAY > since) yield this.shelf.get(k); }

  /**
   * The articles about the same story as a saved one: { title, lead } are the public words of its page.
   * Every word weighs by how rare it is in two weeks of Italian news («Pioltello» a lot, «Milano» little);
   * an article belongs to the story when the two texts are close AND they share a name. Two people with the
   * same first name, a football team and its city, two robberies with the same words stay apart.
   * Returned by closeness; `same` marks the same piece of news told by someone else (not an update).
   */
  story({ title = '', lead = '' }, { since = 0, self = '', max = 24 } = {}) {
    const W = new Map(); const names = new Set(); const T = new Set(); const pairs = new Set();
    const tw = wordsIn(title); const lw = wordsIn(lead);
    const known = x => this.vocab.get(x.w);
    for (const x of tw) { const i = known(x); if (i === undefined) continue; T.add(i); W.set(i, this.weight(i)); if (x.cap) names.add(i); }
    for (const x of lw) { const i = known(x); if (i === undefined) continue; if (!W.has(i)) W.set(i, this.weight(i) * LEAD); if (x.cap) names.add(i); }
    // «Ciro Grillo»: two capitals in a row, the strongest thing two articles can share.
    for (const list of [tw, lw]) for (let k = 1; k < list.length; k++) if (list[k].cap && list[k - 1].up) { const a = known(list[k - 1]), b = known(list[k]); if (a !== undefined && b !== undefined) { pairs.add(a * 4194304 + b); if (this.weight(a) > 5) names.add(a); } }
    // The words the search starts from: the distinctive ones.
    const lead0 = new Set([...W].filter(([i]) => this.weight(i) > 4).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([i]) => i));
    if (T.size < 2 || !lead0.size) return [];
    const telling = [...T].filter(i => this.weight(i) > 4).length; // a short headline («Le botteghe storiche di Como») has three, all needed
    // Words never seen in the news still count against a match.
    const unseen = Math.log(this.size + 1); let nw = 0; for (const v of W.values()) nw += v * v;
    nw += tw.filter(x => known(x) === undefined).length * (unseen * 0.6) ** 2; nw = Math.sqrt(nw);
    const out = []; const mine = titleSet(title);
    for (const s of this.shelves(since)) {
      let from = 0;
      for (let a = 0; a < s.end.length; a++) {
        const start = from, mid = s.lead[a], end = s.end[a]; from = end;
        if (s.at[a] < since) continue;
        let hit = false; for (let k = start; k < mid && !hit; k++) hit = lead0.has((s.words[k] & ~CAP) >>> 0);
        if (!hit || s.url[a] === self) continue;
        const t = ++this.turn; let dot = 0, nc = 0, shared = 0, rare = 0, both = 0, name = 0, pair = false, prev = -1;
        for (let k = start; k < end; k++) {
          const raw = s.words[k], i = (raw & ~CAP) >>> 0, cap = raw >= CAP; const inTitle = k < mid;
          if (cap && prev >= 0 && pairs.has(prev * 4194304 + i)) pair = true;
          prev = cap && k !== mid - 1 ? i : -1;
          if (this.mark[i] === t) continue; this.mark[i] = t;
          const v = this.weight(i), w = v * (inTitle ? 1 : LEAD); nc += w * w;
          const m = W.get(i); if (m === undefined) continue;
          dot += m * w;
          if (v > 4) { shared++; if (v > 6) rare++; if (inTitle && T.has(i)) both++; if (cap && names.has(i) && v > 4.3) name++; }
        }
        const close = dot / (nw * Math.sqrt(nc) || 1);
        const ok = pair && name && close >= 0.27 ? (shared >= 4 || close >= 0.36) && both >= 2 && rare >= 1
          : name ? close >= 0.37 && both >= 2 && (shared >= 4 ? rare >= 1 : both >= 3 && both === telling)
            : close >= 0.6 && shared >= 4 && rare >= 3;
        if (ok) out.push({ title: s.title[a], url: s.url[a], at: s.at[a], close, same: close >= 0.74 || alike(mine, titleSet(s.title[a])) >= 0.6, bag: this.bag(s, start, mid, end) });
      }
    }
    return out.sort((a, b) => b.close - a.close || b.at - a.at).slice(0, max);
  }

  /**
   * News on a subject the user keeps saving («Rolex», «Gae Aulenti»): it is named in the headline, as a name,
   * and it is not someone else's («Jax Taylor» for «Jax»). `words` (what the saved articles talk about) put the
   * closest first, and are required when the name alone says little («Como», «Lazio») or when it was saved only once (`strict`).
   */
  subject(name, { words = [], since = 0, max = 12, strict = false } = {}) {
    const ids = wordsIn(name).map(x => this.vocab.get(x.w)); if (!ids.length || ids.some(i => i === undefined)) return [];
    if (ids.length === 1 && !regionsIn(name).size && this.common(ids[0])) return [];
    const near = new Set(words.flatMap(w => wordsIn(w).map(x => this.vocab.get(x.w))).filter(i => i !== undefined && !ids.includes(i) && this.weight(i) > 4));
    const own = new Set(words.map(fold)); const exact = ` ${fold(name).replace(/[^a-z0-9]+/g, ' ').trim()} `; const out = []; let named = 0;
    for (const s of this.shelves(since)) {
      let from = 0;
      for (let a = 0; a < s.end.length; a++) {
        const start = from, mid = s.lead[a], end = s.end[a]; from = end;
        if (s.at[a] < since) continue;
        let found = false;
        for (let k = start; k + ids.length <= mid && !found; k++) found = ids.every((i, j) => s.words[k + j] === ((i | CAP) >>> 0));
        if (!found) continue;
        // To the letter («Ferrari» is not «Ferrara»), and what the headline is about, not a mention at its end.
        const at = ` ${fold(s.title[a]).replace(/[^a-z0-9]+/g, ' ').trim()} `.indexOf(exact); if (at < 0) continue; named++;
        if (otherBearer(s.title[a], name, own) || NOT_NEWS.test(s.title[a])) continue;
        let score = 0; const t = ++this.turn;
        for (let k = start; k < end; k++) { const i = (s.words[k] & ~CAP) >>> 0; if (this.mark[i] !== t) { this.mark[i] = t; if (near.has(i)) score += this.weight(i) * (k < mid ? 1 : LEAD); } }
        if (score > 0 || at < 45) out.push({ title: s.title[a], url: s.url[a], at: s.at[a], score });
      }
    }
    const broad = named > 25 || Math.max(...ids.map(i => this.weight(i))) < 4.6;
    // A full name («Jannik Sinner», «Bambu Lab») is proof enough even when saved once; a lone word is not.
    return out.filter(c => (!broad && (!strict || ids.length > 1)) || c.score > 0).sort((a, b) => (b.score > 0) - (a.score > 0) || b.at - a.at).slice(0, max);
  }
  /**
   * News on a theme of yours (Design, Cibo…): the headline is about that theme and shares two telling words with
   * what you save on it («ristorante» + «Milano»), or one that comes back in your
   * saves when it speaks of nothing else («chef», «ristorante»).
   * The closest first.
   */
  theme(label, { words = [], since = 0, max = 12 } = {}) {
    const th = THEMES.find(t => t.label === label); if (!th) return [];
    const mine = new Map(); for (const w of words) for (const x of wordsIn(w)) { const i = this.vocab.get(x.w); if (i !== undefined && this.weight(i) > 3.5) mine.set(i, (mine.get(i) || 0) + 1); }
    if (mine.size < 2) return [];
    const out = [];
    for (const s of this.shelves(since)) for (let a = 0; a < s.end.length; a++) {
      if (s.at[a] < since || s.title[a].includes('|') || s.title[a].split(/\s[–—-]\s/).length > 3 || NOT_NEWS.test(s.title[a]) || (label !== 'Attualità' && GRIM.test(fold(s.title[a])))) continue; // a shop page, a headline with the newspaper's slogan, a recipe
      const t = ++this.turn; let n = 0, score = 0, again = false;
      for (let k = a ? s.end[a - 1] : 0; k < s.lead[a]; k++) { const i = (s.words[k] & ~CAP) >>> 0; if (this.mark[i] === t) continue; this.mark[i] = t; if (mine.has(i)) { n++; score += this.weight(i); if (mine.get(i) > 1) again = true; } }
      if (!n) continue;
      const head = ` ${fold(s.title[a]).replace(/['’]/g, ' ')} `; const hits = th.words.filter(w => head.includes(w)).length;
      if (!hits || !(n >= 2 && score >= 10) && !(again && hits >= 2)) continue;
      out.push({ title: s.title[a], url: s.url[a], at: s.at[a], score });
    }
    return out.sort((a, b) => b.score - a.score || b.at - a.at).slice(0, max);
  }
  /**
   * The best of today on a theme of yours: what newspapers file under it (`sectionsOf`), without crime and lists.
   * First what shares words with your saves, then what more newsrooms are telling, then the newest.
   */
  best(label, { words = [], since = 0, max = 20 } = {}) {
    const bit = 1 << LABELS.indexOf(label); if (!LABELS.includes(label)) return [];
    const mine = new Map(); for (const w of words) for (const x of wordsIn(w)) { const i = this.vocab.get(x.w); if (i !== undefined && this.weight(i) > 3.5) mine.set(i, (mine.get(i) || 0) + 1); }
    const out = []; const now = this.now(); const home = words.join(' ');
    for (const s of this.shelves(since)) for (let a = 0; a < s.end.length; a++) {
      if (s.at[a] < since) continue;
      if (s.sec[a] === undefined) s.sec[a] = sectionsOf(s.url[a]);
      if (!(s.sec[a] & bit) || s.title[a].includes('|') || NOT_NEWS.test(s.title[a])) continue;
      const head = fold(s.title[a]); if (NOT_A_STORY.test(head) || (label !== 'Attualità' && GRIM.test(head))) continue;
      const t = ++this.turn; let own = 0, hits = 0;
      for (let k = a ? s.end[a - 1] : 0; k < s.lead[a]; k++) { const i = (s.words[k] & ~CAP) >>> 0; if (this.mark[i] === t) continue; this.mark[i] = t; if (mine.has(i)) hits++, own += this.weight(i) * Math.min(2, mine.get(i)); }
      const far = farApart(home, s.title[a]); if (far) own = 0; // the same words, in another part of Italy: last
      out.push({ title: s.title[a], url: s.url[a], at: s.at[a], own, hits, far, score: 0 });
    }
    // How many newsrooms tell it: among the articles of the same theme, by shared headline words.
    const sets = out.map(c => titleSet(c.title)); const by = new Map(); sets.forEach((x, i) => x.forEach(w => by.get(w)?.push(i) || by.set(w, [i])));
    out.forEach((c, i) => {
      const hit = new Map(); for (const w of sets[i]) { const l = by.get(w); if (l.length <= 60) for (const j of l) hit.set(j, (hit.get(j) || 0) + 1); }
      const hosts = new Set(); for (const [j, n] of hit) if (n / (sets[i].size + sets[j].size - n) >= 0.35) hosts.add(hostOf(out[j].url));
      c.score = Math.min(c.own, 16) / 4 + Math.log2(Math.max(1, hosts.size)) + Math.max(0, 1 - (now - c.at) / DAY) - (c.far ? 4 : 0);
    });
    return out.sort((a, b) => b.score - a.score || b.at - a.at).slice(0, max);
  }
  /** Two headlines on the same event, however told: they share a word hardly anyone else uses, or two telling ones. */
  sameEvent(a, b) {
    const B = titleSet(b); let n = 0;
    for (const w of titleSet(a)) { if (!B.has(w)) continue; const i = this.vocab.get(w); const v = i === undefined ? 9 : this.weight(i); if (v > 7) return true; if (v > 4) n++; }
    return n >= 2;
  }
  /** The article with this very headline (to give an old saved link its real address), or null. */
  headline(title) {
    const [c] = this.story({ title }, { max: 1 }); const t = titleSet(title);
    return c && t.size >= 4 && alike(t, titleSet(c.title)) >= 0.8 ? c : null;
  }
  at(url) { for (const s of this.shelf.values()) { const k = s.url.indexOf(url); if (k >= 0) return { title: s.title[k], url, at: s.at[k] }; } return null; }
}

// ---- The live index -------------------------------------------------------------------------------
// The list comes as small files, a few every quarter of an hour. At start: today first (seconds), then the days
// before, slowly; after that only the new files. One file is read once.
const BASE = (process.env.NEWS_LIST_URL || 'https://data.gdeltproject.org/gdeltv3/gal').replace(/\/$/, '');
let live = null; const state = { ready: false, whole: false };
const stamp = t => new Date(t).toISOString().slice(0, 16).replace(/\D/g, '') + '00';
export async function readList(raw, index) {
  const text = (raw[0] === 0x1f && raw[1] === 0x8b ? await unzip(raw) : raw).toString('utf8'); let n = 0;
  for (const line of text.split('\n')) {
    if (!/"lang":\s*"it"/.test(line)) continue;
    try { const d = JSON.parse(line); if (index.add({ title: d.title, url: d.url, lead: d.desc, at: Date.parse(d.date) })) n++; } catch { /* a broken line */ }
  }
  return n;
}
export function startNews({ base = BASE, userAgent, days = Number(process.env.NEWS_DAYS) || 14, log = console.log } = {}) {
  if (live) return live;
  live = new NewsIndex({ days }); const done = new Set();
  const get = async t => {
    const k = stamp(t); if (done.has(k)) return;
    try {
      const r = await fetch(`${base}/${k}.gal.json.gz`, { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(30_000) });
      if (!r.ok) { await r.body?.cancel(); return; }
      await readList(Buffer.from(await r.arrayBuffer()), live); done.add(k);
    } catch { /* asked again at the next round, while it is recent */ }
  };
  const run = async (times, lanes) => { const q = [...times]; await Promise.all(Array.from({ length: lanes }, async () => { while (q.length) await get(q.shift()); })); };
  const minute = () => Math.floor(Date.now() / 60e3) * 60e3;
  const between = (from, to, marks) => { const out = []; for (let t = to; t > from; t -= 60e3) if (marks.includes(new Date(t).getUTCMinutes() % 15)) out.push(t); return out; };
  (async () => {
    await run(between(minute() - DAY, minute(), [1, 2]), 6); state.ready = live.size > 0;
    log(`news: ${live.size} articles from the last day`);
    await run(between(minute() - days * DAY, minute() - DAY, [1, 2]), 3); state.whole = true;
    log(`news: ${live.size} articles from ${days} days`);
  })().catch(() => {});
  setInterval(() => {
    run(between(minute() - 75 * 60e3, minute(), [0, 1, 2, 3]), 2).then(() => { live.prune(); if (live.size) state.ready = true; if (done.size > 6000) for (const k of [...done].slice(0, 3000)) done.delete(k); }).catch(() => {});
  }, 5 * 60e3).unref();
  return live;
}
export const newsIndex = () => (state.ready ? live : null);
export const newsWhole = () => state.whole;
/** Tests: an index of our own. */
export const useNews = index => { live = index; state.ready = !!index; state.whole = !!index; };

// ---- Does it open? --------------------------------------------------------------------------------
/** robots.txt, as RFC 9309 asks: our own group if there is one, else «*»; the longest rule wins, «Allow» on a tie. */
export function robotsAllow(txt, path, agent = 'morethere-preview') {
  const groups = []; let cur = null, open = false;
  for (const line of String(txt || '').split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i); if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === 'user-agent') { if (!open) groups.push(cur = { agents: [], rules: [] }); cur.agents.push(m[2].toLowerCase()); open = true; }
    else if (k === 'allow' || k === 'disallow') { open = false; if (cur && m[2]) cur.rules.push({ ok: k === 'allow', p: m[2] }); } else if (cur) open = false;
  }
  const mine = groups.filter(g => g.agents.some(a => a !== '*' && a && agent.startsWith(a)));
  const rules = (mine.length ? mine : groups.filter(g => g.agents.includes('*'))).flatMap(g => g.rules);
  let best = { ok: true, n: -1 };
  for (const r of rules) {
    const re = new RegExp('^' + r.p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*+/g, '.*').replace(/\\?\$(?!$)/g, '\\$'));
    if (re.test(path) && (r.p.length > best.n || (r.p.length === best.n && r.ok))) best = { ok: r.ok, n: r.p.length };
  }
  return best.ok;
}
/** What a page says of itself: can anyone read it, and when was it published? */
export function readable(html, { title = '', meta }) {
  const head = html.slice(0, 900_000);
  if (/isAccessibleForFree["']?\s*:\s*["']?false/i.test(head)) return { ok: false, why: 'paywall' };
  if (/(locked|metered|premium|paid|subscriber)/i.test(meta(head, ['article:content_tier', 'content_tier', 'cXenseParse:articleaccess']))) return { ok: false, why: 'paywall' };
  const own = meta(head, ['og:title', 'twitter:title']) || (head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
  if (!own || isBlockText(own)) return { ok: false, why: 'wall' };
  const a = titleSet(title), b = titleSet(own); let n = 0; for (const x of a) if (b.has(x)) n++;
  if (a.size && n / a.size < 0.3) return { ok: false, why: 'another page' };
  const when = meta(head, ['article:published_time', 'og:article:published_time', 'datePublished', 'date', 'DC.date.issued'])
    || (head.match(/["']datePublished["']\s*:\s*["']([^"']{8,40})["']/i) || [])[1] || (head.match(/itemprop=["']datePublished["'][^>]*(?:content|datetime)=["']([^"']{8,40})["']/i) || [])[1] || '';
  return { ok: true, title: own, site: meta(head, ['og:site_name']), day: /^\d{4}-\d\d-\d\d$/.test(when.trim()), at: Date.parse(when) || 0 };
}
/** Same article told again, or a card we already have: one is enough. */
export const sameNews = (a, b, limit = 0.5) => alike(titleSet(a), titleSet(b)) >= limit;
/** Two articles telling the same piece of news with other words (the weights of `bag`). */
export function sameTelling(a, b) {
  if (sameNews(a.title, b.title)) return true; if (!a.bag || !b.bag) return false;
  let dot = 0, x = 0, y = 0; for (const [i, v] of a.bag) { x += v * v; const w = b.bag.get(i); if (w) dot += v * w; } for (const v of b.bag.values()) y += v * v;
  return dot / Math.sqrt(x * y || 1) >= 0.5;
}
export { hostOf };
