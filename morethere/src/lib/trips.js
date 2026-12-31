// «Com'è andata?»: when you come back from a city, morethere asks once which of your places you tried. It works from
// where you said you were; the list stays on this phone.
import { fold } from './text.js';
const keyOf = p => fold(String(p || '').split(',')[0].trim());
const day = t => new Date(t).toISOString().slice(0, 10);
/** `list`: [{ key, city, mode, starts_on, until, ended?, asked? }]; `w`: where you are or go now, or null. Returns the new list. */
export function noteTrip(list, w, now = Date.now()) {
  const cur = w?.place ? keyOf(w.place) : '';
  const out = (list || []).flatMap(t => {
    if (t.ended) return now - t.ended < 60 * 864e5 ? [t] : [];
    if (t.key === cur) return [];
    const been = t.mode === 'here' || (t.starts_on && t.starts_on <= day(now)); // a trip called off before leaving is nobody's trip
    return been ? [{ ...t, ended: Math.min(now, t.until || now) }] : [];
  });
  if (cur) { const until = Date.parse(w.expires_at || '') || 0; const t = { key: cur, city: String(w.place).split(',')[0].trim(), mode: w.mode, starts_on: w.starts_on || '', until };
    const old = (list || []).find(x => x.key === cur && !x.ended);
    // Said once «ci vado» and then «sono qui»: it is still the same trip.
    out.push(old ? { ...t, mode: old.mode === 'here' ? 'here' : t.mode } : t); }
  return out.slice(-8);
}
/** The trips to ask about: ended in the last two weeks, never twice for the same city. */
export const endedTrips = (list, now = Date.now()) => (list || []).filter(t => t.ended && now - t.ended < 14 * 864e5 && !(list || []).some(x => x.key === t.key && (!x.ended || x.ended > t.ended)));
