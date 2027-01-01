// «Ricordamelo»: a discovery comes back when you need it. Plain dates on your own clock, no guessing.
// Tested in tests/collect.test.mjs.
const at = (d, days, h) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, h, 0, 0, 0);

/** The times worth offering now: [key, label, Date], never one that has passed or comes in less than an hour. */
export function remindChoices(now = new Date()) {
  const sat = (6 - now.getDay() + 7) % 7; const month = new Date(now.getFullYear(), now.getMonth() + 1, 1); const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(); month.setDate(Math.min(now.getDate(), last)); month.setHours(10);
  const weekend = at(now, sat, 10) - now > 36e5 ? at(now, sat, 10) : at(now, sat + 7, 10);
  return [['tonight', 'Stasera', at(now, 0, 19)], ['tomorrow', 'Domani mattina', at(now, 1, 9)], ['weekend', weekend - now > 6 * 864e5 ? 'Il prossimo weekend' : 'Nel weekend', weekend], ['week', 'Tra una settimana', at(now, 7, 10)], ['month', 'Tra un mese', month]]
    .filter(([, , d]) => d - now > 36e5).filter(([, , d], k, l) => !l.slice(0, k).some(x => x[2].toDateString() === d.toDateString()));
}
const time = d => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
/** «oggi alle 19:00», «domani alle 09:00», «sabato alle 10:00», «12 marzo alle 10:00». */
export function remindWhen(v, now = new Date()) {
  const d = new Date(v); const days = Math.round((new Date(d.toDateString()) - new Date(now.toDateString())) / 864e5);
  const day = days === 0 ? 'oggi' : days === 1 ? 'domani' : days > 1 && days < 7 ? d.toLocaleDateString('it-IT', { weekday: 'long' }) : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) });
  return `${day} alle ${time(d)}`;
}
/** The same inside a sentence: «Te lo ricordo l’8 gennaio alle 10:00». */
export const remindOn = (v, now = new Date()) => remindWhen(v, now).replace(/^(\d+) /, (_, n) => (n === '1' ? 'il 1º ' : `${['8', '11'].includes(n) ? 'l’' : 'il '}${n} `));
/** The value a date-and-time field wants, in your own time. */
export const fieldValue = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
