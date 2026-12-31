// «Da fare»: what the conversations leave for you to do. Pure functions, no AI, tested in tests/todo.test.mjs
// and tests/scenarios/todo.scenarios.test.mjs (T01–T24).
//
// The conversation is read in time order and turned into commitments, each with who must act, what about,
// and when: questions (and requests) someone asked you, promises you made, plans. Each has a state
// (open, resolved, fulfilled, declined, cancelled, expired) and the rule that set it, so a test can see why.
// A reply closes a question only when it fits it; a delivery closes a promise only for the object it matches;
// when two readings are equally plausible nothing is closed. The clock and the time zone are injected.

import { analyse, clauses, fold, hasWord } from './text.js';
import { civilOf, instantOf, validDate, addDays, dayIndex, dowOf, deviceZone } from './civil.js';

export { fold };

// ---------------------------------------------------------------------------------------------------------
// Lexicons (folded: lowercase, no accents)

const ASK_RE = /(^|[^a-z])(fammi sapere|fammelo sapere|mi fai sapere|fatemi sapere|che ne dici|che ne pensi|cosa ne pensi|ci stai|ti va|vi va|mi dici|dimmi tu|confermi|rispondimi|mi rispondi|puoi dirmi|sai dirmi)([^a-z]|$)/;
const WH_TIME = /(^|[^a-z])(a che ora|che ora|per che ora|quando|da che ora|entro quando)([^a-z]|$)/;
const WH_AMOUNT = /(^|[^a-z])(quanto|quanti|quante|che prezzo|a quanto)([^a-z]|$)/;
const WH_PLACE = /(^|[^a-z])(dove|in che posto|che indirizzo)([^a-z]|$)/;
const WH_OTHER = /(^|[^a-z])(come|chi|cosa|che cosa|quale|quali|perche|come mai)([^a-z]|$)/;
// Asking for a thing: «Puoi mandarmi il preventivo?», «Mi giri il numero?», «Mandami il PDF».
const REQUEST_RE = /(?:^|[^a-z])(?:(?:puoi|potresti|riesci a|riusciresti a)\s+(?:mandarmi|girarmi|passarmi|inviarmi|prestarmi|portarmi|darmi|farmi avere)|mi\s+(?:mandi|giri|passi|invii|presti|porti|dai|fai avere|mandate|girate|inviate)|(?:mandami|girami|passami|inviami|prestami|portami|dammi))(?:\s+(.*))?$/;

// A promise you make: first person, to the friend.
const PROMISE_SEND = /(?:^|[^a-z])(?:ti|vi)\s+(?:mando|invio|giro|passo|porto|faccio avere|presto|inoltro)(?:\s+(.*))?$|(?:^|[^a-z])(?:te|ve)\s+(?:lo|la|li|le|ne)\s+(?:mando|invio|giro|passo|porto|faccio avere|presto|inoltro)(?:\s+(.*))?$/;
const PROMISE_INFORM = /(^|[^a-z])((ti|vi)\s+(faccio sapere|dico|aggiorno|scrivo|confermo|faccio un fischio)|(te|ve)\s+lo\s+(dico|confermo))([^a-z]|$)/;
const PROMISE_CALL = /(^|[^a-z])((ti|vi)\s+(chiamo|richiamo|telefono|ritelefono)|chiamo io)([^a-z]|$)/;
const PROMISE_ACT = /(^|[^a-z])(ci penso io|me ne occupo|prenoto io|(lo|la|li|le) prenoto|ti prenoto|ti cerco|ti trovo|organizzo io)([^a-z]|$)/;
const NEGATION = /(^|[^a-z])(non|mai|niente|nulla|nessun|nessuna|neanche|nemmeno)([^a-z]|$)/;
const PAST = /(^|[^a-z])(ti ho|vi ho|te l ho|ve l ho|gia)([^a-z]|$)/;
const UNCERTAIN = /(^|[^a-z])(se|forse|magari|probabilmente|chissa|vediamo|provo a|cerco di|spero di|dovrei|potrei|semmai|eventualmente)([^a-z]|$)/;

const YES_RE = /(^|[^a-z])(si|bene|benone|benissimo|tutto bene|alla grande|insomma|certo|certamente|ok|okay|okk|va bene|perfetto|volentieri|confermo|confermato|confermata|ci sono|ci sto|assolutamente|ovvio|ovviamente|sicuro|d accordo|daje|yes|esatto|adoro|mi piace|mi piacciono|tantissimo|da morire|come no)([^a-z]|$)/;
const NO_RE = /(^|[^a-z])(no|non posso|non riesco|non vengo|non ci sono|purtroppo no|impossibile|non ce la faccio|non ce l ho|non mi va|per niente|non molto|non credo|mi spiace)([^a-z]|$)/;
const TENTATIVE_RE = /(^|[^a-z])(forse|vediamo|non so|magari|dipende|ci penso|ti faccio sapere|non lo so|boh)([^a-z]|$)/;
const PHATIC_RE = /^(?:\s|[!.?,]|buon natale|buone feste|buon anno|buongiorno|buonanotte|buona notte|buonasera|buona serata|ciao|auguri|tanti auguri|ahah\w*|haha\w*|ah ah|eheh\w*|lol|grazie|grazie mille|figurati|a dopo|a presto|\p{Extended_Pictographic}|\u200d|\ufe0f)+$/u;
const RECEIPT_RE = /(^|[^a-z])(ricevut[oaie]|arrivat[oaie]|l ho ricevut[oa]|li ho ricevuti|me l hai mandat[oa]|ce l ho|preso grazie)([^a-z]|$)/;
const ADVANCE_RE = /(^|[^a-z])(in anticipo|anticipatamente)([^a-z]|$)/;
const DONE_RE = /(^|[^a-z])(prenotat[oaie]|fatto|fatta|sistemato|sistemata|confermat[oaie]|ho preso|ho prenotato|tutto ok)([^a-z]|$)/;

// Plans
const WHEN_RE = /(^|[^a-z])(oggi|stasera|stanotte|stamattina|stamani|domani|dopodomani|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica|weekend|fine settimana|alle \d{1,2}([:.]\d{2})?|alle (una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici)|all una|a mezzogiorno|a mezzanotte|\d{1,2}\/\d{1,2}|\d{1,2} (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre))([^a-z]|$)/;
const EXACT_RE = /(^|[^a-z])(alle \d{1,2}([:.]\d{2})?|alle (una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici)|all una|a mezzogiorno|a mezzanotte|\d{1,2}[:.]\d{2}|\d{1,2}\/\d{1,2}|\d{1,2} (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre))([^a-z0-9]|$)/;
const MEET_RE = /(^|[^a-z])(ci vediamo|vediamoci|ci becchiamo|ci troviamo|troviamoci|ci sentiamo|sentiamoci|appuntamento|incontr\w*|prenot\w*|cena|cenetta|cenare|pranzo|pranzare|colazione|aperitivo|aperi|spritz|caffe|drink|birra|cinema|concerto|mostra|partita|festa|serata|uscita|usciamo|uscire|andiamo|venite|vieni|vengo|passo da|passi da|ti passo a prendere|ti aspetto|vi aspetto|ci sei|ci state|ci stai|riunione|call|meeting|teatro|tennis|calcetto|padel|palestra|brunch|partiamo|partenza)([^a-z]|$)/;
const ACTIVITIES = ['cena', 'cenetta', 'cenare', 'pranzo', 'pranzare', 'colazione', 'brunch', 'aperitivo', 'aperi', 'spritz', 'caffe', 'drink', 'birra', 'cinema', 'concerto', 'mostra', 'partita', 'festa', 'serata', 'teatro', 'tennis', 'calcetto', 'padel', 'palestra', 'riunione', 'call', 'meeting', 'viaggio', 'partenza', 'volo', 'gita', 'pizza', 'sushi'];
const ACT_CANON = { cenetta: 'cena', cenare: 'cena', pranzare: 'pranzo', aperi: 'aperitivo', spritz: 'aperitivo' };
const EVENING_RE = /(^|[^a-z])(stasera|sera|stanotte|notte|cena|cenetta|cenare|aperitivo|aperi|spritz|drink|birra|cinema|concerto|festa|serata|partita|teatro)([^a-z]|$)/;
const MORNING_RE = /(^|[^a-z])(di mattina|del mattino|la mattina|mattina|stamattina|stamani|colazione)([^a-z]|$)/;
const CANCEL_RE = /(^|[^a-z])(salta|saltiamo|saltato|saltata|annull\w*|disdic\w*|disdett\w*|niente da fare|lasciamo perdere|facciamo un altra volta|un altra volta|rimandiamo|rimandato|rimandata)([^a-z]|$)/;
const DECLINE_RE = /(^|[^a-z])(non riesco|non ce la faccio|non posso|non vengo|non veniamo|non ci sono|non potro|purtroppo no)([^a-z]|$)/;
const MODIFY_RE = /(^|[^a-z])(facciamo|spostiamo|spostata|spostato|anticipiamo|posticipiamo|cambiamo|slittiamo|meglio|invece|rimandiamo a|piuttosto)([^a-z]|$)/;

const DAYS = ['domenica', 'lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const NUMS = ['una', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici'];

// Object categories, for matching a delivery to what was promised or requested.
const CAT = {
  doc: /^(contratt\w*|preventiv\w*|listin\w*|pdf|document\w*|file|fattur\w*|presentazion\w*|budget|report|relazion\w*|curriculum|cv|offert\w*|modul\w*|fogli\w*|excel|tabell\w*|slide|bigliett\w*|ricevut\w*|scansion\w*|bozz\w*|progett\w*|planimetri\w*)$/,
  photo: /^(foto|fotografi\w*|immagin\w*|scatt\w*|video|selfie)$/,
  audio: /^(audio|vocal\w*|canzon\w*|brano)$/,
  link: /^(link|sito|pagin\w*|articol\w*|post|reel|indirizz\w*|posizion\w*|post[oi]|local\w*|ristorant\w*|mapp\w*|luog\w*|hotel|albergo|recensione)$/,
  contact: /^(numer\w*|contatt\w*|telefono|cellulare|mail|email)$/,
};
const catOf = w => Object.keys(CAT).find(k => CAT[k].test(w)) || 'other';
const ARTICLES = new Set('il lo la i gli le l un uno una dei delle degli del della dello di a da per con su tutto tutta tutti tutte quel quella quello quei quelle mio mia miei mie tuo tua suo sua nostro nostra'.split(' '));
const STOPAFTER = /^(stasera|domani|dopo|dopodomani|appena|entro|subito|oggi|stanotte|piu|tra|fra|in|al|alla|quando|non|se|che|ok|grazie|e|ed|poi|anche)$/;

// ---------------------------------------------------------------------------------------------------------
// Basic predicates (public, compatible with earlier versions)

/** A question, also without the question mark («fammi sapere»). A «?» inside a link or a quote does not count. */
export const isQuestion = text => { const a = analyse(text); return a.plain.includes('?') || ASK_RE.test(a.plain); };

const planText = a => a.noNumbers;
/** A plan: a day or time, with either a precise time/date or a meeting word. Prices, versions and links are ignored. */
export const isPlan = text => { const t = planText(analyse(text)); return WHEN_RE.test(t) && (EXACT_RE.test(t) || MEET_RE.test(t)); };

/** Calling a plan off (or a participant saying they cannot), unless negated: «Non annulliamo la cena» is not. */
export const isCancel = text => { const t = analyse(text).plain; return (CANCEL_RE.test(t) && !negatedCancel(t)) || DECLINE_RE.test(t); };
const negatedCancel = t => /(^|[^a-z])(non|mai)\s+(si\s+)?(salta|saltiamo|annull\w*|disdic\w*|rimandiamo)/.test(t);

/** The friend's messages after your last word. */
export const sinceMyLast = (timeline, me) => { const out = []; for (let k = timeline.length - 1; k >= 0; k--) { if (timeline[k].from === me) break; out.unshift(timeline[k]); } return out; };

// ---------------------------------------------------------------------------------------------------------
// When: the day and time a plan means, read from the words and from the moment it was written.

const yearFor = (y, m, d, base) => { // a date without a year: this year, or next year if it is well past
  const di = dayIndex({ y, m, d }); return di < dayIndex(base) - 30 ? y + 1 : y;
};

/**
 * @returns {{ date: Date, hasTime: boolean, civil: {y,m,d,h,mi}, explicit: boolean, invalid?: boolean } | null}
 * null when nothing is said about time, or when a date is impossible (31/02): no date is invented then.
 */
let whenHint = null;
const WHEN_HINT = () => whenHint || (whenHint = new RegExp(`\\d|domani|oggi|stasera|stanotte|stamattina|stamani|weekend|fine settimana|mezzogiorno|mezzanotte|all una|${DAYS.join('|')}|${MONTHS.join('|')}|(alle|verso le|per le) (${NUMS.join('|')})`));
export function parseWhen(text, at, tz = deviceZone()) {
  const a = typeof text === 'string' ? analyse(text) : text;
  const t = planText(a);
  // Most messages name no day and no time: a quick superset test skips the rest (bench/run.mjs).
  if (!WHEN_HINT().test(t)) return null;
  const base = civilOf(new Date(at), tz); if (!base) return null;
  let day = null; let m; let invalid = false; let explicitDay = false;
  if ((m = t.match(/(^|[^0-9])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![0-9])/))) {
    const d = +m[2], mo = +m[3]; let y = m[4] ? (+m[4] < 100 ? 2000 + +m[4] : +m[4]) : null;
    if (y == null) y = validDate(base.y, mo, d) ? yearFor(base.y, mo, d, base) : base.y;
    if (validDate(y, mo, d)) day = { y, m: mo, d }; else invalid = true; explicitDay = true;
  } else if ((m = t.match(new RegExp(`(^|[^0-9])(\\d{1,2}) (${MONTHS.join('|')})(?: (\\d{4}))?`)))) {
    const d = +m[2], mo = MONTHS.indexOf(m[3]) + 1; let y = m[4] ? +m[4] : null;
    if (y == null) y = validDate(base.y, mo, d) ? yearFor(base.y, mo, d, base) : base.y;
    if (validDate(y, mo, d)) day = { y, m: mo, d }; else invalid = true; explicitDay = true;
  } else if (hasWord(t, 'dopodomani')) { day = addDays(base, 2); explicitDay = true; }
  else if (hasWord(t, 'domani')) { day = addDays(base, 1); explicitDay = true; }
  else if (/(^|[^a-z])(oggi|stasera|stanotte|stamattina|stamani)([^a-z]|$)/.test(t)) { day = { y: base.y, m: base.m, d: base.d }; explicitDay = true; }
  else if ((m = t.match(new RegExp(`(^|[^a-z])(${DAYS.join('|')})([^a-z]|$)`)))) { const add = (DAYS.indexOf(m[2]) - base.dow + 7) % 7 || 7; day = addDays(base, add); explicitDay = true; }
  else if (/(^|[^a-z])(weekend|fine settimana)([^a-z]|$)/.test(t)) { day = addDays(base, (6 - base.dow + 7) % 7); explicitDay = true; }
  if (invalid) return null; // never fall back to «today at that hour» on an impossible date

  let h = null, mi = 0, explicit = false, nextDay = false;
  if ((m = t.match(/(^|[^0-9.,])(\d{1,2})[:.](\d{2})(?![0-9])/)) && +m[2] < 24 && +m[3] < 60) {
    h = +m[2]; mi = +m[3]; explicit = h >= 13 || m[2].length === 2 && m[2][0] === '0' || h === 12;
  } else if ((m = t.match(/(^|[^a-z])(?:alle|per le|verso le|dalle|entro le|le) (\d{1,2})(?![0-9:.])/)) && +m[2] <= 24) {
    h = +m[2]; explicit = h >= 13;
    if (h === 24) { h = 0; nextDay = true; explicit = true; }
  } else if ((m = t.match(new RegExp(`(^|[^a-z])(?:alle|verso le|per le) (${NUMS.join('|')})([^a-z]|$)`)))) h = NUMS.indexOf(m[2]) + 1;
  else if (/(^|[^a-z])all una([^a-z]|$)/.test(t)) h = 1;
  else if (/(^|[^a-z])a mezzogiorno([^a-z]|$)/.test(t)) { h = 12; explicit = true; }
  else if (/(^|[^a-z])a mezzanotte([^a-z]|$)/.test(t)) { h = 0; explicit = true; nextDay = true; }
  if (!explicit && h != null && h >= 1 && h < 12) {
    // Explicit times first; the colloquial convention only for «alle 8», «alle otto», «8:30».
    if (MORNING_RE.test(t)) { /* as written */ }
    else if (/(^|[^a-z])(di sera|stasera|sera|stanotte|notte|pomeriggio|di pomeriggio)([^a-z]|$)/.test(t) || h <= 7 || EVENING_RE.test(t)) h += 12;
  }
  if (!day && h == null) return null;
  if (!day) {
    day = { y: base.y, m: base.m, d: base.d };
    // A time with no day is the next time that hour comes: «alle otto» written at 14:00 is 20:00.
    if (h != null && (h * 60 + mi) < (base.h * 60 + base.mi)) {
      if (!explicit && h < 12 && (h + 12) * 60 + mi >= base.h * 60 + base.mi) h += 12; else day = addDays(day, 1);
    }
  }
  if (nextDay) day = addDays(day, 1);
  const civil = { ...day, h: h ?? 0, mi: h == null ? 0 : mi };
  return { date: instantOf(civil, tz), hasTime: h != null, civil, explicit: explicit || explicitDay && h == null };
}

/** Compatible with earlier versions: { date, hasTime } (plus the civil fields), or null. */
export const whenOf = (text, at, tz) => parseWhen(text, at, tz);

/** «Oggi alle 20:00», «Domani», «Sab 28 dic alle 21:00», computed at the moment you look. */
export const whenLabel = (w, now = Date.now(), tz = deviceZone()) => {
  if (!w || !w.date || Number.isNaN(+w.date)) return '';
  const today = civilOf(now, tz); const c = w.civil && w.civil.y ? w.civil : civilOf(w.date, tz);
  const diff = dayIndex(c) - dayIndex(today);
  const dayTxt = diff === 0 ? 'Oggi' : diff === 1 ? 'Domani' : diff === 2 ? 'Dopodomani'
    : (s => s[0].toUpperCase() + s.slice(1))(new Date(w.date).toLocaleDateString('it-IT', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''));
  return w.hasTime ? `${dayTxt} alle ${String(c.h).padStart(2, '0')}:${String(c.mi).padStart(2, '0')}` : dayTxt;
};

// ---------------------------------------------------------------------------------------------------------
// Reading one message

// Per-text memo: analyse() returns the same object for the same text, so a judgment that depends only on the
// words is made once (a WeakMap: nothing is kept once the text is gone).
const byText = fn => { const m = new WeakMap(); return a => { let v = m.get(a); if (v === undefined) { v = fn(a); m.set(a, v); } return v; }; };

export const isYes = byText((a) => { const o = a.original.trim(); if (/[👍👌✅🤝]/u.test(o)) return true; if (/(^|[^\p{L}])sì([^\p{L}]|$)/u.test(o)) return true; const t = a.plain.trim(); return /^si([^a-z]|$)/.test(t) && !/^si\s+[a-z]{3,}/.test(t.replace(/^si[,!.]\s*/, '')) ? true : YES_RE.test(t.replace(/^si\s+[a-z]{3,}.*$/, '')); });
export const isNo = byText(a => NO_RE.test(a.plain) && !YES_RE.test(a.plain.replace(/(^|[^a-z])no([^a-z]|$)/g, ' ')));
export const isTentative = byText(a => TENTATIVE_RE.test(a.plain));
const isPhatic = byText(a => !a.hasLink && PHATIC_RE.test(a.plain.replace(/[^\p{L}\p{N}\p{Extended_Pictographic}\s!?.,]/gu, ' ').trim()));
const contentWords = s => new Set((fold(s).match(/[a-z]{4,}/g) || []).filter(w => !/^(sono|come|cosa|quando|dove|questo|questa|anche|ancora|allora|perche|molto|tutto|tutti|stasera|domani|oggi|ciao|grazie|fare|fatto|hai|ho|avete|abbiamo|puoi|mandarmi|mandi|giri|passi|essere|sei|siamo|vuoi|volete|tuoi|tue|mio|mia)$/.test(w)));
const stem = w => w.replace(/(i|e|a|o)$/, '');
const stemsMemo = new Map();
const stemsOf = str => { let v = stemsMemo.get(str); if (!v) { v = new Set([...contentWords(str)].map(stem)); if (stemsMemo.size > 4000) stemsMemo.clear(); stemsMemo.set(str, v); } return v; };
const sharesWord = (a, b) => { const B = stemsOf(b); for (const w of stemsOf(a)) if (B.has(w)) return true; return false; };
const hasTimeExpr = a => WHEN_RE.test(planText(a)) || /(^|[^a-z])(verso le|alle|le) \d{1,2}|(^|[^0-9])\d{1,2}[:.]\d{2}|tra \d+ (minuti|ore)|(^|[^a-z])(adesso|subito|tra poco|fra poco|in serata|in mattinata|nel pomeriggio)([^a-z]|$)/.test(planText(a));
const hasAmount = a => /\d/.test(a.plain);
const hasPlaceRef = a => a.hasLink || /📍/u.test(a.original) || /(^|[^\p{L}])(a|in|da|al|alla|presso|vicino a)\s+\p{Lu}/u.test(a.original) || /(^|[^a-z])(in centro|a casa|da me|da te|qui|li|la vicino)([^a-z]|$)/.test(a.plain);

/** Objects named after a verb: «il contratto e il listino» → contratto, listino. A pronoun gives none. */
function objectsAfter(rest) {
  if (!rest) return [];
  const out = [];
  for (const part of rest.split(/\s*(?:,|\be\b|\bed\b|\boppure\b|\bo\b)\s*/)) {
    const ws = part.split(/\s+/).filter(Boolean); const keep = [];
    for (const w of ws) { if (STOPAFTER.test(w) || /^\d/.test(w)) break; if (!ARTICLES.has(w) && w.length >= 2) keep.push(w.replace(/^l$/, '')); if (keep.length >= 2) break; }
    const head = keep.find(w => w.length >= 3);
    if (head) out.push(head);
  }
  return [...new Set(out)];
}

/** What a message from `me` delivers: files, photos, audio, links, places, discoveries. */
function deliveriesOf(x) {
  const out = [];
  if (x.kind === 'disc') { out.push({ cat: 'link', name: fold(x.t?.item?.title || x.t?.item_title || '') }); return out; }
  if (x.kind !== 'msg') return out;
  const m = x.m || {}; const a = x.a || analyse(m.body);
  const name = fold(m.file || m.file_name || String(m.file_path || '').split('/').pop() || '');
  if (m.file_path || m.file) {
    const ext = (name.match(/\.([a-z0-9]{2,5})$/) || [])[1] || '';
    out.push({ cat: /^(jpe?g|png|heic|webp|gif|mp4|mov)$/.test(ext) ? 'photo' : /^(m4a|mp3|wav|ogg|webm|aac)$/.test(ext) ? 'audio' : 'doc', name });
  }
  if (m.media_path) {
    const kind = m.media_kind || (/\.(m4a|mp3|wav|ogg|webm|aac)$/i.test(m.media_path) ? 'audio' : 'image');
    out.push({ cat: kind === 'audio' ? 'audio' : 'photo', name: fold(String(m.media_path).split('/').pop()) });
  }
  for (const l of a.links) out.push({ cat: 'link', name: fold(l) });
  if (/📍/u.test(a.original)) out.push({ cat: 'link', name: a.plain });
  if (/(\+?\d[\d\s]{7,}\d)/.test(a.original)) out.push({ cat: 'contact', name: '' });
  return out;
}
const accepts = (objCat, dCat) => objCat === dCat || (objCat === 'doc' && dCat === 'link');

/** Which open objects a delivery settles: by name first, then by kind when only one object could fit. */
function settle(objects, delivery) {
  if (!objects.length) return { all: true };
  const byName = objects.filter(o => delivery.name && delivery.name.includes(stem(o)));
  if (byName.length) return { done: byName };
  const fit = objects.filter(o => accepts(catOf(o), delivery.cat));
  if (fit.length === 1) return { done: fit };
  return fit.length > 1 ? { conflict: fit } : { done: [] };
}

function readPromise(clause) {
  // Someone else's words, a question, a negation, the past or a «maybe» are not a certain promise.
  if (/\?\s*$/.test(clause) || NEGATION.test(clause) || UNCERTAIN.test(clause)) return null;
  let m;
  if ((m = clause.match(PROMISE_SEND))) { if (PAST.test(clause)) return null; return { kind: 'send', objects: objectsAfter((m[1] ?? m[2] ?? '').trim()) }; }
  if (PROMISE_INFORM.test(clause)) return { kind: 'inform', objects: [] };
  if (PROMISE_CALL.test(clause)) return { kind: 'call', objects: [] };
  if (PROMISE_ACT.test(clause)) return { kind: 'act', objects: [] };
  return null;
}
/** A certain promise in this text (no negation, no question, no «se riesco», not quoted, not in the past). */
export const isPromise = text => clauses(analyse(text).plain).some(c => readPromise(c));

function readQuestions(a) {
  const out = [];
  const parts = clauses(a.plain);
  parts.forEach((c, idx) => {
    const asked = /\?\s*$/.test(c) || ASK_RE.test(c);
    const req = c.match(REQUEST_RE);
    if (!asked && !req) return;
    if (req && !NEGATION.test(c)) out.push({ kind: 'request', objects: objectsAfter((req[1] || '').replace(/\?.*$/, '').trim()), text: c, part: idx });
    else if (WH_TIME.test(c)) out.push({ kind: 'time', text: c, part: idx });
    else if (WH_AMOUNT.test(c)) out.push({ kind: 'amount', text: c, part: idx });
    else if (WH_PLACE.test(c)) out.push({ kind: 'place', text: c, part: idx });
    else if (WH_OTHER.test(c) && !/^(come|che)\s+(stai|va|state)/.test(c)) out.push({ kind: 'other', text: c, part: idx });
    else out.push({ kind: 'yesno', text: c, part: idx });
  });
  return out;
}

/** How well a reply fits a question: 2 strong, 1 weak, 0 not at all. */
const LATER = /(^|[^a-z])(dopo|poi|piu tardi|ci penso|vediamo|ti (?:dico|faccio sapere|aggiorno|rispondo|scrivo)|fammi (?:pensare|vedere|controllare)|controllo|un attimo)([^a-z]|$)/;
function fit(q, a, deliveries) {
  if (isPhatic(a) && !isYes(a)) return 0;
  const onlyQuestion = a.plain.trim().endsWith('?') && !isYes(a) && !NO_RE.test(a.plain);
  if (onlyQuestion) return 0;
  const overlap = sharesWord(q.text, a.plain);
  switch (q.kind) {
    case 'request': {
      if (deliveries.length && (!q.objects.length || deliveries.some(d => settle(q.objects, d).done?.length || settle(q.objects, d).all))) return 2;
      if (isNo(a)) return 2;
      if (isYes(a) || readPromiseIn(a)) return 2;
      return 0;
    }
    case 'time': return hasTimeExpr(a) ? 2 : (isNo(a) ? 1 : 0);
    case 'amount': return hasAmount(a) ? 2 : 0;
    case 'place': return hasPlaceRef(a) ? 2 : (overlap ? 1 : 0);
    case 'other': return overlap ? 2 : (a.plain.split(/\s+/).length >= 3 ? 1 : 0);
    default: // yes/no
      if (isTentative(a) && !/(^|[^a-z])(si|confermo|certo)([^a-z]|$)/.test(a.plain) && !/sì/.test(a.original)) return 0;
      if (isYes(a) || isNo(a)) return 2;
      if (overlap || hasTimeExpr(a)) return 1;
      return 0;
  }
}
const readPromiseIn = a => clauses(a.plain).map(readPromise).find(Boolean) || null;

// ---------------------------------------------------------------------------------------------------------
// The whole conversation

// One reading per text. analyse() returns the same object for the same text, so what depends only on the
// words is worked out once (a WeakMap: nothing kept once the text is gone). The date also depends on when
// it was written and the zone, so it is kept per text, minute and zone. Callers never modify these results.
const readingOf = byText(a => ({
  promises: clauses(a.plain).map(readPromise).filter(Boolean),
  questions: readQuestions(a),
  acts: activitiesOf(a.plain),
  planish: isPlan(a.original),
  cancel: CANCEL_RE.test(a.plain) && !negatedCancel(a.plain),
  modify: MODIFY_RE.test(a.plain),
}));
const whenMemo = new WeakMap();
const whenAt = (a, at, tz) => {
  let m = whenMemo.get(a); if (!m) { m = new Map(); whenMemo.set(a, m); }
  const k = `${tz}|${Math.floor(at / 6e4)}`; // at: milliseconds
  if (!m.has(k)) { if (m.size > 64) m.clear(); m.set(k, parseWhen(a, at, tz)); }
  return m.get(k);
};

const idOf = x => String(x.m?.id ?? x.t?.id ?? x.a?.id ?? x.id ?? `${x.kind}:${x.at}:${x.from}:${fold(x.m?.body || '').slice(0, 40)}`);
/** One element per id (a message re-sent or edited keeps its last version), in time order; ties broken by id. */
export function normalise(timeline) {
  const byId = new Map();
  for (const x of timeline || []) { if (!x) continue; const id = `${x.kind}:${idOf(x)}`; const prev = byId.get(id); if (!prev || String(x.m?.edited_at || x.at || '') >= String(prev.m?.edited_at || prev.at || '')) byId.set(id, x); }
  return [...byId.values()].map(x => ({ ...x, id: idOf(x), t0: +new Date(x.at) }))
    .filter(x => Number.isFinite(x.t0))
    .sort((p, q) => p.t0 - q.t0 || (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
}

const activitiesOf = plain => [...new Set(ACTIVITIES.filter(w => hasWord(plain, w)).map(w => ACT_CANON[w] || w))];

/**
 * Reads a conversation (1:1 or a group) into commitments.
 * @param timeline [{ kind: 'msg'|'disc'|'ask', from, at, m?: { id, body, file_path, media_path, media_kind, reply_to } }]
 * @param me the owner's id
 * @param opts { now, tz, promiseDays = 3, planDays = 4, searchDays = 30, legacyThanks = false }
 * @returns { questions, promises, plans, all } — the first three hold what is open for `me`, in order.
 */
export function analyzeChat(timeline, me, { now = Date.now(), tz = deviceZone(), promiseDays = 3, planDays = 4, searchDays = 30, legacyThanks = false } = {}) {
  const tl = normalise(timeline);
  const questions = []; const promises = []; const plans = [];
  for (const x of tl) {
    // Forwarded: someone else's words. It can deliver what you promised, it never makes a promise, a question or a plan.
    const a = x.kind === 'msg' && !x.m?.forwarded ? analyse(x.m?.body) : null;
    x.a = a;
    const mine = x.from === me;
    const del = mine ? deliveriesOf(x) : [];

    // 1. Answers: replies by me to open questions of others (a group: anyone but the asker can answer only for themselves).
    if (mine && x.kind !== 'ask') {
      const open = questions.filter(q => q.state === 'open' && q.at < x.t0);
      const ref = x.m?.reply_to ? open.filter(q => q.msgId === String(x.m.reply_to)) : open;
      if (ref.length) {
        let scored = ref.map(q => ({ q, s: a ? fit(q, a, del) : (del.length && q.kind === 'request' ? 2 : 0) })).filter(z => z.s > 0);
        // «Rispondi» on that very message: it says which question it answers. Only putting it off («dopo ti dico»),
        // another question, or words where a thing was asked for, leave it open.
        if (!scored.length && x.m?.reply_to && a && !a.plain.trim().endsWith('?') && !readPromiseIn(a) && !UNCERTAIN.test(a.plain) && !LATER.test(a.plain)) scored = ref.filter(q => q.kind !== 'request').map(q => ({ q, s: 1 }));
        const best = Math.max(0, ...scored.map(z => z.s));
        const top = scored.filter(z => z.s === best);
        if (top.length === 1 || (x.m?.reply_to && top.length)) {
          const q = top[0].q;
          if (q.kind === 'request' && a && (isYes(a) || readPromiseIn(a)) && !del.length) {
            q.state = 'resolved'; q.rule = 'accepted-request';
            // «Sì, te lo mando dopo»: the request becomes your promise, with its object.
            promises.push({ id: `promise:${x.id}`, type: 'promise', kind: 'send', from: me, msgId: x.id, msg: x, at: x.t0, objects: q.objects.slice(), remaining: q.objects.slice(), state: 'open', rule: 'from-request', sig: x.id });
          } else { q.state = 'resolved'; q.rule = `answer-${q.kind}`; q.by = x.id; }
        } else if (top.length > 1) {
          // Two questions fit equally: do not guess, close neither.
          top.forEach(z => { z.q.conflict = (z.q.conflict || 0) + 1; });
        }
      }
    }

    // 2. Deliveries settle my promises.
    if (mine && del.length) {
      for (const p of promises.filter(p => p.state === 'open' && p.at < x.t0 && p.kind !== 'call')) {
        for (const d of del) {
          if (p.kind !== 'send') { if (p.kind === 'act' || p.kind === 'inform') { p.state = 'fulfilled'; p.rule = 'delivered'; } break; }
          const r = settle(p.remaining, d);
          if (r.all) p.remaining = [];
          else if (r.done?.length) p.remaining = p.remaining.filter(o => !r.done.includes(o));
          else if (r.conflict) p.conflict = (p.conflict || 0) + 1;
          if (!p.remaining.length) { p.state = 'fulfilled'; p.rule = 'delivered'; p.by = x.id; break; }
        }
      }
    }
    if (mine && a && !del.length) {
      for (const p of promises.filter(p => p.state === 'open' && p.at < x.t0)) {
        if (p.kind === 'inform' && !isPhatic(a) && !readPromiseIn(a) && a.plain.split(/\s+/).length >= 2) { p.state = 'fulfilled'; p.rule = 'informed'; p.by = x.id; }
        if (p.kind === 'act' && DONE_RE.test(a.plain)) { p.state = 'fulfilled'; p.rule = 'done'; p.by = x.id; }
      }
    }
    // The friend confirms receipt («ricevuto», «arrivato»); thanks in advance do not count.
    if (!mine && a) {
      const receipt = RECEIPT_RE.test(a.plain) || (legacyThanks && /(^|[^a-z])(grazie|perfetto|top|gentilissim\w*)([^a-z]|$)/.test(a.plain));
      if (receipt && !ADVANCE_RE.test(a.plain)) promises.filter(p => p.state === 'open' && p.at < x.t0).forEach(p => { p.state = 'fulfilled'; p.rule = legacyThanks ? 'thanked' : 'receipt'; p.by = x.id; });
    }

    if (!a) continue;
    // 3. New promises (mine) and questions (theirs).
    if (mine) {
      for (const pr of readingOf(a).promises) {
        // «Sì, te lo mando»: a pronoun takes its object from the request it answers.
        let objects = pr.objects;
        if (!objects.length) { const req = questions.filter(q => q.kind === 'request' && q.rule === 'accepted-request' && q.state === 'resolved').pop(); if (req && promises.some(p => p.msgId === x.id)) continue; }
        if (promises.some(p => p.msgId === x.id)) continue;
        promises.push({ id: `promise:${x.id}`, type: 'promise', kind: pr.kind, from: me, msgId: x.id, msg: x, at: x.t0, objects, remaining: objects.slice(), state: 'open', rule: `promise-${pr.kind}`, sig: x.id });
      }
    } else if (x.kind === 'msg') {
      readingOf(a).questions.forEach((q, i) => questions.push({ id: `question:${x.id}:${i}`, type: 'question', kind: q.kind, from: x.from, msgId: x.id, msg: x, at: x.t0, objects: q.objects || [], text: q.text, state: 'open', rule: `ask-${q.kind}`, sig: x.id }));
    }

    // 4. Plans: proposal, acceptance, change, cancellation, decline.
    const active = plans.filter(p => p.state === 'active');
    const rd = readingOf(a);
    const acts = rd.acts;
    // A cancel that names an activity («salta il tennis») only reaches a plan with that activity; without one, the latest plan.
    const target = () => (acts.length ? active.filter(p => p.activities.some(w => acts.includes(w))).pop() || null : active.slice().sort((p, q) => p.touched - q.touched).pop());
    const cancel = rd.cancel;
    const w = whenAt(a, x.t0, tz);
    const planish = rd.planish;
    const answering = questions.some(q => q.by === x.id && (q.kind === 'time' || q.kind === 'amount' || q.kind === 'place'));
    if (cancel && active.length && !(rd.modify && w)) {
      const p = target(); if (p) { p.state = 'cancelled'; p.rule = 'cancelled'; p.by = x.id; p.touched = x.t0; }
      continue;
    }
    if (active.length && rd.modify && (w || /(^|[^a-z])alle\s/.test(planText(a)))) {
      const p = target();
      if (p) {
        // Only the fields the message corrects: a new time keeps the day, a new day keeps the time.
        const prev = p.when; const nw = w;
        if (nw && prev && prev.civil) {
          const saysDay = /(^|[^a-z])(oggi|stasera|domani|dopodomani|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica|weekend|\d{1,2}\/\d{1,2}|\d{1,2} (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre))([^a-z]|$)/.test(planText(a));
          const civil = { ...(saysDay ? nw.civil : prev.civil) };
          if (nw.hasTime) { civil.h = nw.civil.h; civil.mi = nw.civil.mi; } else if (prev.hasTime) { civil.h = prev.civil.h; civil.mi = prev.civil.mi; }
          p.when = { date: instantOf(civil, tz), hasTime: nw.hasTime || prev.hasTime, civil };
        } else if (nw) p.when = nw;
        p.accepted = new Set([x.from]); p.tentative = new Set(); p.declined = new Set(); // a changed plan needs a new yes
        p.history.push({ by: x.id, rule: 'modified' }); p.touched = x.t0; p.sig = `${p.msgId}@${p.when ? +p.when.date : 'x'}`;
        continue;
      }
    }
    if (planish && !answering && !(active.length && !acts.length && !MEET_RE.test(planText(a)) && (isYes(a) || isNo(a)))) {
      const invalidDate = !w && /(^|[^0-9])\d{1,2}\/\d{1,2}|\d{1,2} (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)/.test(planText(a));
      plans.push({ id: `plan:${x.id}`, type: 'plan', from: x.from, msgId: x.id, msg: x, at: x.t0, touched: x.t0, activities: acts, when: w, invalidDate, accepted: new Set([x.from]), tentative: new Set(), declined: new Set(), state: 'active', rule: 'proposed', history: [], sig: `${x.id}@${w ? +w.date : 'x'}` });
      continue;
    }
    // Answers to a plan: yes, maybe, no (no from the proposer calls it off).
    if (active.length) {
      const p = target(); if (!p) continue;
      if (DECLINE_RE.test(a.plain) || (isNo(a) && !isYes(a))) {
        if (x.from === p.from) { p.state = 'cancelled'; p.rule = 'withdrawn'; } else { p.declined.add(x.from); p.accepted.delete(x.from); p.tentative.delete(x.from); if (x.from === me) { p.state = 'declined'; p.rule = 'declined-by-me'; } else if (!isGroupish(tl, me)) { p.state = 'declined'; p.rule = 'declined-by-them'; } }
        p.touched = x.t0;
      } else if (isYes(a) && !(isTentative(a) && !/(^|[^a-z])(si|confermo|certo)([^a-z]|$)/.test(a.plain) && !/sì/.test(a.original))) { p.accepted.add(x.from); p.tentative.delete(x.from); p.touched = x.t0; }
      else if (isTentative(a)) { p.tentative.add(x.from); p.touched = x.t0; }
    }
  }

  // Deadlines, at the moment you look.
  const endOfDay = c => instantOf(addDays(c, 1), tz).getTime() - 1;
  for (const p of promises) if (p.state === 'open' && now - p.at > promiseDays * 864e5) { p.state = 'expired'; p.rule = 'expired'; }
  for (const p of plans) {
    if (p.state !== 'active') continue;
    if (now - p.at > searchDays * 864e5) { p.state = 'expired'; p.rule = 'too-old'; continue; }
    const end = p.when ? (p.when.hasTime ? +p.when.date + 3 * 3600e3 : endOfDay(p.when.civil)) : p.at + planDays * 864e5;
    if (end < now) { p.state = 'expired'; p.rule = p.when ? 'past' : 'stale'; }
  }
  const openQ = questions.filter(q => q.state === 'open' && q.from !== me).sort((p, q) => q.at - p.at || (q.id < p.id ? -1 : 1));
  const openP = promises.filter(p => p.state === 'open').sort((p, q) => q.at - p.at || (q.id < p.id ? -1 : 1));
  const visible = plans.filter(p => p.state === 'active')
    .sort((p, q) => (p.when ? +p.when.date : Infinity) - (q.when ? +q.when.date : Infinity) || q.touched - p.touched);
  return { questions: openQ, promises: openP, plans: visible, all: [...questions, ...promises, ...plans].sort((p, q) => p.at - q.at || (p.id < q.id ? -1 : 1)) };
}
const isGroupish = (tl, me) => new Set(tl.map(x => x.from).filter(f => f !== me)).size > 1;

// ---------------------------------------------------------------------------------------------------------
// Compatible entry points (same names and arguments as before)

/** The latest question still waiting for an answer that fits it, as its timeline element. */
export const openQuestion = (timeline, me, opts = {}) => analyzeChat(timeline, me, opts).questions[0]?.msg || null;

/** The plan to remember: the next one still ahead and not called off or declined. */
export const latestPlan = (timeline, now = Date.now(), days = 4, opts = {}) => {
  const p = analyzeChat(timeline, opts.me ?? Symbol('nobody'), { now, planDays: days, ...opts }).plans[0];
  return p ? { ...p.msg, when: p.when, plan: p } : null;
};

/** What you promised and have not done yet, as its timeline element. */
export const openPromise = (timeline, me, now = Date.now(), days = 3, opts = {}) => analyzeChat(timeline, me, { now, promiseDays: days, ...opts }).promises[0]?.msg || null;

// How long «Da fare» remembers what has no date of its own. A dated plan stays until its day is over; the rest until
// it is done, ticked, or this old: a promise is still a promise after a weekend.
export const KEEP = { promiseDays: 14, planDays: 10, searchDays: 400, rowDays: 30 };

// ---------------------------------------------------------------------------------------------------------
// The rows

/**
 * Drops what you ticked (until it changes) or what went stale; one row per person or space, the most urgent
 * leads, the rest ride along as «+N». Duplicates (same key) and hidden rows are removed before counting.
 * A row may carry `legacyKey`/`legacySig` so ticks saved by earlier versions still hold.
 */
export const groupTodos = (out, done = {}, now = Date.now(), maxDays = 10) => {
  const seen = new Set();
  const open = out.filter(o => {
    if (seen.has(o.key)) return false; seen.add(o.key);
    if (done[o.key] && done[o.key].sig === String(o.sig ?? o.at ?? '')) return false;
    if (o.legacyKey && done[o.legacyKey] && done[o.legacyKey].sig === String(o.legacySig ?? '')) return false;
    return o.keep || !o.at || now - new Date(o.at) < maxDays * 864e5;
  }).sort((a, b) => b.pri - a.pri || String(b.at || '').localeCompare(String(a.at || '')) || String(a.key).localeCompare(String(b.key)));
  const lead = new Map();
  open.forEach(o => { const who = o.p ? 'p' + o.p.id : o.space ? 'w' + o.space.id : 'k' + o.key; const l = lead.get(who); if (l) l.more.push(o); else lead.set(who, { ...o, more: [] }); });
  return [...lead.values()];
};

// ---------------------------------------------------------------------------------------------------------
// From commitments to rows (used by the app; pure so the windows can be tested with a fake clock)

const clipText = t => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > 70 ? x.slice(0, 68) + '…' : x; };
export const SOON_MS = 36 * 3600e3;
export const TRIP_DAYS = 14;

/**
 * Rows for one person's chat. `analysis` comes from analyzeChat; `fresh` is the number of unread messages,
 * `lastFresh` the latest unread message (timeline element), `unseen` the discoveries they sent you that you
 * have not opened, `trip` their whereabouts. Returns rows without actions; the app adds them by `kind`.
 */
export function todoRows({ analysis, person, name = '', fresh = 0, lastFresh = null, unseen = [], trip = null, now = Date.now(), tz = deviceZone() }) {
  const out = []; const p = person; const pid = p?.id;
  const q = analysis?.questions?.[0];
  if (q) out.push({ key: q.id, legacyKey: 'q' + pid, legacySig: q.msg.at, kind: 'reply', p, title: `${name} aspetta una risposta`, sub: `«${clipText(q.msg.m?.body)}»`, act: 'Rispondi', pri: 4 + (fresh ? 0.5 : 0), at: q.msg.at, sig: q.sig, more: analysis.questions.length - 1 });
  else if (fresh && lastFresh) out.push({ key: 'n:' + (lastFresh.m?.id ?? lastFresh.at), legacyKey: 'n' + pid, legacySig: lastFresh.at, kind: 'new', p, title: `${name} ti ha scritto`, sub: `«${clipText(lastFresh.m?.body)}»`, act: 'Leggi', pri: 3, at: lastFresh.at, sig: String(lastFresh.m?.id ?? lastFresh.at) });
  if (unseen.length) { const t = unseen[unseen.length - 1]; out.push({ key: 's' + pid, kind: 'disc', p, title: unseen.length > 1 ? `${name} ti ha mandato ${unseen.length} scoperte` : `${name} ti ha mandato una scoperta`, sub: `«${clipText(t.item?.title || t.item_title || 'una scoperta')}»`, act: 'Vedi', pri: 3.2, at: t.created_at, sig: String(t.created_at ?? '') }); }
  const plan = analysis?.plans?.[0];
  if (plan) {
    const lbl = whenLabel(plan.when, now, tz); const soon = !!plan.when && +plan.when.date - now <= SOON_MS;
    out.push({ key: plan.id, legacyKey: 'd' + pid, legacySig: plan.msg.at, kind: 'date', p, title: lbl ? `${lbl} con ${name}` : `Appuntamento con ${name}`, sub: `«${clipText(plan.msg.m?.body)}»`, act: 'Apri', pri: soon ? 4.2 : 3.5, at: plan.msg.at, sig: plan.sig, keep: true });
  }
  const pr = analysis?.promises?.[0];
  if (pr) out.push({ key: pr.id, legacyKey: 'pr' + pid, legacySig: pr.msg.at, kind: 'promise', p, title: `Hai promesso a ${name}`, sub: `«${clipText(pr.msg.m?.body)}»${pr.remaining?.length && pr.remaining.length < pr.objects.length ? ` · manca: ${pr.remaining.join(', ')}` : ''}`, act: 'Fallo', pri: 3.6, at: pr.msg.at, sig: pr.sig });
  if (trip && trip.mode === 'going' && (!trip.starts_on || new Date(trip.starts_on) - now < TRIP_DAYS * 864e5)) out.push({ key: 'g' + pid, kind: 'trip', p, title: `${name} va a ${trip.place}`, sub: 'Consiglia un posto da non perdere', act: 'Consiglia', pri: 2, at: trip.updated_at || '', keep: true, sig: String(trip.updated_at || trip.place) });
  return out;
}

/** Unread messages from others after you read the chat: reading is not resolving, and a resolved item can stay unread. */
export const unreadCount = (timeline, me, readAt) => normalise(timeline).filter(x => x.kind === 'msg' && x.from !== me && (!readAt || x.t0 > +new Date(readAt))).length;

/**
 * One analysis per chat, recomputed only when that chat changes (length, last element, an edit) or the minute
 * moves on: the result is always the same as a fresh analyzeChat (checked by X02).
 */
export function makeChatMemo(limit = 500) {
  const cache = new Map();
  // Fingerprint of a chat: one hash per element, kept per message object (rows stay the same objects across
  // renders, the wrappers around them do not), combined in order. Re-checked against the fields it covers.
  const elHash = new WeakMap();
  const hashStr = (str, h = 5381) => { for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return h; };
  const hashOf = x => {
    const m = x?.m; const at = x?.at ?? ''; const kind = x?.kind ?? ''; const from = x?.from ?? '';
    if (m && typeof m === 'object') {
      const c = elHash.get(m);
      if (c && c.id === m.id && c.edited === m.edited_at && c.body === m.body && c.at === at && c.kind === kind && c.from === from) return c.h;
      const h = hashStr(`${kind}|${from}|${m.id ?? ''}|${m.edited_at ?? ''}|${m.body ?? ''}|${at}`);
      elHash.set(m, { id: m.id, edited: m.edited_at, body: m.body, at, kind, from, h }); return h;
    }
    return hashStr(`${kind}|${from}|${x?.t?.id ?? x?.a?.id ?? x?.id ?? ''}|${at}`);
  };
  const sigOf = (tl, me, now) => { let h = 5381; for (const x of tl) h = (Math.imul(h, 31) ^ hashOf(x)) | 0; const last = tl[tl.length - 1]; return `${me}|${tl.length}|${last?.m?.id ?? last?.at ?? ''}|${h}|${Math.floor(now / 60e3)}`; };
  return (id, tl, me, now, opts = {}) => {
    const sig = sigOf(tl, me, now); const hit = cache.get(id);
    if (hit && hit.sig === sig) return hit.r;
    const r = analyzeChat(tl, me, { now: Math.floor(now / 60e3) * 60e3, ...opts });
    if (cache.size >= limit) cache.clear();
    cache.set(id, { sig, r }); return r;
  };
}
