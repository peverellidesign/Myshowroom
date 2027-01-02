// How a discovery stays in mind: the cues that bring it back, and how it fades unless you meet it again.
// The curve is the open FSRS model (MIT, its published parameters): a power curve, steep at first and then slower, as in
// Ebbinghaus (1885) and its replication (Murre & Dros 2015). Checked against Cepeda et al. (2008), 1,350 people: the best
// day to see a thing again comes out at 5, 9, 12 and 22 days for a test 7, 35, 70 and 350 days later; they measured 1, 11,
// 21 and 21. It is an estimate for anyone, not a measure of you: the screen says so. Everything is computed on the phone.
// Studies and choices: docs/algoritmi.md, section 2. Tested in tests/memory.test.mjs.
import { ownWords } from './why.js';

const DAY = 864e5, F = 19 / 81, D = 5.28; // D: the difficulty of something seen once with attention
const W = { first: 3.173, grow: 1.54575, flat: 0.1192, space: 1.01925, back: 1.9395, hard: 0.11, rise: 0.29605, lost: 2.2698 };
/** The chance of remembering after `t` days something whose trace holds `S` days (90% after exactly S). */
export const recall = (t, S) => (1 + (F * Math.max(0, t)) / S) ** -0.5;
/** Remembered: the trace holds longer, the more so the closer it was to fading (the spacing effect). */
export const stronger = (S, R) => S * (1 + Math.exp(W.grow) * (11 - D) * S ** -W.flat * (Math.exp(W.space * (1 - R)) - 1));
/** Gone: learned again, a little sooner than the first time. */
export const again = (S, R) => Math.min(S, W.back * D ** -W.hard * ((S + 1) ** W.rise - 1) * Math.exp(W.lost * (1 - R)));
/** Seen again without being asked: it was there with chance R, or it was not. */
export const seen = (S, R) => Math.max(S, R * stronger(S, R) + (1 - R) * again(S, R));
const KEPT = 0.7; /** How many days a trace stays above «you would find it again 7 times out of 10». */
export const holds = S => ((1 / KEPT ** 2 - 1) / F) * S;
/** The day, from the last time, when seeing it again leaves the most for later. Too soon adds little, too late it is gone. */
export function bestDay(S) { const later = Math.max(60, 3 * S); let day = 1, top = -1; for (let d = 1; d <= 400; d++) { const R = recall(d, S); const v = R * recall(later, stronger(S, R)) + (1 - R) * recall(later, again(S, R)); if (v > top) { top = v; day = d; } } return day; }

// ---- The days you met it again: kept on this phone only, one a day at most (twice in a day is not spacing). ----
export const dayNo = t => Math.floor((t - new Date(t).getTimezoneOffset() * 6e4) / DAY);
const timeOf = n => { const t = n * DAY + DAY / 2; return t + new Date(t).getTimezoneOffset() * 6e4; };
/** «20455o20470y» -> [[20455, 'o'], [20470, 'y']]: o opened, y remembered, n not remembered. */
export const marksOf = (log, id) => [...String(log?.[id] || '').matchAll(/(\d+)([oyn])/g)].map(m => [Number(m[1]), m[2]]);
/** The log with today's mark; the same object when nothing changes. An answer counts more than a look. */
export function addMark(log, id, grade, now = Date.now()) {
  const list = marksOf(log, id); const today = dayNo(now); const last = list[list.length - 1]; if (last?.[0] === today) { if (grade === 'o' || last[1] === grade) return log; list.pop(); }
  const { [id]: _old, ...rest } = log || {}; const next = { ...rest, [id]: [...list, [today, grade]].slice(-24).map(([d, g]) => d + g).join('') }; const keys = Object.keys(next); if (keys.length > 1500) delete next[keys[0]]; return next;
}
/** The life of a trace up to now: how firm it is, when you last met it, and how much was left just before each time. */
export function traceOf(item, marks = [], now = Date.now(), open = false) {
  const start = Number.isFinite(item.created) ? Math.min(item.created, now) : now; let S = W.first, last = start; const turns = []; const meet = (t, g) => { const R = recall((t - last) / DAY, S); S = g === 'y' ? stronger(S, R) : g === 'n' ? again(S, R) : seen(S, R); last = t; turns.push({ t, R, S }); };
  const today = dayNo(now); for (const [d, g] of marks) if (d > dayNo(last) && d <= today) meet(d === today ? now : timeOf(d), g);
  const before = recall((now - last) / DAY, S); if (open && dayNo(last) < today) meet(now, 'o');
  const at = t => { let s = W.first, l = start; for (const x of turns) { if (x.t > t) break; s = x.S; l = x.t; } return t < start ? 0 : recall((t - l) / DAY, s); };
  return { start, last, S, turns, at, left: recall((now - last) / DAY, S), before: turns.length && dayNo(last) === today ? turns[turns.length - 1].R : before };
}

const day = (t, now) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', ...(Math.abs(t - now) > 300 * DAY ? { year: 'numeric' } : {}) }).replace(/^1 /, '1º ');
const until = (t, now) => (t - now > 400 * DAY ? 'per più di un anno' : t - now > 320 * DAY ? 'per circa un anno' : t - now > 50 * DAY ? `fino ${/^[ao]/.test(new Date(t).toLocaleDateString('it-IT', { month: 'long' })) ? 'ad' : 'a'} ${new Date(t).toLocaleDateString('it-IT', { month: 'long' })}` : `fino ${/^(8|11) /.test(day(t, now)) ? 'all’' : 'al '}${day(t, now)}`);
/** What to show of the fading: the best day to see it again, how far to look, and what each choice is worth. */
export function fadingOf(item, marks, now = Date.now()) {
  const trace = traceOf(item, marks, now, true); const best = bestDay(trace.S); const span = Math.min(420, Math.max(45, best * 4)); const age = (now - trace.start) / DAY;
  const pick = d => { const R = recall(d, trace.S), S = seen(trace.S, R); const t = now + d * DAY; 
    return { d, t, S, strong: day(t, now), small: d < best * 0.5 ? 'Un po’ presto: è ancora fresca' : d > best * 2 && R < 0.6 ? `Un po’ tardi: ne resterà circa il ${Math.round(R * 20) * 5}%` : `Se la rivedi quel giorno, resta ${until(t + holds(S) * DAY, now)}` }; };
  const value = (d, chosen) => (chosen && d >= chosen.d ? recall(d - chosen.d, chosen.S) : recall(d, trace.S)); return { ...trace, best, span, age, pick, value, base: d => recall(d, trace.S) };
}

// ---- Cues: one of them is enough to bring back the whole (pattern completion, Horner et al. 2015). ----
const PART = h => (h < 5 ? 'notte' : h < 12 ? 'mattina' : h < 18 ? 'pomeriggio' : h < 23 ? 'sera' : 'notte'); const upper = s => s.charAt(0).toUpperCase() + s.slice(1); const clip = (s, n = 70) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t; };
/** «Sabato sera, 19 dicembre». */
export const momentOf = (t, now = Date.now()) => `${upper(new Date(t).toLocaleDateString('it-IT', { weekday: 'long' }))} ${PART(new Date(t).getHours())}, ${day(t, now)}`;
/** What you wrote yourself, without the key points taken from the page. The title of a note or a photo is yours too, unless the app or a friend gave it. */
export const yourWords = (item, given = false) => { const own = ownWords(item.note).split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('• ')).join(' ').trim(); return own || String(item.done_note || '').trim() || (!item.url && !given && !/^Foto del /.test(item.title || '') ? String(item.title || '').trim() : ''); };
/** The cues of a discovery, in a fixed order: { k, on, strong, small }. A missing one says what it would add. */
export function cuesOf(item, { place = '', who = null, feel = null, now = Date.now() } = {}) {
  const words = yourWords(item, who?.gave); const has = (k, strong, small) => ({ k, on: true, strong, small }), lacks = (k, strong, small) => ({ k, on: false, strong, small });
  return [item.image_path ? has('image', 'La sua immagine', 'Ciò che vedi resta più di ciò che leggi') : lacks('image', 'Aggiungi una foto', 'Ciò che vedi resta più di ciò che leggi'),
    place ? has('place', place, 'Dov’è') : /luog/i.test(item.category || '') ? lacks('place', 'Metti il posto sulla mappa', 'Il dove si lega al ricordo') : null,
    /^\d{4}-\d\d-\d\d$/.test(item.memory_date || '') ? has('when', day(Date.parse(`${item.memory_date}T12:00:00`), now), 'Il giorno del ricordo') : Number.isFinite(item.created) ? has('when', momentOf(item.created, now), 'Quando l’hai salvata') : null,
    who ? has('who', who.name, who.gave ? 'Te l’ha fatta scoprire' : 'Gliel’hai mandata') : lacks('who', 'Parlane con qualcuno', 'Raccontarla è già un modo di ricordarla'),
    words ? has('words', `«${clip(words)}»`, 'Parole tue') : lacks('words', 'Scrivi due parole tue', 'Restano più di quelle che leggi'),
    feel ? has('feel', feel.label, 'Cosa ne pensi') : lacks('feel', 'Di’ cosa ne pensi', 'Ciò che emoziona si ricorda meglio')].filter(Boolean);
}

// ---- All of them together, and a small test. ----
/** Every discovery with how much is left of it, the firmest first. */
export const garden = (items, log, now = Date.now()) => items.map(item => ({ item, left: traceOf(item, marksOf(log, item.id), now).left })).sort((a, b) => b.left - a.left);
export const ALIVE = KEPT;
/** Four to try now (four is what the mind holds at once, Cowan 2001): about to fade, from different collections, better with a picture. */
export function fourOf(rows, now = Date.now()) { const per = new Map(); const out = [];
  const fit = rows.filter(({ item, left }) => left < 0.92 && now - item.created > 2 * DAY && String(item.title || '').trim().length > 3 && !/^https?:/i.test(item.title)).map(r => ({ ...r, far: Math.abs(r.left - 0.6) - (r.item.image_path ? 0.15 : 0) })).sort((a, b) => a.far - b.far);
  for (const r of fit) { const c = r.item.collection || ''; if (c && (per.get(c) || 0) >= 2) continue; per.set(c, (per.get(c) || 0) + 1); out.push(r.item); if (out.length === 4) break; } return out; }
