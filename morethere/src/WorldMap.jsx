// One map, from the whole world to the street: your friends on their city, the places you all have, and the name of
// every town, each one to be touched. From afar the world comes from the phone; closer in the map service sees which
// piece of the map is asked for, never whose places they are. Drawn with MapLibre.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import maplibregl from 'maplibre-gl/dist/maplibre-gl-csp';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-csp-worker?url';
import { geoDistance, geoInterpolate } from 'd3-geo';
import { Bed, Check, Landmark, MapPin, Plane, Plus, UtensilsCrossed } from 'lucide-react';
import { worldStyle, nameFilter, NAMES, TILES_FROM } from './lib/mapStyle.js';
import { gather, boundsOf, metresBetween } from './lib/spots.js';
import { CITIES } from './lib/worldCities.js';

maplibregl.setWorkerUrl(workerUrl);
const ICON = { eat: UtensilsCrossed, see: Landmark, sleep: Bed };
const D = 180 / Math.PI;
const NEAR = 10.5; // from here on, places and not towns
const STEP = 1.6; // how much closer two taps bring you
const TWICE = 280; // a second tap within this time is «closer», not a second choice
const SIZE = { city: 12.2, town: 12.8, village: 13.6, hamlet: 14.2 };
const PLANE = 'M8 0C8 .7 7.2 1 6.2 1H2.6L-1.6 7H-3.6L-1.2 1H-4.6L-6.2 3H-7.8L-6.8 0L-7.8-3H-6.2L-4.6-1H-1.2L-3.6-7H-1.6L2.6-1H6.2C7.2-1 8-.7 8 0Z';
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const fc = features => ({ type: 'FeatureCollection', features });
const shape = (type, coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type, coordinates } });
const far = (a, b) => geoDistance([a.lng, a.lat], [b.lng, b.lat]);

// Where the sun stands right now, from the clock: the side of the globe away from it is a little darker.
function sunAt(date) { const day = (date - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5; return { lat: 23.44 * Math.sin((2 * Math.PI * (284 + day)) / 365), lng: -15 * (date.getUTCHours() + date.getUTCMinutes() / 60 - 12) }; }

/**
 * people: friends and you, each on a city, never on a position; towns: everything you all have, one per town
 * ({ key, city, lat, lng, line, img, face, dot }); spots: the places with a point of their own; open: the town whose page is open.
 * roomAt(zoom), left: pixels covered by the sheet (`room`: right now). `hand`: what the buttons around the map can ask.
 */
export default function WorldMap({ people, towns, spots, lit, open, sel, near, room, roomAt, left = 0, top = 0, focus, onFocus, storyCount, onStory, onPlace, onTown, onSpot, onView, onTouch, onAway, onFail, drop, onDrop, onAdd, hand }) {
  const box = useRef(null); const map = useRef(null); const els = useRef(new Map()); const ball = useRef(null); const shade = useRef(null); const routes = useRef(new Map());
  const [ready, setReady] = useState(false); const [drawn, setDrawn] = useState({ faces: [], dots: [], pins: [], cities: [], k: 1, z: 1 });
  const [host, setHost] = useState(null); const pinned = useRef(false); // fingers that went down on a marker
  const held = useRef(false); const tiles = useRef(false); const live = useRef({}); live.current = { people, towns, spots, open, sel, near, roomAt, left, top, focus, drop, onView, onTouch, onAway, onTown, onDrop };

  // ---- the camera ----
  const dim = () => ({ w: box.current?.clientWidth || 390, h: box.current?.clientHeight || 600 });
  // What the sheet leaves free, here or at the zoom we are going to: each distance has its own height.
  const free = (z = map.current?.getZoom() ?? 1) => { const { w, h } = dim(); const L = live.current; return { x0: L.left, y0: L.top, x1: w, y1: Math.max(L.top + 160, h - L.roomAt(z)) }; };
  const pad = z => { const { w, h } = dim(); const f = free(z); return { top: f.y0, bottom: h - f.y1, left: f.x0, right: w - f.x1 }; };
  // The globe is seen from a distance (one and a half screens): what you see of it is a little smaller than it is.
  const eye = () => 1.5 * dim().h; const looks = r => { const f = eye(); return (f * r) / Math.sqrt(f * f + 2 * f * r); };
  const base = () => { const f = free(1); const a = Math.max(80, Math.min(f.x1 - f.x0, f.y1 - f.y0) / 2 - 16); const d = eye(); return (a * a) / d + a * Math.sqrt((a * a) / (d * d) + 1); }; // the radius at which the whole globe fits
  const zoomFor = (r, lat) => Math.log2((2 * Math.PI * r * Math.cos(lat / D)) / 512);
  const radius = () => { const m = map.current; return (512 * 2 ** m.getZoom()) / (2 * Math.PI * Math.cos(m.getCenter().lat / D)); };
  const go = ({ lng, lat, r, zoom }, ms = 900) => { const m = map.current; if (!m) return; const z = Math.min(18, zoom ?? zoomFor(r, lat)); const to = { center: [lng, lat], zoom: z, padding: pad(z) }; if (still()) m.jumpTo(to); else m.flyTo({ ...to, duration: ms + Math.min(700, far(m.getCenter(), { lng, lat }) * 420), curve: 1.3 }); };
  const hid = p => !!map.current?.transform.isLocationOccluded?.(new maplibregl.LngLat(p.lng, p.lat));
  // Frame them so that every portrait stands on its own: close enough that two nearby cities don't overlap, far enough
  // that everyone, and every trip, stays in view. The whole globe is always seen upright, never from above the Pole.
  const frameOn = list => {
    const all = list.flatMap(p => (p.from ? [p, p.from] : [p])); const b = base(); if (!all.length) return { lng: 10, lat: 24, r: b };
    let x = 0, y = 0, z = 0; all.forEach(p => { const a = p.lng / D, c = p.lat / D; x += Math.cos(c) * Math.cos(a); y += Math.cos(c) * Math.sin(a); z += Math.sin(c); });
    const c = { lng: Math.atan2(y, x) * D, lat: Math.atan2(z, Math.hypot(x, y)) * D }; const dmax = Math.max(...all.map(p => far(p, c)));
    let dmin = Infinity; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const d = far(list[i], list[j]); if (d > 0.0004 && d < dmin) dmin = d; }
    const f = free(1); const space = Math.max(60, Math.min(f.x1 - f.x0 - 130, f.y1 - f.y0 - 170) / 2); const fits = dmax > 1e-4 ? space / Math.sin(Math.min(dmax, Math.PI / 2)) : Infinity;
    let r = list.length === 1 && list[0].from ? fits : Math.min(Math.max(b * (list.length > 1 ? 3 : 5), Number.isFinite(dmin) ? 70 / dmin : 0), fits); if (dmax > 1.3) r = b; r = Math.max(b, Math.min(b * 22, r));
    return { ...c, lat: r > b * 1.05 ? c.lat + (26 / r) * D : Math.max(-20, Math.min(28, c.lat)), r };
  };
  const home = () => { const { people: p, towns: t } = live.current; return frameOn(p.length ? p : t.slice(0, 6)); };
  const fit = (pts, max = 15, ms = 700) => { const o = live.current.open; const b = boundsOf(pts, o || pts[0]); if (!b) return; const M = maplibregl.MercatorCoordinate; const a = M.fromLngLat(b[0]), c = M.fromLngLat(b[1]); const f = free(10);
    const z = Math.min(max, Math.log2(Math.max(80, f.x1 - f.x0 - 96) / (Math.abs(c.x - a.x) * 512 || 1e-9)), Math.log2(Math.max(80, f.y1 - f.y0 - 110) / (Math.abs(c.y - a.y) * 512 || 1e-9))); const mid = new M((a.x + c.x) / 2, (a.y + c.y) / 2).toLngLat(); go({ lng: mid.lng, lat: mid.lat, zoom: z }, ms); };

  // ---- what is drawn over the map ----
  const place = () => { const m = map.current; if (!m) return;
    els.current.forEach(el => { const p = el.__at; const q = m.project([p.lng, p.lat]); el.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`; el.style.visibility = hid(p) ? 'hidden' : ''; });
    const R = radius(); const r = looks(R); const show = R < base() * 3; const p = m.getPadding(); const { w, h } = dim(); const cx = (w + p.left - p.right) / 2, cy = (h + p.top - p.bottom) / 2;
    for (const [el, s] of [[ball.current, 1.14], [shade.current, 1.002]]) if (el) { el.style.display = show ? '' : 'none'; if (show) { el.style.width = el.style.height = `${(2 * r * s).toFixed(1)}px`; el.style.transform = `translate3d(${(cx - r * s).toFixed(1)}px,${(cy - r * s).toFixed(1)}px,0)`; el.style.opacity = Math.max(0, Math.min(1, 3 - R / base())); } }
    if (show && shade.current) { const s = sunAt(new Date()), c = m.getCenter(); const dl = (s.lng - c.lng) / D, a = s.lat / D, o = c.lat / D; const x = Math.cos(a) * Math.sin(dl), y = Math.cos(o) * Math.sin(a) - Math.sin(o) * Math.cos(a) * Math.cos(dl), z = Math.sin(o) * Math.sin(a) + Math.cos(o) * Math.cos(a) * Math.cos(dl);
      const n = Math.hypot(x, y) || 1; const long = (Math.abs(x) + Math.abs(y)) / n; shade.current.style.setProperty('--sun', `${(Math.atan2(x, y) * D).toFixed(1)}deg`); shade.current.style.setProperty('--dusk', `${(50 + (Math.max(-3, Math.min(3, (-0.75 * z) / Math.max(0.15, n))) * 50) / long).toFixed(1)}%`); }
    routes.current.forEach(({ el, pts, a }) => { let d = '', pen = false; for (const c of pts) { if (hid(c)) { pen = false; continue; } const q = m.project([c.lng, c.lat]); d += `${pen ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; pen = true; } el.querySelectorAll('path[data-route]').forEach(x => x.setAttribute('d', d || 'M0 0')); el.style.visibility = d ? '' : 'hidden'; const dot = el.querySelector('circle'); if (dot) { const q = m.project([a.lng, a.lat]); dot.setAttribute('cx', q.x.toFixed(1)); dot.setAttribute('cy', q.y.toFixed(1)); dot.style.visibility = hid(a) ? 'hidden' : ''; } }); };
  // A marker under a finger is never taken away: the phone would lose that finger, and the gesture with it.
  const regroup = () => { const m = map.current; if (!m || pinned.current) return; const L = live.current; const { w, h } = dim(); const z = m.getZoom(); const k = radius() / base();
    const big = Math.min(1.2, Math.max(0.85, 0.8 + k * 0.05)); // portraits grow a little as you come closer
    const at = p => { const q = m.project([p.lng, p.lat]); return { x: q.x, y: q.y }; }; const on = q => q.x > -60 && q.y > -60 && q.x < w + 60 && q.y < h + 60;
    // Neighbours share one marker until you come closer. Down on the streets nobody is shown: only the city is known, never a position.
    const faces = []; if (z < NEAR) for (const p of L.people) { if (hid(p)) continue; const q = at(p); const g = faces.find(o => Math.hypot(o.x - q.x, o.y - q.y) < 50); if (g) g.members.push(p); else faces.push({ ...q, members: [p] }); }
    faces.forEach(g => { g.members.sort((a, b) => !!a.me - !!b.me); g.key = 'f' + g.members.map(p => p.id).sort().join('-'); const n = g.members.length; g.lat = g.members.reduce((s, p) => s + p.lat, 0) / n; g.lng = n > 1 ? g.members.reduce((s, p) => s + p.lng, 0) / n : g.members[0].lng; if (n > 1) Object.assign(g, at(g)); });
    faces.forEach(g => { g.room = !faces.some(o => o !== g && Math.abs(o.x - g.x) < 150 && o.y - g.y > -30 && o.y - g.y < 90); });
    const has = new Set(L.spots.map(s => s.key)); const dots = [];
    for (const t of L.towns) { if (t.dot === false || hid(t) || (z >= NEAR && has.has(t.key))) continue; const q = at(t); if (!on(q) || faces.some(g => Math.abs(g.x - q.x) < 46 * big && q.y - g.y > -80 * big && q.y - g.y < 24 * big)) continue;
      const o = dots.find(x => Math.hypot(x.x - q.x, x.y - q.y) < 46); if (o) o.members.push(t); else dots.push({ ...q, lat: t.lat, lng: t.lng, key: 't' + t.key, members: [t] }); }
    const boxes = [...dots.map(o => [o.x - 18, o.y - 18, o.x + 18, o.y + 18]), ...faces.map(g => [g.x - 34, g.y - 70, g.x + 34, g.y + 36])];
    const clear = b => !boxes.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    if (k > 3.2) dots.forEach(o => { if (o.members.length > 1) return; const wd = o.members[0].city.length * 7.2 + 6;
      // Its name goes under it; where that is taken, beside it or above.
      for (const [side, b] of [['b', [o.x - wd / 2, o.y + 19, o.x + wd / 2, o.y + 36]], ['r', [o.x + 19, o.y - 9, o.x + 21 + wd, o.y + 9]], ['l', [o.x - 21 - wd, o.y - 9, o.x - 19, o.y + 9]], ['t', [o.x - wd / 2, o.y - 37, o.x + wd / 2, o.y - 19]]]) if (clear(b)) { o.named = side; boxes.push(b); break; } });
    const pins = z >= NEAR || L.open ? gather(L.spots.filter(s => z >= NEAR || s.key === L.open?.key).map(s => ({ id: s.id, ...at(s) })).filter(on)).map(g => { const l = g.ids.map(id => L.spots.find(s => s.id === id)); return { key: 'p' + g.ids.join('|'), ids: g.ids, lat: l.reduce((n, p) => n + p.lat, 0) / l.length, lng: l.reduce((n, p) => n + p.lng, 0) / l.length }; }) : [];
    // From afar the big names come from the phone; closer in, from the map.
    const cities = []; const rank = k > 9 ? 3 : k > 4.5 ? 2 : k > 1.9 ? 1 : 0; if (rank && (z < TILES_FROM + 0.2 || !tiles.current)) { const mine = new Set(L.towns.map(t => t.city)); const f = free();
      for (const r of [1, 2, 3]) for (const [name, lat, lng, rk] of CITIES) { if (rk !== r || rk > rank || mine.has(name)) continue; const p = { lat, lng }; if (hid(p)) continue; const q = at(p); if (q.x < f.x0 || q.y < f.y0 || q.x > f.x1 - 20 || q.y > f.y1) continue; const b = [q.x - 5, q.y - 10, q.x + 9 + name.length * 6.3, q.y + 10]; if (!clear(b)) continue; boxes.push(b); cities.push({ name, lat, lng }); } }
    setDrawn({ faces, dots, pins, cities, k, z }); };
  const report = () => { const m = map.current; if (!m) return; const L = live.current; const f = free(); const c = m.getCenter(); const seen = p => { if (hid(p)) return false; const q = m.project([p.lng, p.lat]); return q.x >= f.x0 - 6 && q.x <= f.x1 + 6 && q.y >= f.y0 - 6 && q.y <= f.y1 + 6; };
    L.onView?.({ z: m.getZoom(), k: radius() / base(), center: { lat: c.lat, lng: c.lng }, towns: new Set(L.towns.filter(seen).map(t => t.key)), spots: new Set(L.spots.filter(seen).map(s => s.id)) }); };

  // ---- a touch ----
  // The street under your finger, read from the map already on the phone: nobody is asked.
  const streetAt = ({ lat, lng }) => { const m = map.current; if (!m) return ''; const at = m.project([lng, lat]); let best = '', d = 60;
    for (const f of m.querySourceFeatures('m', { sourceLayer: 'transportation_name' })) { const name = f.properties['name:it'] || f.properties.name; if (!name) continue;
      for (const line of f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : []) { const q = line.map(c => m.project(c));
        for (let k = 1; k < q.length; k++) { const a = q[k - 1], b = q[k]; const vx = b.x - a.x, vy = b.y - a.y; const t = Math.max(0, Math.min(1, ((at.x - a.x) * vx + (at.y - a.y) * vy) / (vx * vx + vy * vy || 1))); const n = Math.hypot(a.x + t * vx - at.x, a.y + t * vy - at.y); if (n < d) { d = n; best = name; } } } }
    return best; };
  const nameOf = f => { const p = f.properties; const [lng, lat] = f.geometry.coordinates; return { name: p['name:it'] || p['name:latin'] || p.name, kind: p.class === 'isolated_dwelling' ? 'hamlet' : p.class, lat, lng }; };
  // The town a street belongs to, from the names on the map around it.
  const townAt = ll => { let best = null, d = Infinity; const own = { city: 7000, town: 2500, village: 600 }; for (const f of map.current.querySourceFeatures('m', { sourceLayer: 'place' })) { if (!(f.properties.class in own)) continue; const t = nameOf(f); const n = metresBetween(ll, t) - own[t.kind]; if (n < d) { d = n; best = t; } } return d < 14000 ? best : null; };
  const touch = ll => { const m = map.current; const at = { lat: ll.lat, lng: ll.lng }; const town = townAt(at); const set = () => live.current.onDrop?.({ ...at, street: streetAt(at), town: townAt(at) || town }); if (m.getZoom() >= 14.5) { set(); const q = m.project([at.lng, at.lat]), f = free(); if (q.y < f.y0 + 120 || q.x < f.x0 + 90 || q.x > f.x1 - 90) go({ ...at, zoom: m.getZoom() }, 420); return undefined; }
    live.current.onDrop?.({ ...at, street: '', town }); go({ ...at, zoom: 15.6 }, 500); m.once('idle', () => { const now = live.current.drop; if (map.current === m && now && now.lat === at.lat && now.lng === at.lng) set(); }); };
  const outside = ({ x, y }) => { const p = map.current.getPadding(), s = dim(); return Math.hypot(x - (s.w + p.left - p.right) / 2, y - (s.h + p.top - p.bottom) / 2) > looks(radius()) * 0.985; };
  const tap = ({ x, y }) => { const m = map.current; if (!m) return undefined; held.current = true; live.current.onTouch?.(); const ll = m.unproject([x, y]); const z = m.getZoom(); if (live.current.focus) return onFocus(null);
    const near2 = m.queryRenderedFeatures([[x - 16, y - 14], [x + 16, y + 14]], { layers: NAMES.filter(id => m.getLayer(id)) }).map(f => ({ f, d: (() => { const q = m.project(f.geometry.coordinates); return Math.hypot(q.x - x, q.y - y); })() })).sort((a, b) => a.d - b.d)[0];
    if (near2) return live.current.onTown?.(nameOf(near2.f)); if (z >= (live.current.open ? 11.8 : 12.6)) return touch(ll);
    // Anywhere else you come closer, right there. Outside the globe there is nothing to come closer to.
    if (outside({ x, y })) return undefined; return go({ lng: ll.lng, lat: ll.lat, zoom: Math.min(13, z + (z < 4 ? 2.2 : 1.8)) }, 520); };
  // Closer, or further, keeping what is under your finger where it is.
  const zoomAt = ({ x, y }, by) => { const m = map.current; if (!m) return; held.current = true; live.current.onTouch?.(); const user = { originalEvent: new Event('zoom') }, duration = still() ? 0 : 320; const c = m.getCenter(), ll = m.unproject([x, y]); const ok = !outside({ x, y });
    if (m.getZoom() > 11.5) return m.easeTo({ zoom: Math.max(m.getMinZoom(), Math.min(18, m.getZoom() + by)), around: ll, duration }, user);
    // On the sphere the middle slides towards the finger by as much as the map grows.
    const q = by > 0 && ok ? geoInterpolate([ll.lng, ll.lat], [c.lng, c.lat])(2 ** -by) : [c.lng, c.lat]; const zoom = Math.max(m.getMinZoom(), zoomFor(radius() * 2 ** by, q[1])); return m.easeTo({ center: q, zoom, duration }, user); };
  // One tap opens, two taps bring closer, two fingers together take away. Nothing is ever opened by the end of a gesture:
  // after two fingers, or a drag, the click that some phones send is not a choice.
  const gestures = el => { let timer = 0, last = null, quiet = 0, f = null; const now = () => performance.now(); const inside = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const down = e => { clearTimeout(timer); if (!f || e.touches.length === e.changedTouches.length) f = { t: now(), most: 0, moved: 0, at: new Map() }; f.most = Math.max(f.most, e.touches.length); for (const t of e.changedTouches) f.at.set(t.identifier, inside(t)); if (e.target.closest?.('.wmAt')) pinned.current = true; };
    const move = e => { if (f) for (const t of e.changedTouches) { const a = f.at.get(t.identifier), b = inside(t); if (a) f.moved = Math.max(f.moved, Math.hypot(a.x - b.x, a.y - b.y)); } };
    const up = e => { if (e.touches.length || !f) return; const g = f; f = null; if (pinned.current) { pinned.current = false; regroup(); }
      if (g.most > 1) { quiet = now() + 450; last = null; if (e.type === 'touchend' && g.most === 2 && g.moved < 12 && now() - g.t < 350) { const [a, b] = [...g.at.values()]; zoomAt({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, -STEP); } } else if (g.moved > 10) { quiet = now() + 350; last = null; } };
    const click = e => { if (!e.isTrusted || e.detail === 0) return; // the keyboard, a screen reader, or the choice below
      e.stopPropagation(); e.preventDefault(); if (now() < quiet) return; clearTimeout(timer); const at = inside(e);
      if (last && now() - last.t < TWICE + 60 && Math.hypot(last.x - at.x, last.y - at.y) < 40) { last = null; zoomAt(at, e.shiftKey ? -STEP : STEP); return; }
      last = { ...at, t: now() }; const hit = e.target.closest?.('.wmAt button'); hit?.classList.add('hit');
      timer = setTimeout(() => { if (!map.current) return; if (!hit) return tap(at); hit.classList.remove('hit'); const b = hit.isConnected ? hit : document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.wmAt button'); return b?.click(); }, TWICE); };
    const on = { touchstart: down, touchmove: move, touchend: up, touchcancel: up }; for (const k in on) el.addEventListener(k, on[k], { capture: true, passive: true }); el.addEventListener('click', click, true);
    return () => { clearTimeout(timer); for (const k in on) el.removeEventListener(k, on[k], { capture: true }); el.removeEventListener('click', click, true); }; };

  useEffect(() => {
    const o = live.current.open; const start = home(); let m; const b = base();
    try { m = new maplibregl.Map({ container: box.current, style: worldStyle(), ...(o?.lat != null ? { center: [o.lng, o.lat], zoom: 9.6 } : { center: [start.lng - 40, 22], zoom: zoomFor(b, 22) }), minZoom: zoomFor(b * 0.9, 60), maxZoom: 18.5, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, doubleClickZoom: false, fadeDuration: 120 }); } catch { onFail(); return undefined; }
    m.touchZoomRotate.disableRotation(); m.keyboard.disableRotation(); m.setPadding(pad()); map.current = m; setHost(m.getCanvasContainer()); const free2 = gestures(box.current);
    let begun = false; const begin = () => { if (begun || map.current !== m) return; begun = true; setReady(true); if (live.current.open?.lat == null) setTimeout(() => { if (map.current === m && !held.current && live.current.open?.lat == null) go(home(), 1400); }, 260); };
    m.on('style.load', () => { import('./lib/globe110m.json').then(j => { const d = j.default || j; if (map.current !== m) return; m.getSource('land')?.setData(fc(d.land.map(x => shape('Polygon', x[2])))); m.getSource('lines')?.setData(fc(d.borders.map(x => shape('LineString', x[2])))); begin(); }).catch(begin);
    });
    const dusk = setInterval(() => place(), 300_000);
    // Closer than a country: finer coastlines, loaded only the first time you get there.
    let fine = false; const finer = () => { if (fine || m.getZoom() < 2.6) return; fine = true; import('./lib/globe50m.json').then(j => { const d = j.default || j; if (map.current !== m) return; m.getSource('land')?.setData(fc(d.land.map(x => shape('Polygon', x[2])))); m.getSource('lines')?.setData(fc(d.borders.map(x => shape('LineString', x[2])))); }).catch(() => { fine = false; }); };
    m.on('sourcedata', e => { if (!tiles.current && e.sourceId === 'm' && e.tile) { tiles.current = true; regroup(); } });
    // A piece of the map that did not arrive (a tunnel, a lift) is asked for again, three times at most.
    const again = new Map(); m.on('error', e => { const id = e.tile?.tileID?.canonical; if (!id || e.sourceId !== 'm') return; const k = `${id.z}/${id.x}/${id.y}`; const n = (again.get(k) || 0) + 1; again.set(k, n); if (n < 4) setTimeout(() => { if (map.current === m) m.refreshTiles('m', [id]); }, 1200 * n); });
    m.on('error', e => { if (!begun && /webgl|context/i.test(String(e?.error?.message))) onFail(); });
    let last = 0; m.on('render', place); m.on('zoom', () => { const t = performance.now(); if (t - last > 140) { last = t; regroup(); } });
    m.on('moveend', e => { finer(); regroup(); report(); const L = live.current; const z = m.getZoom();
      if (!e.originalEvent) return; const f = free(); const w = f.x1 - f.x0, h = f.y1 - f.y0;
      // Moving away from a town closes its page: the list goes back to what you are looking at.
      if (L.open?.lat != null) { const about = p => { const q = m.project([p.lng, p.lat]); return q.x > f.x0 - w * 0.4 && q.x < f.x1 + w * 0.4 && q.y > f.y0 - h * 0.4 && q.y < f.y1 + h * 0.4; }; if (z < 8.6 || ![L.open, ...L.spots.filter(s => s.key === L.open.key)].some(about)) L.onAway?.(); }
      // Back to the whole world: it comes to rest in the middle of what the sheet leaves free.
      if (radius() < base() * 1.7) { const a = m.getPadding(), c = pad(1); if (Math.abs(a.bottom - c.bottom) + Math.abs(a.top - c.top) + Math.abs(a.left - c.left) > 4) m.easeTo({ padding: c, duration: still() ? 0 : 420 }); } });
    m.on('movestart', e => { if (e.originalEvent) { held.current = true; live.current.onTouch?.(); } });
    const ro = new ResizeObserver(() => { m.resize(); m.setMinZoom(zoomFor(base() * 0.9, 60)); regroup(); report(); }); ro.observe(box.current);
    if (import.meta.env.DEV) window.__worldMap = m;
    return () => { clearInterval(dusk); free2(); ro.disconnect(); map.current = null; m.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (hand) hand.current = { whole: () => { const c = map.current?.getCenter(); if (c) go({ lng: c.lng, lat: Math.max(-20, Math.min(28, c.lat)), r: base() }); }, home: () => go(home()), fly: (p, zoom) => go({ ...p, zoom }),
    // Coming closer with the button, the place of yours near the middle does not slip away.
    closer: () => { const m = map.current; if (!m) return; const z = m.getZoom(); const f = free(); const mx = (f.x0 + f.x1) / 2, my = (f.y0 + f.y1) / 2; const n = z > 12 ? null : live.current.towns.filter(t => !hid(t)).map(t => { const q = m.project([t.lng, t.lat]); return { t, d: Math.hypot(q.x - mx, q.y - my) }; }).filter(x => x.d < 130).sort((a, b) => a.d - b.d)[0]; const c = n?.t || m.getCenter(); go({ lng: c.lng, lat: c.lat, zoom: z + 1.3 }, 420); },
    back: () => { const m = map.current; if (m) go({ lng: m.getCenter().lng, lat: m.getCenter().lat, zoom: Math.max(m.getMinZoom(), m.getZoom() - 1.5) }, 420); } };

  // ---- when what you all have changes ----
  const whoKey = people.map(p => `${p.id}${p.lat},${p.lng}`).join('|'); const townKey = towns.map(t => `${t.key}${t.lat},${t.lng}`).join('|'); const spotKey = spots.map(s => `${s.id}@${s.lat},${s.lng}`).join(' ');
  useEffect(() => { if (!ready) return; regroup(); report(); }, [ready, whoKey, townKey, spotKey, room, left, open?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = useRef(true); useEffect(() => { if (!ready) return; if (first.current) { first.current = false; return; } if (!held.current && !live.current.open) go(home(), 1100); }, [ready, whoKey, towns.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) map.current?.getSource('lit')?.setData(fc((lit || []).map(l => shape('MultiPolygon', l.shape, { mine: l.mine })))); }, [ready, lit]);
  useEffect(() => { const m = map.current; if (!ready || !m) return; const mine = towns.map(({ city, lat, lng }) => ({ city, lat, lng })); NAMES.forEach(id => m.getLayer(id) && m.setFilter(id, nameFilter(id, mine))); }, [ready, townKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // A town is opened: down to it, on its places if it has any. Those found later join in: the view moves only if one of
  // them is out of sight, and never once you have moved the map or chosen a place yourself.
  const mine = open ? spots.filter(s => s.key === open.key) : []; const mineKey = mine.map(s => `${s.id}@${s.lat},${s.lng}`).join(' ');
  const toTown = () => { const o = live.current.open; if (!o || o.lat == null) return; const l = live.current.spots.filter(s => s.key === o.key); if (l.length > 1) fit(l, 15, 900); else if (l.length) fit([o, l[0]], 14.4, 900); else go({ lng: o.lng, lat: o.lat, zoom: SIZE[o.kind] || 12.6 }); };
  useEffect(() => { if (!ready || !open || open.lat == null) return; held.current = false; if (!live.current.sel && !live.current.drop) toTown(); }, [ready, open?.key, open?.lat]); // eslint-disable-line react-hooks/exhaustive-deps
  const view = () => { const { near: here, open: o } = live.current; const l = live.current.spots.filter(s => (o ? s.key === o.key : here && metresBetween(s, here) < 11000)); if (!here) return l.length ? fit(l) : undefined; if (!l.length) return go({ ...here, zoom: 12.4 }); return fit([here, ...[...l].sort((a, b) => metresBetween(a, here) - metresBetween(b, here)).slice(0, 4)], 16); };
  useEffect(() => { if (!mine.length) return undefined; let on = true; const look = () => { const m = map.current; if (!on || !m || held.current) return; if (m.isMoving()) { m.once('moveend', () => setTimeout(look, 60)); return; } const f = free(); const seen = p => { const q = m.project([p.lng, p.lat]); return q.x > f.x0 + 12 && q.x < f.x1 - 12 && q.y > f.y0 + 12 && q.y < f.y1 - 6; }; if (live.current.near || live.current.spots.some(p => p.key === live.current.open?.key && !seen(p))) view(); }; const t = setTimeout(look, 350); return () => { on = false; clearTimeout(t); }; }, [mineKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const m = map.current; const p = sel && spots.find(x => x.id === sel); if (ready && m && p) { held.current = true; go({ lng: p.lng, lat: p.lat, zoom: Math.max(m.getZoom(), 15) }, 500); } }, [sel, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (near && ready) { held.current = false; view(); } }, [near, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- trips: the real route over the globe, from the departure to the arrival, and a little plane on it ----
  const trips = useMemo(() => people.filter(p => p.mode === 'going' && p.from && far(p, p.from) > 0.01).map(p => { const f = geoInterpolate([p.from.lng, p.from.lat], [p.lng, p.lat]); const n = Math.max(24, Math.round(far(p, p.from) * 60)); return { p, id: `wmt-${p.id}`, a: p.from, arrived: p.startsOn && p.startsOn < new Date().toISOString().slice(0, 10), pts: Array.from({ length: n + 1 }, (_, i) => { const [lng, lat] = f(i / n); return { lng, lat }; }) }; }), [whoKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(place);
  const hold = (key, at) => el => { if (el) { el.__at = at; els.current.set(key, el); } else els.current.delete(key); };
  const [settled, setSettled] = useState(false); useEffect(() => { const t = setTimeout(() => setSettled(true), 2100); return () => clearTimeout(t); }, []);

  const isOn = id => !!focus && focus.includes(id); const stories = p => (onStory ? storyCount(p) : 0);
  const focusOn = p => { onFocus([p.id]); if (p.from && far(p, p.from) > 0.01) return go(frameOn([p]), 850); const r = Math.max(radius() * (p.lat ? 1.6 : 1), base() * 7); return go({ lng: p.lng, lat: p.lat, r: Math.min(base() * 22, r) }, 850); };
  const openFace = g => { if (g.members.length === 1) { const p = g.members[0]; const alone = focus?.length === 1 && focus[0] === p.id; if (!alone) focusOn(p); if (stories(p) || (onStory && p.place)) onStory(p); else if (alone) { onFocus(null); go(home(), 800); } return; }
    // Different cities that a closer look can separate: come closer. The same city: the cards show only them.
    const to = frameOn(g.members); if (to.r > radius() * 1.2) { onFocus(null); go(to, 800); return; } const ids = g.members.map(p => p.id); onFocus(focus?.length === ids.length && ids.every(isOn) ? null : ids); };
  const openDot = d => { if (d.members.length === 1) return onPlace(d.members[0].key); const span = Math.max(...d.members.map(t => far(t, d.members[0]))); if (span < 1e-6) return onPlace(d.members[0].key); return radius() < base() * 14 ? go({ ...frameOn(d.members), r: Math.max(frameOn(d.members).r, radius() * 1.8) }, 800) : fit(d.members, 12, 700); };
  const openPin = g => { const m = map.current; if (g.ids.length === 1) return onSpot(g.ids[0]); const l = g.ids.map(id => spots.find(s => s.id === id)).filter(Boolean);
    // The same address: nothing to open any further, so the first of them is chosen, then the next.
    if (Math.max(...l.map(p => Math.hypot(p.lat - g.lat, p.lng - g.lng))) < 0.00012 || m.getZoom() > 17.8) { const k = l.findIndex(p => p.id === sel); return onSpot(l[(k + 1) % l.length].id); } return fit(l, 18, 500); };
  const size = Math.min(1.2, Math.max(0.85, 0.8 + drawn.k * 0.05)); const dim2 = focus ? ' dim' : '';

  return <div className={'worldMap' + (ready ? ' ready' : '') + (drawn.z >= NEAR ? ' streets' : '')}>
    <i className="wmBall" ref={ball} aria-hidden="true" />
    <div className="cmCanvas" ref={box} role="application" aria-label="Mappa del mondo: tocca un nome per aprirlo" />
    {/* Inside the map and not over it: a finger that goes down on a portrait still moves and zooms the map. */}
    {host && createPortal(<>
    <i className="wmShade" ref={shade} aria-hidden="true" />
    <svg className="fmSvg wmRoutes" aria-hidden="true">{ready && drawn.z < NEAR && trips.map((t, i) => <g key={t.id} ref={el => { if (el) routes.current.set(t.id, { el, pts: t.pts, a: t.a }); else routes.current.delete(t.id); }} className={'fmTrip' + (t.p.me ? ' mine' : '') + (isOn(t.p.id) ? ' on' : dim2)} style={{ '--i': i }}>
      <path data-route="" className="fmTripGlow" pathLength="1" /><path data-route="" id={t.id} className="fmTripLine" pathLength="1" />{!still() && <path data-route="" className="fmTripFlow" pathLength="1" />}<circle className="fmFrom" r={4.2} />
      {!t.arrived && <g className="fmPlane"><path d={PLANE} transform="scale(1.25)" />{still() ? <animateMotion dur="1ms" fill="freeze" keyPoints="0.5;0.5" keyTimes="0;1" rotate="auto"><mpath href={'#' + t.id} /></animateMotion> : <animateMotion dur={`${5 + i * 0.7}s`} begin="1.8s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .55 1"><mpath href={'#' + t.id} /></animateMotion>}</g>}
    </g>)}</svg>
    <div className={'cmPins fmPins' + (settled ? ' settled' : '')}>
      {near && drawn.z > 6 && <span className="wmAt" ref={hold('near', near)}><span className="cmMe" aria-hidden="true"><i /></span></span>}
      {drawn.cities.map(c => <span key={'c' + c.name} className="wmAt" ref={hold('c' + c.name, c)}><button type="button" className="fmCity" aria-label={`Apri ${c.name}`} onClick={() => onTown({ name: c.name, kind: 'city', lat: c.lat, lng: c.lng })}><i aria-hidden="true" />{c.name}</button></span>)}
      {drawn.dots.map(d => { const n = d.members.length; const t = towns.find(x => x.key === d.members[0].key) || d.members[0]; return <span key={d.key} className="wmAt" ref={hold(d.key, d)}><button type="button" className={'fmSpot' + (n > 1 ? ' many' : '') + (d.members.some(x => towns.find(y => y.key === x.key)?.fresh) ? ' fresh' : '') + dim2} aria-label={n > 1 ? `${n} luoghi vicini: ${d.members.slice(0, 3).map(p => p.city).join(', ')}` : `${t.city}, ${t.line}`} onClick={() => openDot(d)}><span className="fsFace" aria-hidden="true">{n > 1 ? n : t.img ? <img src={t.img} alt="" /> : t.face || <MapPin size={15} />}</span>{d.named && <span className={`fsName ${d.named}`} aria-hidden="true">{t.city}</span>}</button></span>; })}
      {drawn.pins.map(g => { const l = g.ids.map(id => spots.find(s => s.id === id)).filter(Boolean); if (!l.length) return null; const p = l[0]; const many = l.length > 1; const on = l.some(x => x.id === sel); const Icon = ICON[p.group] || MapPin; const face = !many && p.face;
        return <span key={g.key} className={'wmAt' + (on ? ' up' : '')} ref={hold(g.key, g)}><button type="button" className={'cmPin' + (many ? ' many' : face ? ' face' : '') + (on ? ' on' : '')} aria-pressed={on} aria-label={many ? `${l.length} posti vicini: ${l.slice(0, 3).map(x => x.title).join(', ')}` : p.label} onClick={() => openPin(g)}>
          <span className="cmDot" aria-hidden="true">{many ? l.length : face || <Icon size={16} strokeWidth={2} />}</span>
          {!many && p.tried && <span className="cmTried" aria-hidden="true"><Check size={9} strokeWidth={4} /></span>}
          {on && !many && <span className="cmName" aria-hidden="true">{p.title}</span>}
        </button></span>; })}
      {drawn.faces.map(g => { const list = g.members.map(m => people.find(p => p.id === m.id)).filter(Boolean); const p = list[0]; if (!p) return null; const on = list.some(m => isOn(m.id));
        if (list.length > 1) { const names = list.map(m => (m.me ? 'tu' : m.first)); const same = list.every(m => m.place === p.place); const shown = list.slice(0, 3);
          return <span key={g.key} className="wmAt" ref={hold(g.key, g)}><button type="button" className={'fmGroup' + (on ? ' on' : dim2)} style={{ '--s': size }} aria-label={`${same ? `A ${p.place}` : 'Qui vicino'}: ${names.slice(0, -1).join(', ')} e ${names.at(-1)}`} onClick={() => openFace({ ...g, members: list })}><span className="fgFaces" aria-hidden="true">{shown.map(m => <span key={m.id} className={'fgAv' + (m.me ? ' me' : '') + (stories(m) ? ' hasStory' : '')}>{m.face}</span>)}{list.length > 3 && <span className="fgAv fgMore">+{list.length - 3}</span>}</span></button></span>; }
        const n = stories(p);
        return <span key={g.key} className="wmAt" ref={hold(g.key, g)}><button type="button" className={'fmPin' + (p.me ? ' me' : '') + (p.mode === 'going' ? ' going' : '') + (n ? ' hasStory' : '') + (on ? ' on' : dim2)} style={{ '--s': size }} aria-label={(p.me ? `Tu, ${p.label}` : p.label) + (n ? `, ${n} ${n === 1 ? 'posto salvato' : 'posti salvati'} a ${p.place}` : '')} onClick={() => openFace({ ...g, members: list })}>
          {p.mode !== 'going' && <span className="fmPulse" aria-hidden="true" />}<span className="fmFace" aria-hidden="true">{p.face}</span>{p.mode === 'going' && <span className="fmBadge" aria-hidden="true"><Plane size={11} /></span>}<span className="fmTail" aria-hidden="true" />
          {(on || (g.room && drawn.k > 2.5)) && <span className="fmLabel" aria-hidden="true">{`${p.me ? 'Tu' : p.first} · ${p.fromName && p.mode === 'going' ? `${p.fromName} → ${p.place}` : p.place}`}</span>}
        </button></span>; })}
      {drop && <span className="wmAt up" ref={hold('drop', drop)}><span className="cmDrop"><i aria-hidden="true" /><button type="button" onClick={onAdd} aria-label={`Aggiungi un posto${drop.street ? ` in ${drop.street}` : ' qui'}`}>{drop.street && <span>{drop.street}</span>}<b><Plus size={15} strokeWidth={2.2} aria-hidden="true" />Aggiungi</b></button></span></span>}
    </div></>, host)}
  </div>;
}
