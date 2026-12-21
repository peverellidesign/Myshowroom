// «Da fare»: what the conversations leave for you to do. Pure functions, no AI, tested in tests/todo.test.mjs.

const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// A question, also when the question mark is missing: «fammi sapere», «che ne dici», «ci stai»…
const ASK_RE = /\?|(^|[^a-z])(fammi sapere|fammelo sapere|mi fai sapere|fatemi sapere|che ne dici|che ne pensi|cosa ne pensi|ci stai|ti va|vi va|mi dici|dimmi tu|confermi|rispondimi|mi rispondi|puoi dirmi|sai dirmi)([^a-z]|$)/;
export const isQuestion = text => ASK_RE.test(fold(text));

// When: a day, a time, a date.
export const WHEN_RE = /(^|[^a-z])(oggi|stasera|stanotte|domani|dopodomani|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica|weekend|fine settimana|alle \d{1,2}([:.]\d{2})?|alle (una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici)|\d{1,2}\/\d{1,2}|\d{1,2} (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre))([^a-z]|$)/;
// A precise time or date is a plan on its own; a bare «oggi» needs a meeting word next to it.
const EXACT_RE = /(^|[^a-z])(alle \d{1,2}([:.]\d{2})?|alle (una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici)|\d{1,2}[:.]\d{2}|\d{1,2}\/\d{1,2}|\d{1,2} (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre))([^a-z]|$)/;
const MEET_RE = /(^|[^a-z])(ci vediamo|vediamoci|ci becchiamo|ci troviamo|troviamoci|ci sentiamo|sentiamoci|appuntamento|incontr\w*|prenot\w*|cena|cenetta|pranzo|colazione|aperitivo|aperi|spritz|caffe|drink|birra|cinema|concerto|mostra|partita|festa|serata|uscita|usciamo|uscire|andiamo|venite|vieni|vengo|passo da|passi da|ti passo a prendere|ti aspetto|vi aspetto|ci sei|ci state|ci stai|riunione|call|meeting)([^a-z]|$)/;
export const isPlan = text => { const t = fold(text); return WHEN_RE.test(t) && (EXACT_RE.test(t) || MEET_RE.test(t)); };

// The friend's messages after your last word: what is still waiting for you.
export const sinceMyLast = (timeline, me) => { const out = []; for (let k = timeline.length - 1; k >= 0; k--) { if (timeline[k].from === me) break; out.unshift(timeline[k]); } return out; };
// The question still open: the latest one among the messages after your last word.
export const openQuestion = (timeline, me) => [...sinceMyLast(timeline, me)].reverse().find(x => x.kind === 'msg' && isQuestion(x.m?.body)) || null;
// The latest plan in the last `days` days, by either of you.
export const latestPlan = (timeline, now = Date.now(), days = 4) => [...timeline].reverse().find(x => x.kind === 'msg' && now - new Date(x.at) < days * 864e5 && isPlan(x.m?.body)) || null;

// Drop what you ticked (until it changes) or what went stale; one row per person or space, the most urgent leads, the rest ride along as «+N».
export const groupTodos = (out, done = {}, now = Date.now(), maxDays = 10) => {
  const open = out.filter(o => done[o.key]?.sig !== String(o.sig ?? o.at ?? '') && (o.keep || !o.at || now - new Date(o.at) < maxDays * 864e5))
    .sort((a, b) => b.pri - a.pri || String(b.at || '').localeCompare(String(a.at || '')));
  const lead = new Map();
  open.forEach(o => { const who = o.p ? 'p' + o.p.id : o.space ? 'w' + o.space.id : 'k' + o.key; const l = lead.get(who); if (l) l.more.push(o); else lead.set(who, { ...o, more: [] }); });
  return [...lead.values()];
};
