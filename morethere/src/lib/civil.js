// Civil dates in a given time zone, without libraries: «domani alle 9» on the 28th of March in Rome is
// 29 March 09:00 local, even though the clocks move that night. Pure functions; the zone is injected.

// Read once: asking Intl for the zone on every call was a hot spot (bench/run.mjs).
let zone = null;
export const deviceZone = () => { if (zone) return zone; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { zone = 'UTC'; } return zone; };

const fmtCache = new Map();
const fmt = tz => {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' });
    fmtCache.set(tz, f);
  }
  return f;
};
const civilCache = new Map();
const DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// The wall clock straight from Intl (slow: formatToParts). Kept as the reference and for the hours with a change.
function civilIntl(t, tz) {
  const p = {};
  for (const x of fmt(tz).formatToParts(new Date(t))) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second, dow: DOW[p.weekday] };
}
const rawOffset = (t, tz) => { const c = civilIntl(t, tz); return Date.UTC(c.y, c.m - 1, c.d, c.h, c.mi, c.s) - Math.floor(t / 1000) * 1000; };
// A zone's offset changes only when the clocks change, never twice within an hour: if it is the same at the
// start and at the end of a UTC hour, it holds for the whole hour. Two Intl readings per hour instead of one
// per instant; hours that contain a change (null) are read from Intl directly. Checked by P03.
const hourOffset = new Map();
const offsetFor = (t, tz) => {
  const hr = Math.floor(t / 3600e3); const k = `${tz}|${hr}`;
  let o = hourOffset.get(k);
  if (o === undefined) {
    const a = rawOffset(hr * 3600e3, tz); const b = rawOffset(hr * 3600e3 + 3599e3, tz);
    o = a === b ? a : null;
    if (hourOffset.size > 20000) hourOffset.clear();
    hourOffset.set(k, o);
  }
  return o;
};

/** The wall clock of an instant in a zone: { y, m (1-12), d, h, mi, s, dow (0 = Sunday) }. */
export function civilOf(instant, tz = deviceZone()) {
  const t = instant instanceof Date ? instant.getTime() : Number(instant);
  if (!Number.isFinite(t)) return null;
  // Same zone, same second: the same wall clock. A small bounded cache.
  const key = `${tz}|${Math.floor(t / 1000)}`; const hit = civilCache.get(key); if (hit) return { ...hit };
  const o = offsetFor(t, tz); let c;
  if (o === null) c = civilIntl(t, tz);
  else { const w = new Date(Math.floor(t / 1000) * 1000 + o); c = { y: w.getUTCFullYear(), m: w.getUTCMonth() + 1, d: w.getUTCDate(), h: w.getUTCHours(), mi: w.getUTCMinutes(), s: w.getUTCSeconds(), dow: w.getUTCDay() }; }
  if (civilCache.size > 5000) civilCache.clear();
  civilCache.set(key, c); return { ...c };
}
/** The same, always from Intl: the reference the fast path is tested against. */
export const civilOfIntl = (instant, tz = deviceZone()) => { const t = instant instanceof Date ? instant.getTime() : Number(instant); return Number.isFinite(t) ? civilIntl(t, tz) : null; };

const offsetAt = (t, tz) => { const c = civilOf(t, tz); return Date.UTC(c.y, c.m - 1, c.d, c.h, c.mi, c.s) - Math.floor(t / 1000) * 1000; };

/** The instant of a wall-clock time in a zone. A time skipped by the clocks moving forward lands just after the jump. */
const instantMemo = new Map();
export function instantOf({ y, m, d, h = 0, mi = 0 }, tz = deviceZone()) {
  // Pure in its inputs: the same wall-clock time in the same zone is the same instant.
  const k = `${tz}|${y}|${m}|${d}|${h}|${mi}`; const hit = instantMemo.get(k); if (hit !== undefined) return new Date(hit);
  const r = instantNow(y, m, d, h, mi, tz); if (instantMemo.size > 5000) instantMemo.clear(); instantMemo.set(k, r.getTime()); return r;
}
function instantNow(y, m, d, h, mi, tz) {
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
