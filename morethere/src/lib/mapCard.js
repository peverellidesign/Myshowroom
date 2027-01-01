// Your map as a picture for your stories: the world you have saved, how many towns and how many countries. Drawn on the
// phone, only from what is yours: no friend, no place by name, nothing about where you are.
import { geoArea, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { countryOf } from './world.js';

const W = 1080, H = 1920, R = 430, CX = W / 2, CY = 840; const INK = '#223153';
/** `towns`: [{ lat, lng }]. @returns {{ towns, lands: names of the countries, center: [lng, lat] }} */
export function mapFacts(towns, lands) {
  const names = new Set(towns.map(t => countryOf([t.lng, t.lat], lands)).filter(Boolean)); let x = 0, y = 0, z = 0; const d = Math.PI / 180;
  towns.forEach(t => { x += Math.cos(t.lat * d) * Math.cos(t.lng * d); y += Math.cos(t.lat * d) * Math.sin(t.lng * d); z += Math.sin(t.lat * d); });
  return { towns: towns.length, lands: [...names], center: [Math.atan2(y, x) / d || 0, Math.max(-25, Math.min(38, Math.atan2(z, Math.hypot(x, y)) / d || 0))] };
}
export const factsLine = f => [f.towns === 1 ? '1 luogo' : `${f.towns} luoghi`, f.lands.length === 1 ? '1 nazione' : f.lands.length ? `${f.lands.length} nazioni` : ''].filter(Boolean);
const facing = shape => ({ type: 'MultiPolygon', coordinates: shape.map(poly => (geoArea({ type: 'Polygon', coordinates: poly }) > 2 * Math.PI ? poly.map(r => [...r].reverse()) : poly)) });

export async function drawMapCard({ towns, lands, name = '', canvas = document.createElement('canvas') }) {
  await Promise.all(['600 120px Inter', '400 44px Inter'].map(f => document.fonts?.load(f).catch(() => {})));
  const f = mapFacts(towns, lands); const c = canvas.getContext('2d'); canvas.width = W; canvas.height = H; const font = (w, s) => { c.font = `${w} ${s}px Inter, -apple-system, "Helvetica Neue", Arial, sans-serif`; };
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const halo = c.createRadialGradient(CX, CY, R * 0.9, CX, CY, R * 1.16); halo.addColorStop(0, 'rgba(161,173,198,.42)'); halo.addColorStop(1, 'rgba(161,173,198,0)'); c.fillStyle = halo; c.beginPath(); c.arc(CX, CY, R * 1.16, 0, 7); c.fill();
  const p = geoOrthographic().translate([CX, CY]).scale(R).rotate([-f.center[0], -f.center[1]]).clipAngle(90); const path = geoPath(p, c);
  const sea = c.createRadialGradient(CX - R * 0.36, CY - R * 0.46, 0, CX, CY, R); sea.addColorStop(0, '#fbfcfe'); sea.addColorStop(0.7, '#eef0f6'); sea.addColorStop(1, '#dfe3ed'); c.fillStyle = sea; c.beginPath(); path({ type: 'Sphere' }); c.fill();
  c.strokeStyle = 'rgba(34,49,83,.05)'; c.lineWidth = 1.5; c.beginPath(); path(geoGraticule10()); c.stroke();
  for (const l of lands) { c.beginPath(); path(facing(l[3])); c.fillStyle = f.lands.includes(l[0]) ? '#8f9dbc' : '#ccd2df'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
  const shade = c.createRadialGradient(CX, CY, R * 0.74, CX, CY, R); shade.addColorStop(0, 'rgba(34,49,83,0)'); shade.addColorStop(1, 'rgba(34,49,83,.13)'); c.fillStyle = shade; c.beginPath(); c.arc(CX, CY, R, 0, 7); c.fill();
  const seen = []; for (const t of towns) { const q = path.centroid({ type: 'Point', coordinates: [t.lng, t.lat] }); if (!Number.isFinite(q[0]) || seen.some(s => Math.hypot(s[0] - q[0], s[1] - q[1]) < 15)) continue; seen.push(q); c.beginPath(); c.arc(q[0], q[1], 13, 0, 7); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(q[0], q[1], 8.5, 0, 7); c.fillStyle = INK; c.fill(); }
  c.fillStyle = '#6e6e73'; font(400, 44); c.fillText(name ? `La mappa di ${name}` : 'La mia mappa', CX, 262);
  const [a, b] = factsLine(f); c.fillStyle = INK; font(600, 124); c.letterSpacing = '-3px'; c.fillText(a, CX, 1486); if (b) c.fillText(b, CX, 1622); c.letterSpacing = '0px';
  c.fillStyle = '#1d1d1f'; font(600, 46); c.fillText('morethere', CX, 1790); return { canvas, facts: f };
}
export const toFile = (canvas, name = 'la-mia-mappa.jpg') => new Promise((ok, no) => canvas.toBlob(b => (b ? ok(new File([b], name, { type: 'image/jpeg' })) : no(new Error('image'))), 'image/jpeg', 0.92));
