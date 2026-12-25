// Civil dates in a given time zone, without libraries: «domani alle 9» on the 28th of March in Rome is
// 29 March 09:00 local, even though the clocks move that night. Pure functions; the zone is injected.

export const deviceZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };

const fmtCache = new Map();
const fmt = tz => {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' });
    fmtCache.set(tz, f);
  }
  return f;
};
const DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** The wall clock of an instant in a zone: { y, m (1-12), d, h, mi, s, dow (0 = Sunday) }. */
export function civilOf(instant, tz = deviceZone()) {
  const t = instant instanceof Date ? instant.getTime() : Number(instant);
  if (!Number.isFinite(t)) return null;
  const p = {};
  for (const x of fmt(tz).formatToParts(new Date(t))) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second, dow: DOW[p.weekday] };
}

const offsetAt = (t, tz) => { const c = civilOf(t, tz); return Date.UTC(c.y, c.m - 1, c.d, c.h, c.mi, c.s) - Math.floor(t / 1000) * 1000; };

/** The instant of a wall-clock time in a zone. A time skipped by the clocks moving forward lands just after the jump. */
export function instantOf({ y, m, d, h = 0, mi = 0 }, tz = deviceZone()) {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let t = guess - offsetAt(guess, tz);
  const t2 = guess - offsetAt(t, tz);
  if (t2 !== t) { const c = civilOf(t2, tz); t = c && c.h === h && c.mi === mi ? t2 : Math.max(t, t2); }
  return new Date(t);
}

export const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const validDate = (y, m, d) => Number.isInteger(y) && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);

/** A civil day moved by n days (calendar arithmetic, no hours involved). */
export function addDays({ y, m, d }, n) {
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}
export const dayIndex = ({ y, m, d }) => Math.round(Date.UTC(y, m - 1, d) / 864e5);
export const dowOf = ({ y, m, d }) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
