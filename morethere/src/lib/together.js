// «Andiamoci insieme»: an invitation is a message like any other, and a shared space is born from a yes, not before.
// Read on the phone with fixed rules, no AI: who asked, where, and whether the other person is in.
import { analyse, fold } from './text.js';
import { isYes, isNo, isTentative, isQuestion, isCancel } from './todo.js';
import { tripIn } from './chatMemory.js';
import { atPlace } from './crossings.js';

const OURS = /^\s*andiamo\s+(?:all['’]\s*|(?:al|ad|a|in)\s+)(.+?)\s+insieme\s*\?/iu;
const WITH = /(^|[^a-z])(andiamo|andiamoci|andremo|partiamo|partiremo|vieni|venite|vogliamo andare|insieme|con me)([^a-z]|$)/;
const GOOD = ['❤️', '👍', '😮']; // a reaction is an answer too
const DAY = 864e5;

export const inviteText = city => `Andiamo ${atPlace(city)} insieme?`;
/** The city someone is asking you to go to, '' when the message is not an invitation. */
export function inviteCity(text, known = []) {
  const t = String(text || ''); if (!isQuestion(t)) return '';
  const trip = tripIn(t, known); if (trip) return !trip.here && WITH.test(fold(t)) ? trip.city : '';
  const own = OURS.exec(t); if (!own || own[1].length > 40) return '';
  const name = own[1].trim(); return (/^\s*andiamo\s+al\s/iu.test(t) ? 'Il ' : /^\s*andiamo\s+all['’]/iu.test(t) ? 'L’' : '') + name[0].toUpperCase() + name.slice(1);
}

/**
 * The invitations of one chat and how they stand; for each city only the last one.
 * @param timeline [{ kind, from, at, m }] oldest first
 * @param opts { known, reacts: [{ direct_id, user_id, emoji }], now, days }
 * @returns [{ id, city, from, at, state: 'open'|'yes'|'no', by, anchor }] — `anchor` is the message the answer is in
 */
export function invitesIn(timeline, { known = [], reacts = [], now = Date.now(), days = 60 } = {}) {
  const out = []; const lastAsk = {};
  for (const x of timeline || []) {
    if (x.kind !== 'msg' || !x.m || x.m.forwarded || x.m.media_kind === 'audio') continue;
    const m = x.m; const at = +new Date(x.at); const a = analyse(m.body || ''); const city = inviteCity(m.body, known);
    if (city) { out.push({ id: m.id, city, from: x.from, at, state: 'open', by: null, anchor: m.id }); lastAsk[x.from] = m.id; continue; }
    const theirs = out.filter(v => v.from !== x.from && at - v.at < 14 * DAY);
    const on = m.reply_to ? theirs.find(v => v.id === m.reply_to) : theirs.filter(v => lastAsk[v.from] === v.id).pop(); // the last thing asked is what a bare «sì» answers
    if (on && !isQuestion(m.body)) { if (isNo(a) && !isYes(a)) Object.assign(on, { state: 'no', by: x.from, anchor: m.id }); else if (isYes(a) && !isTentative(a)) Object.assign(on, { state: 'yes', by: x.from, anchor: m.id }); }
    if (isCancel(m.body)) { const last = out[out.length - 1]; if (last && at - last.at < 14 * DAY) Object.assign(last, { state: 'no', by: x.from, anchor: m.id }); }
    if (isQuestion(m.body)) lastAsk[x.from] = m.id;
  }
  for (const v of out) if (v.state === 'open') { const r = reacts.find(q => q.direct_id === v.id && q.user_id !== v.from && GOOD.includes(q.emoji)); if (r) Object.assign(v, { state: 'yes', by: r.user_id }); }
  const last = new Map(); out.filter(v => now - v.at < days * DAY).forEach(v => last.set(fold(v.city), v)); return [...last.values()];
}
