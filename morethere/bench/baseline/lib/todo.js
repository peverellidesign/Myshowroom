// «Da fare»: what the conversations leave for you to do. Pure functions, no AI, tested in tests/todo.test.mjs.

const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Links say nothing about a question or a plan: «?q=…» in a URL is not a question.
const plain = s => fold(s).replace(/https?:\/\/\S+|www\.\S+|\S+\.(com|it|org|net|app|io)\S*/g, ' ');

// A question, also when the question mark is missing: «fammi sapere», «che ne dici», «ci stai»…
const ASK_RE = /\?|(^|[^a-z])(fammi sapere|fammelo sapere|mi fai sapere|fatemi sapere|che ne dici|che ne pensi|cosa ne pensi|ci stai|ti va|vi va|mi dici|dimmi tu|confermi|rispondimi|mi rispondi|puoi dirmi|sai dirmi)([^a-z]|$)/;
export const isQuestion = text => ASK_RE.test(plain(text));

// When: a day, a time, a date.
export const WHEN_RE = /(^|[^a-z])(oggi|stasera|stanotte|domani|dopodomani|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica|weekend|fine settimana|alle \d{1,2}([:.]\d{2})?|alle (una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici)|\d{1,2}\/\d{1,2}|\d{1,2} (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre))([^a-z]|$)/;
// A precise time or date is a plan on its own; a bare «oggi» needs a meeting word next to it.
const EXACT_RE = /(^|[^a-z])(alle \d{1,2}([:.]\d{2})?|alle (una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici)|\d{1,2}[:.]\d{2}|\d{1,2}\/\d{1,2}|\d{1,2} (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre))([^a-z]|$)/;
const MEET_RE = /(^|[^a-z])(ci vediamo|vediamoci|ci becchiamo|ci troviamo|troviamoci|ci sentiamo|sentiamoci|appuntamento|incontr\w*|prenot\w*|cena|cenetta|pranzo|colazione|aperitivo|aperi|spritz|caffe|drink|birra|cinema|concerto|mostra|partita|festa|serata|uscita|usciamo|uscire|andiamo|venite|vieni|vengo|passo da|passi da|ti passo a prendere|ti aspetto|vi aspetto|ci sei|ci state|ci stai|riunione|call|meeting)([^a-z]|$)/;
export const isPlan = text => { const t = plain(text); return WHEN_RE.test(t) && (EXACT_RE.test(t) || MEET_RE.test(t)); };

// The friend's messages after your last word: what is still waiting for you.
export const sinceMyLast = (timeline, me) => { const out = []; for (let k = timeline.length - 1; k >= 0; k--) { if (timeline[k].from === me) break; out.unshift(timeline[k]); } return out; };
// The question still open: the latest one among the messages after your last word.
export const openQuestion = (timeline, me) => [...sinceMyLast(timeline, me)].reverse().find(x => x.kind === 'msg' && isQuestion(x.m?.body)) || null;
// The latest plan in the last `days` days, by either of you.
// A plan that is called off after it was made does not stay.
const CANCEL_RE = /(^|[^a-z])(salta|saltiamo|annull\w*|rimand\w*|disdic\w*|disdett\w*|non riesco|non ce la faccio|non posso piu|non vengo|non veniamo|niente da fare|lasciamo perdere|facciamo un'altra volta|un'altra volta|spostiamo)([^a-z]|$)/;
export const isCancel = text => CANCEL_RE.test(plain(text));

const DAYS = ['domenica', 'lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const WORDS = ['una', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici'];
const EVENING_RE = /(^|[^a-z])(stasera|sera|stanotte|cena|cenetta|aperitivo|aperi|spritz|drink|birra|cinema|concerto|festa|serata|partita)([^a-z]|$)/;
// When a plan happens, read from the words and from the day it was written: «domani alle 8» on Monday is Tuesday at 20:00 if it is a dinner.
export const whenOf = (text, at) => {
  const t = plain(text); const base = new Date(at); if (isNaN(base)) return null;
  const day = new Date(base.getFullYear(), base.getMonth(), base.getDate()); let found = false; let m;
  if ((m = t.match(/(^|[^0-9])(\d{1,2})\/(\d{1,2})(\/\d{2,4})?([^0-9]|$)/))) { const d = new Date(day.getFullYear(), +m[3] - 1, +m[2]); if (d < day - 864e5 * 30) d.setFullYear(d.getFullYear() + 1); day.setTime(d); found = true; }
  else if ((m = t.match(new RegExp(`(^|[^0-9])(\\d{1,2}) (${MONTHS.join('|')})`)))) { const d = new Date(day.getFullYear(), MONTHS.indexOf(m[3]), +m[2]); if (d < day - 864e5 * 30) d.setFullYear(d.getFullYear() + 1); day.setTime(d); found = true; }
  else if (/(^|[^a-z])dopodomani([^a-z]|$)/.test(t)) { day.setDate(day.getDate() + 2); found = true; }
  else if (/(^|[^a-z])domani([^a-z]|$)/.test(t)) { day.setDate(day.getDate() + 1); found = true; }
  else if (/(^|[^a-z])(oggi|stasera|stanotte|stamattina|oggi pomeriggio)([^a-z]|$)/.test(t)) found = true;
  else if ((m = t.match(new RegExp(`(^|[^a-z])(${DAYS.join('|')})([^a-z]|$)`)))) { const add = (DAYS.indexOf(m[2]) - day.getDay() + 7) % 7 || 7; day.setDate(day.getDate() + add); found = true; }
  else if (/(^|[^a-z])(weekend|fine settimana)([^a-z]|$)/.test(t)) { const add = (6 - day.getDay() + 7) % 7; day.setDate(day.getDate() + add); found = true; }
  let h = null, min = 0;
  if ((m = t.match(/(^|[^0-9])(\d{1,2})[:.](\d{2})([^0-9]|$)/)) && +m[2] < 24 && +m[3] < 60) { h = +m[2]; min = +m[3]; }
  else if ((m = t.match(/alle (\d{1,2})([^0-9:.]|$)/)) && +m[1] < 24) h = +m[1];
  else if ((m = t.match(new RegExp(`alle (${WORDS.join('|')})([^a-z]|$)`)))) h = WORDS.indexOf(m[1]) + 1;
  else if (/(^|[^a-z])all'una([^a-z]|$)/.test(t)) h = 13;
  if (h != null && h < 12 && !/(di mattina|del mattino|stamattina)/.test(t) && (h <= 7 || EVENING_RE.test(t))) h += 12;
  if (!found && h == null) return null;
  if (h != null) day.setHours(h, min);
  // A time with no day is the next time that hour comes: «alle otto» written at 14:00 is 20:00.
  if (!found && h != null && day < base) { if (h < 12) day.setHours(h + 12, min); if (day < base) day.setDate(day.getDate() + 1); }
  return { date: day, hasTime: h != null };
};
// «Oggi alle 20:00», «Domani», «Sab 28 dic alle 21:00».
export const whenLabel = (w, now = Date.now()) => {
  if (!w) return '';
  const d0 = new Date(now); d0.setHours(0, 0, 0, 0); const d = new Date(w.date); d.setHours(0, 0, 0, 0);
  const diff = Math.round((d - d0) / 864e5);
  const dayTxt = diff === 0 ? 'Oggi' : diff === 1 ? 'Domani' : diff === 2 ? 'Dopodomani'
    : (s => s[0].toUpperCase() + s.slice(1))(new Date(w.date).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''));
  return w.hasTime ? `${dayTxt} alle ${String(w.date.getHours()).padStart(2, '0')}:${String(w.date.getMinutes()).padStart(2, '0')}` : dayTxt;
};
// The plan to remember: the latest one that is still ahead and not called off. A plan with a date stays until that day is over;
// one without a readable date, for `days` days.
export const latestPlan = (timeline, now = Date.now(), days = 4) => {
  for (let k = timeline.length - 1; k >= 0; k--) {
    const x = timeline[k]; if (x.kind !== 'msg' || !isPlan(x.m?.body)) continue;
    if (now - new Date(x.at) > 30 * 864e5) return null;
    if (timeline.slice(k + 1).some(y => y.kind === 'msg' && isCancel(y.m?.body))) return null;
    const w = whenOf(x.m.body, x.at);
    if (w) { const end = new Date(w.date); if (w.hasTime) end.setTime(end.getTime() + 3 * 3600e3); else end.setHours(23, 59, 59); if (end < now) continue; return { ...x, when: w }; }
    if (now - new Date(x.at) < days * 864e5) return { ...x, when: null };
  }
  return null;
};

// What you promised: «ti mando il link», «ti faccio sapere», «prenoto io». It stays until you send something after it
// (a discovery, a photo, a link), the friend thanks you, or `days` pass.
const PROMISE_RE = /(^|[^a-z])(ti (mando|invio|giro|passo|faccio sapere|scrivo|chiamo|richiamo|dico|aggiorno)|te (lo|la|li|le) (mando|giro|passo|invio)|vi (mando|giro|faccio sapere|scrivo|aggiorno)|ve (lo|la) (mando|giro)|ci penso io|me ne occupo|prenoto io|lo prenoto|la prenoto|ti prenoto|chiamo io|ti cerco|ti trovo)([^a-z]|$)/;
const THANKS_RE = /(^|[^a-z])(grazie|grazi|thanks|perfetto|ricevut\w*|top|gentilissim\w*)([^a-z]|$)/;
export const isPromise = text => PROMISE_RE.test(plain(text));
export const openPromise = (timeline, me, now = Date.now(), days = 3) => {
  for (let k = timeline.length - 1; k >= 0; k--) {
    const x = timeline[k]; if (now - new Date(x.at) > days * 864e5) return null;
    if (x.from !== me || x.kind !== 'msg' || !isPromise(x.m?.body)) continue;
    const later = timeline.slice(k + 1);
    const kept = later.some(y => y.from === me && (y.kind !== 'msg' || y.m?.media_path || y.m?.file_path || /https?:\/\//.test(y.m?.body || '')))
      || later.some(y => y.from !== me && y.kind === 'msg' && THANKS_RE.test(fold(y.m?.body)));
    return kept ? null : x;
  }
  return null;
};

// Drop what you ticked (until it changes) or what went stale; one row per person or space, the most urgent leads, the rest ride along as «+N».
export const groupTodos = (out, done = {}, now = Date.now(), maxDays = 10) => {
  const open = out.filter(o => done[o.key]?.sig !== String(o.sig ?? o.at ?? '') && (o.keep || !o.at || now - new Date(o.at) < maxDays * 864e5))
    .sort((a, b) => b.pri - a.pri || String(b.at || '').localeCompare(String(a.at || '')));
  const lead = new Map();
  open.forEach(o => { const who = o.p ? 'p' + o.p.id : o.space ? 'w' + o.space.id : 'k' + o.key; const l = lead.get(who); if (l) l.more.push(o); else lead.set(who, { ...o, more: [] }); });
  return [...lead.values()];
};
