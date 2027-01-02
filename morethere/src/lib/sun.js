// The light of a place today: when the sun rises and sets there, and from when it turns golden. Pure astronomy, worked out on
// the phone: no weather service, nobody is asked anything. Right to about two minutes (tests/sun.test.mjs).
const RAD = Math.PI / 180, DAY = 864e5; const GOLD = 6, EDGE = -0.833; // degrees over the horizon; the rim of the sun through the air
const solar = jd => { const n = jd - 2451545; const M = (357.5291 + 0.98560028 * n) * RAD; const C = 1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M); const L = (M / RAD + C + 180 + 102.9372) * RAD; return { M, L, dec: Math.asin(Math.sin(L) * Math.sin(23.44 * RAD)) }; };
/** How high the sun is, in degrees, at a moment and a place. */
export function heightOf(t, { lat, lng }) { const jd = t / DAY + 2440587.5; const { M, L, dec } = solar(jd); const noon = 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L); const H = 2 * Math.PI * (((jd - noon + lng / 360) % 1 + 1) % 1); return Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(H)) / RAD; }
/** The day around a noon: { rise, set, gold, dawn } in ms, `gold` from when it is golden in the evening. Null where the sun never sets, or never rises. */
function dayAt(n, { lat, lng }) { const J = n - lng / 360; const { M, L, dec } = solar(2451545 + J); const top = 2451545 + J + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L); const ms = jd => (jd - 2440587.5) * DAY;
  const half = alt => { const c = (Math.sin(alt * RAD) - Math.sin(lat * RAD) * Math.sin(dec)) / (Math.cos(lat * RAD) * Math.cos(dec)); return Math.abs(c) >= 1 ? null : Math.acos(c) / RAD / 360; };
  const a = half(EDGE), b = half(GOLD); return a === null ? null : { rise: ms(top - a), set: ms(top + a), noon: ms(top), gold: b === null ? ms(top - a) : ms(top + b), dawn: b === null ? ms(top + a) : ms(top - b) }; }
/** Today there; after sunset, tomorrow. { rise, set, gold, dawn, noon, tomorrow } */
export function lightOf(at, now = Date.now()) { const n = Math.round(now / DAY + 2440587.5 - 2451545 + at.lng / 360); const days = [n - 1, n, n + 1].map(k => dayAt(k, at)); const k = days.findIndex(d => d && d.set > now); if (k < 0) return null; const d = days[k]; return { ...d, tomorrow: d.rise > now && d.rise - now > 0 && !sameNight(d, now) }; }
const sameNight = (d, now) => now > d.noon - DAY / 2; // after midnight there, the sun to come is today's
/** What the light is like: three words, by how high the sun is. */
export const lightSaid = (t, l, at) => { const h = heightOf(t, at); const late = t > l.noon; return Math.abs(t - l.rise) < 6e5 ? 'L’alba' : Math.abs(t - l.set) < 6e5 ? 'Il tramonto' : h < GOLD + 0.3 ? (late ? 'Da quest’ora è dorata: il momento per le foto' : 'Dorata: la prima luce del mattino') : h < 25 ? 'Morbida, con le ombre lunghe' : 'Piena: il sole è alto'; };
export const hourThere = (t, zone) => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: zone });
