import { themesTouched } from './interests.js';
import { canonicalUrl } from './foryou.js';
import { regionsIn } from './italia.js';
import { CITIES, TOWNS } from './worldCities.js';
// "Perché ti interessa", argued from what morethere knows about you — no AI.
//
// Runs on the device, on your own data: what you save and when, how you file
// it, the interests in your profile, the advice you asked for, the spaces you
// share and what friends opened to you. Each signal that applies gets a score;
// the two strongest become sentences, followed by what to do with it.

const STOP = new Set(('il lo la i gli le un uno una di a da in con su per tra fra e ed o ma se che chi cui non più come anche già solo del dello della dei degli delle al allo alla ai agli alle dal dallo dalla dai dagli dalle nel nello nella nei negli nelle sul sullo sulla sui sugli sulle è sono era essere ha hanno questo questa questi queste quello quella suo sua loro ci si mi ti vi ne stato stata fa fare molto tutto tutti ogni dove quando perché quindi poi così ancora sempre mai dopo prima oggi ieri domani anno anni volta volte nuovo nuova nuovi nuove grande prima primo the a an and or but of to in on for with at by from is are was were be has have this that it as not no so than can will just our your their we you they he she his her about into over more most some only other also all any new post video foto pagine notizie news facebook instagram reel ecco come cosa cose fatto fatti parte modo tempo giorno giorni mese mesi milioni miliardi euro dollari ceo presidente').split(' '));
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const wordsOf = s => (fold(s).match(/[a-z0-9]{3,}/g) || []).filter(w => !STOP.has(w));
// Proper names: capitalised words (people, brands, places), the strongest clue.
// A title in capitals ("SPEED RECORD ALERT") is shouting, not names: its all-caps words are skipped.
export const namesIn = text => {
  const found = String(text || '').match(/\b\p{Lu}[\p{L}\p{N}'’.-]{2,}/gu) || [];
  const shouting = found.filter(w => w === w.toUpperCase() && /\p{L}{3}/u.test(w)).length >= 3;
  return new Set(found.filter(w => !(shouting && w === w.toUpperCase()))
    .map(w => fold(w).replace(/[’'.-]+$/, '')).filter(w => w.length >= 4 && !STOP.has(w)));
};
// Full names (two or more capitalised words in a row, «Gae Aulenti», «Patricia Urquiola»): unambiguous, unlike «Roma».
export const fullNamesIn = text => (String(text || '').match(/\b\p{Lu}[\p{L}'’-]+(?:\s+\p{Lu}[\p{L}'’-]+)+/gu) || []).map(n => fold(n)).filter(n => !/^(il|lo|la|le|gli|un|una|the|mostra|museo) /.test(n));
// Topic words: names plus longer content words, singular and plural folded together.
const stem = w => (w.length > 6 ? w.slice(0, -1) : w);
export const termsIn = text => new Set([...namesIn(text), ...wordsOf(text).filter(w => w.length >= 6)].map(stem));

const fmtDay = d => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const ORD = ['', 'prima', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima', 'ottava', 'nona', 'decima'];
const nth = n => (n < ORD.length ? ORD[n] : `${n}ª`);
const short = (t, n = 48) => (t.length > n ? `${t.slice(0, n - 3).replace(/\s+\S*$/, '')}…` : t);
const pretty = w => w.replace(/^\p{L}/u, c => c.toUpperCase());

// Families of interests, so "Food" in a profile recognises a trattoria.
const FAMILIES = [
  { label: 'cibo e ristoranti', names: ['food', 'cibo', 'cucina', 'ristoranti', 'gastronomia', 'mangiare', 'vino', 'wine'], kinds: ['eat', 'cook'], words: ['ristorant', 'trattoria', 'osteria', 'cucina', 'ricett', 'chef', 'pizza', 'gelat', 'vino', 'cantina', 'piatto', 'menu', 'food', 'restaurant', 'recipe'] },
  { label: 'viaggi e posti', names: ['travel', 'viaggi', 'viaggio', 'viaggiare', 'trip', 'turismo'], kinds: ['stay', 'visit'], words: ['viaggi', 'hotel', 'relais', 'villa', 'lago', 'gstaad', 'volo', 'voli', 'spiaggia', 'isola', 'museo', 'itinerari', 'weekend', 'travel', 'trip', 'resort', 'b&b'] },
  { label: 'design e arredamento', names: ['architecture', 'architettura', 'design', 'interior', 'interni', 'arredamento', 'casa'], kinds: [], words: ['architett', 'design', 'mobili', 'divan', 'poltron', 'flexform', 'cassina', 'biancheria', 'arred', 'interni', 'lampad', 'furniture', 'mid-century', 'midcentury', 'progett', 'edifici', 'villa'] },
  { label: 'tecnologia', names: ['tech', 'tecnologia', 'technology', 'ai', 'innovazione', 'startup'], kinds: [], words: ['tecnolog', 'nvidia', 'apple', 'google', 'microsoft', 'zuckerberg', 'anthropic', 'openai', 'silicon valley', 'jensen huang', 'chip', 'software', 'startup', 'intelligenza artificiale', 'smartphone', 'tech'] },
  { label: 'economia e finanza', names: ['finance', 'finanza', 'economia', 'business', 'investimenti', 'borsa'], kinds: [], words: ['borsa', 'fatturat', 'utile', 'ricavi', 'mercat', 'azion', 'investiment', 'banca', 'banche', 'economi', 'finanz'] },
  { label: 'arte e mostre', names: ['arte', 'art', 'mostre', 'cultura', 'musei'], kinds: ['visit'], words: ['mostra', 'museo', 'artista', 'galleria', 'opera', 'pittura', 'scultura', 'arte'] },
  { label: 'sport', names: ['sport', 'fitness', 'running', 'calcio', 'bici'], kinds: [], words: ['sport', 'partita', 'serie a', 'fantacalcio', 'attaccante', 'skate', 'surf', 'campionat', 'atleta', 'allenament', 'corsa', 'skateboard', 'calcio', 'tennis', 'bici'] },
  { label: 'moda', names: ['moda', 'fashion', 'style', 'stile'], kinds: ['shop', 'buy'], words: ['moda', 'fashion', 'collezione', 'stilista', 'abito', 'scarpe', 'mocassin', 'brand'] },
  { label: 'musica', names: ['music', 'musica', 'concerti'], kinds: ['event'], words: ['concerto', 'album', 'canzone', 'musica', 'band', 'cantante', 'tour'] },
];

/**
 * @param item      the discovery being summarised ({ id, title, url, collection })
 * @param points    its key points
 * @param kind      what it is (eat, read, watch, buy, event…), from the server
 * @param base, fallback  the server's stock sentences: no longer used (they said nothing about the discovery)
 * @param me        { items, collections, profile, asks, spaces, received, now }
 */
export function buildWhy(args) { return explainWhy(args).text; }

/** Like buildWhy, plus the main subject (for background) and what you saved on it before. */
export function explainWhy({ item, points = [], kind = '', base = '', fallback = '', me = {} }) {
  let topic = ''; let previous = null; let since = null; let followed = 0; let related = []; let interestLabel = ''; let duplicate = null;
  const { items = [], profile = null, asks = [], spaces = [], received = [], now = Date.now() } = me;
  const text = [item.title, ...points].join(' ');
  const names = namesIn(text);
  const terms = termsIn(text);
  const others = items.filter(i => i.id !== item.id);
  const signals = []; // { score, text }
  const body = fold(text);
  const myThemes = themesTouched(text); const myFullNames = fullNamesIn(text);
  const kindOf = f => (o => f.kinds.includes(o.kind) || f.words.some(w => fold(`${o.title} ${ownWords(o.note)}`).includes(w)));

  // 0. Already in your collection: the same link saved before.
  // Copies: the same link once tracking parameters, «www.», the fragment and a trailing slash are set aside.
  const norm = u => (u ? canonicalUrl(u).toLowerCase() : '');
  // (Only earlier copies: the first one you saved is the original.)
  const twin = item.url && others.filter(o => o.url && norm(o.url) === norm(item.url) && (!item.created || o.created < item.created)).sort((a, b) => a.created - b.created)[0];
  duplicate = twin || null;
  if (twin) signals.push({ score: 15, text: `L'avevi già salvato il ${fmtDay(twin.created)}.` });

  // 1. A subject you keep coming back to: the name (or topic) most of your saves share.
  const seen = new Map();
  for (const o of others) {
    if (item.url && o.url && norm(o.url) === norm(item.url)) continue; // copies of the same link do not count
    if (item.title && o.title && fold(o.title).trim() === fold(item.title).trim()) continue; // the same title saved again is a copy too
    const ownText = `${o.title} ${ownWords(o.note)}`; const theirs = termsIn(ownText);
    const shared = [...terms].filter(t => theirs.has(t));
    // One word in common across different worlds (Roma the club, Roma the city) is no link: it needs a shared theme or two terms.
    if (shared.length === 1 && !themesTouched(ownText).some(th => myThemes.includes(th)) && !fullNamesIn(ownText).some(n => myFullNames.includes(n))) continue;
    for (const t of shared) { const list = seen.get(t) || []; list.push(o); seen.set(t, list); }
  }
  const byName = [...seen.entries()].filter(([t]) => [...names].some(n => stem(n) === t));
  // Option (off by default, see docs/algoritmi.md): weigh a shared term by its rarity in your collection (IDF),
  // so a word in half your saves counts less than a rare name. Compared on W01–W08 and the holdout: no gain, kept off.
  const idf = t => Math.log((others.length + 1) / ((seen.get(t)?.length || 0) + 1)) + 1;
  const weight = ([t, list]) => (me.rarity ? list.length * idf(t) : list.length);
  const best = (byName.length ? byName : [...seen.entries()]).sort((a, b) => weight(b) - weight(a) || (a[0] < b[0] ? -1 : 1))[0];
  if (best && best[1].length >= 1 && (byName.length || best[1].length >= 2)) {
    const [term, list] = best;
    // Show the word as written in the title, not its folded stem.
    const label = pretty([...names].find(n => stem(n) === term) || (fold(text).match(new RegExp(`\\b${term}[a-z]*`)) || [term])[0]);
    const latest = list.reduce((a, b) => (b.created > a.created ? b : a));
    topic = label; previous = latest; related = list; since = list.reduce((a, b) => (b.created < a.created ? b : a)).created; followed = list.length + 1;
    const count = list.length + 1;
    // What this one adds to what you already have: a key point the earlier saves do not mention.
    const known = termsIn(list.map(o => `${o.title} ${ownWords(o.note)}`).join(' '));
    const lower = p => p.replace(/^(Il|Lo|La|I|Gli|Le|Un|Uno|Una|Dopo|Per|Con|In|Nel|Nella|Ora|Oggi)\b/, w => w.toLowerCase());
    const freshRaw = points.map(p => String(p).replace(/^[^\p{L}\p{N}«"]+/u, '').trim()).find(p => p.length >= 12 && [...termsIn(p)].filter(t => !known.has(t)).length >= 2);
    const fresh = freshRaw ? lower(freshRaw) : '';
    signals.push(count >= 3
      ? { score: 6 + count, text: fresh ? `Aggiorna quello che sai su ${label} (l'ultima il ${fmtDay(latest.created)}): ${short(fresh.replace(/[.;]+$/, ''), 110)}.` : `Va letto insieme a «${short(latest.title)}», che hai salvato il ${fmtDay(latest.created)}: parlano di ${label}.` }
      : { score: 6, text: `Si collega a «${short(latest.title)}», che hai salvato il ${fmtDay(latest.created)}${fresh ? `, e aggiunge: ${short(fresh.replace(/[.;]+$/, ''), 90)}` : ''}.` });
  }

  // 2. Where it belongs: the collection holding most discoveries like this one
  // (at least two). The default inbox ("Idee") says nothing, so it is skipped.
  const fit = new Map();
  for (const o of others) {
    if (!o.collection || /^(idee|inbox|da vedere|varie)$/i.test(o.collection)) continue;
    const shared = [...termsIn(`${o.title} ${ownWords(o.note)}`)].filter(t => terms.has(t)).length;
    if (shared) fit.set(o.collection, (fit.get(o.collection) || 0) + 1);
  }
  const home = [...fit.entries()].sort((a, b) => b[1] - a[1])[0];
  if (home && home[1] >= 2 && home[0] !== item.collection) {
    // Where to file it is not why it matters: the save sheet suggests the collection instead.
  }

  // 3. The interests you wrote in your profile ("Travel · Food · Architecture").
  const declared = (profile?.subtitle || '').split(/[·,|/•]+/).map(s => s.trim()).filter(Boolean);
  for (const interest of declared) {
    const key = fold(interest);
    const family = FAMILIES.find(f => f.names.includes(key));
    const hit = family ? (family.kinds.includes(kind) || family.words.some(w => body.includes(w))) : body.includes(key);
    if (hit) { interestLabel = interest.toLowerCase(); break; } // a label, not a reason: "it is your kind of thing" says nothing
  }

  // 3b. What you save most often, even with an empty profile.
  // (Skipped when a subject you follow already says it, or the profile does.)
  if (!interestLabel) {
    for (const f of FAMILIES) {
      if (!kindOf(f)({ title: text, kind })) continue;
      if (others.filter(kindOf(f)).length >= 2) { interestLabel = f.label; break; }
    }
  }

  // 4. Advice you asked your friends for: this may be the answer.
  for (const a of asks) {
    const place = a.place ? fold(a.place) : '';
    const askTerms = termsIn(a.title);
    // «Sushi a Lugano»: the place AND what was asked must both be there; a request without a place needs its subject.
    const subjectTerms = [...askTerms].filter(t => !place || !place.split(/\s+/).includes(t));
    const placeOk = place && new RegExp(`(^|[^a-z])${place.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(body);
    const subjectOk = subjectTerms.some(t => terms.has(t) && t.length >= 4);
    if (place ? placeOk && (subjectOk || !subjectTerms.length) : subjectOk) {
      signals.push({ score: 12, text: `Ti sarà utile per «${short(a.title, 40)}»: è la richiesta che hai fatto ai tuoi amici il ${fmtDay(a.created_at)}.` });
      break;
    }
  }

  // 5. A shared space where it would fit, and who you would share it with.
  for (const s of spaces) {
    if (s.myStatus && s.myStatus !== 'active') continue;
    const spaceTerms = termsIn(`${s.name} ${(s.titles || []).join(' ')}`);
    if ([...spaceTerms].some(t => terms.has(t) && t.length >= 5)) {
      const who = (s.others || []).filter(m => m.status === 'active').map(m => (m.profile?.display_name || '').split(' ')[0]).filter(Boolean);
      signals.push({ score: 7, text: `Potresti aggiungerlo a «${short(s.name, 40)}»${who.length ? `, lo spazio che condividi con ${who.slice(0, 2).join(' e ')}` : ''}.` });
      break;
    }
  }

  // 6. A friend who already opened something similar to you.
  for (const r of received) {
    const t = r.item?.title || r.item_title || '';
    if ([...namesIn(t)].some(n => names.has(n))) {
      const friend = (r.sender?.display_name || 'Un amico').split(' ')[0];
      signals.push({ score: 6, text: `${friend} ti aveva aperto qualcosa di simile: «${short(t, 40)}».` });
      break;
    }
  }

  const chosen = signals.sort((a, b) => b.score - a.score).slice(0, 2).map(s => s.text);
  // Without a subject you follow, the first proper name of the title is the subject.
  if (!topic) topic = pretty([...namesIn(item.title)].sort((a, b) => b.length - a.length)[0] || '');
  // Only concrete reasons: no stock ending ("Da guardare."), no generic fallback. Nothing concrete, nothing said.
  const why = chosen.join(' ');
  return { text: why, reasons: chosen, topic, previous, since, count: followed, related, interest: interestLabel, duplicate };
}

// Only what the discovery says: morethere's own lines ("Perché ti interessa: …",
// "Contesto: …", "— autore su Facebook") are the same on many items and would
// make unrelated things look alike.
export const ownWords = note => String(note || '').split('\n').filter(l => !/^(Perché ti interessa:|Contesto:|— )/.test(l.trim())).join('\n');

// Where a thing is, is not what it is about: two pieces of news from Como are not the same subject.
const WHERE = new Set([...CITIES, ...TOWNS].flatMap(c => fold(Array.isArray(c) ? c[0] : c.name || c).split(/[^a-z]+/)).filter(w => w.length > 2).concat(
  'italia italy francia spagna germania svizzera austria inghilterra scozia irlanda olanda belgio portogallo grecia turchia russia ucraina polonia ungheria croazia slovenia albania serbia romania svezia norvegia danimarca finlandia islanda europa america africa asia oceania cina giappone india corea iran iraq israele palestina gaza libano siria egitto marocco tunisia libia arabia qatar emirati brasile argentina messico canada australia stati uniti usa regno unito medio oriente nord sud ovest centro lago monte mare valle provincia regione comune citta'.split(' ')));
const ORDINARY = new Set('notizie notizia ultima ultime news video foto live diretta guida mostra museo ristorante ristoranti hotel villa casa festival premio serie coppa mondo mondiale olimpiadi natale capodanno befana epifania pasqua ferragosto gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre lunedi martedi mercoledi giovedi venerdi sabato domenica san santa santo sant papa soccorso alpino soccorsi vigili fuoco guardia finanza croce rossa ospedale asl azienda gruppo camera senato parlamento consiglio lega partito commissione unione banca borsa autostrada aeroporto stazione parco teatro chiesa duomo scuola universita club circolo fondazione associazione oggi ieri domani giorno anno anni ecco perche quando come dove nuovo nuova grande madre bambino presidente governo ministro sindaco tribunale cassazione procura polizia carabinieri instagram facebook tiktok youtube'.split(' '));
// The names that say what a title is about: a person, a brand. A capital at the start of a sentence proves nothing.
function subjectsIn(title) {
  const names = namesIn(title); const sure = new Set();
  for (const m of String(title || '').matchAll(/(^|[.!?:«"“]\s*)?(\p{Lu}[\p{L}\p{N}'’.-]{2,})/gu)) { const w = fold(m[2]).replace(/[’'.-]+$/, ''); if (m[1] === undefined && names.has(w)) sure.add(w); }
  const keep = w => !WHERE.has(w) && !ORDINARY.has(w) && !regionsIn(w).size;
  return { all: new Set([...names].filter(keep)), sure: new Set([...sure].filter(keep)) };
}
/**
 * Your other discoveries on the same subject, best first. The same person or brand in both titles, or the same story
 * (most of their own words in common). A town, a month or an ordinary word in common is not a link.
 * Copies of the same link are left out.
 */
export function relatedItems(item, items, max = 3) {
  const norm = u => (u ? canonicalUrl(u).toLowerCase() : '');
  const own = t => new Set([...termsIn(t)].filter(w => !WHERE.has(w) && !ORDINARY.has(w) && !regionsIn(w).size));
  const text = `${item.title} ${ownWords(item.note)}`; const mine = subjectsIn(item.title); const terms = own(item.title); const themes = themesTouched(text); const full = new Set(fullNamesIn(item.title));
  const seen = new Set([norm(item.url) || item.id]);
  return items
    .filter(o => o.id !== item.id)
    .map(o => {
      const theirs = subjectsIn(o.title); const shared = [...theirs.all].filter(w => mine.all.has(w) && (theirs.sure.has(w) || mine.sure.has(w)));
      const said = own(o.title); let n = 0; for (const w of said) if (terms.has(w)) n++;
      const story = n >= 3 && n / Math.min(said.size, terms.size) >= 0.5;
      const whole = fullNamesIn(o.title).some(f => full.has(f) && f.split(' ').some(w => mine.all.has(w)));
      // Same name, different worlds (Ferrari the car, Ferrari the wine): the full name, or a theme in common.
      const near = whole || (shared.length > 0 && themesTouched(`${o.title} ${ownWords(o.note)}`).some(t => themes.includes(t)));
      return { o, score: story || near || shared.length > 1 ? shared.length * 2 + n + (whole ? 2 : 0) : 0 };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score || b.o.created - a.o.created)
    .filter(x => { const k = norm(x.o.url) || x.o.id; if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, max)
    .map(x => x.o);
}

// Sentences that say nothing about the discovery itself ("you like tech", "to watch"):
// written by earlier versions, they are dropped when a note is shown or rewritten.
const GENERIC = [
  /^Salvi spesso cose di /, /^Segui spesso /, /^Ti stai avvicinando /, /^Hai indicato .* tra i tuoi interessi/, /^Rientra in .*interessi/,
  /^Starebbe bene in «/, /^Va con la tua raccolta «/, /^È la \S+ cosa che salvi su /, /^Per chi, come te,/, /^È un segnale da tenere d'occhio/,
  /^(Un posto da provare|Un posto dove dormire, da tenere per il prossimo viaggio|Da visitare|Un negozio da ricordare|Da tenere d'occhio se ti interessa|Segnati la data|Da cucinare|Da leggere con calma|Da guardare|Da ritrovare quando ti serve)\.$/,
  /^Da leggere: [^.]{1,40}\.$/,
];
export const concreteWhy = text => String(text || '').split(/(?<=[.!?])\s+(?=[\p{Lu}«"])/u).map(s => s.trim())
  .filter(s => s && !GENERIC.some(re => re.test(s))).join(' ');
