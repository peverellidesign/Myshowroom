import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, Globe, MapPin, Plane, LocateFixed, Plus, Minus, Navigation, Maximize2, Camera } from 'lucide-react';
import { geoOrthographic, geoPath, geoGraticule10, geoDistance, geoInterpolate, geoCircle } from 'd3-geo';
import { CITIES, TOWNS } from './lib/worldCities.js';
import { countryOf } from './lib/world.js';

// Amici nel mondo: a globe you turn with a finger, a portrait on each city where a friend
// is (or is going), and one card per friend underneath. Only cities, never a position:
// the same thing friends already see in the chats.

const D = 180 / Math.PI;
const CITY_LL = CITIES.map(([name, lat, lon, rank]) => ({ name, ll: [lon, lat], rank }));
const KNOWN_LL = new Map([...CITIES, ...TOWNS].map(([name, lat, lon]) => [name, { ll: [lon, lat] }]));
const GRAT = geoGraticule10();
const SPHERE = { type: 'Sphere' };
// Where it is night right now: the point under the sun from the clock, then a circle
// around the opposite point. Three circles give the twilight a soft edge.
function nightAt(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const day = (date - start) / 864e5;
  const decl = 23.44 * Math.sin(2 * Math.PI * (284 + day) / 365);
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60;
  const sunLon = -15 * (hours - 12);
  const anti = [((sunLon + 360) % 360) - 180, -decl];
  return [-0.8, 6, 12].map(dep => geoCircle().center(anti).radius(90 - dep).precision(3)());
}
// Only the pieces of land that face you are drawn: close to a city, that's a handful.
const visible = (list, center, reach) => list.filter(([c, r]) => geoDistance(c, center) < reach + r + 0.03).map(x => x[2]);
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const PLANE = 'M8 0C8 .7 7.2 1 6.2 1H2.6L-1.6 7H-3.6L-1.2 1H-4.6L-6.2 3H-7.8L-6.8 0L-7.8-3H-6.2L-4.6-1H-1.2L-3.6-7H-1.6L2.6-1H6.2C7.2-1 8-.7 8 0Z';
const today = () => new Date().toISOString().slice(0, 10);
const clampLat = l => Math.max(-72, Math.min(78, l));
const wrapLon = l => ((l + 540) % 360) - 180;

export default function FriendMap({ people, me, coordsOf, onAdvise, onOpen, onClose, onWhere, inline, onExpand, onPhoto, storyCount = () => 0, onStory, places = [], onPlace, goTo = '', onSearch, total = 0, onNear, nearBusy = false, onCity, moves = [], onMoveCard }) {
  const uid = useId().replace(/:/g, '');
  const frame = useRef(null);
  const cards = useRef(null);
  const [size, setSize] = useState({ w: 390, h: 520 });
  const [coords, setCoords] = useState({});
  const [sel, setSel] = useState(null); // ids of the friends in focus
  const isSel = id => !!sel && sel.includes(id);
  const selRef = useRef(null);
  useEffect(() => { selRef.current = sel; }, [sel]);
  const [world, setWorld] = useState(null);
  const [hi, setHi] = useState(null);
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setClock(new Date()), 60000); return () => clearInterval(t); }, []);
  const night = useMemo(() => nightAt(clock), [clock]);
  useEffect(() => { let on = true; import('./lib/globe110m.json').then(m => { if (on) setWorld(m.default || m); }).catch(() => {}); return () => { on = false; }; }, []);
  // The countries you and your friends have kept something in: the world lights up as the memory grows.
  const [lands, setLands] = useState(null);
  useEffect(() => { let on = true; import('./lib/countries110m.json').then(m => { if (on) setLands(m.default || m); }).catch(() => {}); return () => { on = false; }; }, []);
  const anim = useRef(0);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Coordinates of every city on the map (cached on the phone after the first time).
  useEffect(() => {
    let on = true;
    const places = [...new Set([...people.flatMap(p => [p.place, p.from]), me?.place, me?.from].filter(Boolean))];
    places.forEach(pl => coordsOf(pl).then(c => { if (on && c) setCoords(m => ({ ...m, [pl.toLowerCase()]: c })); }).catch(() => {}));
    return () => { on = false; };
  }, [people, me, coordsOf]);

  // Your own places: the big cities are drawn from the phone, the others are looked up by name, one at a time.
  const placeKey = places.map(p => p.city).join('|');
  useEffect(() => {
    let on = true;
    (async () => { for (const { city } of places) { if (!on) return; const known = KNOWN_LL.get(city); const c = known ? { lon: known.ll[0], lat: known.ll[1] } : await coordsOf(city).catch(() => null); if (on && c) setCoords(m => (m[city.toLowerCase()] ? m : { ...m, [city.toLowerCase()]: c })); } })();
    return () => { on = false; };
  }, [placeKey, coordsOf]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const el = frame.current; if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKey = e => { if (e.key !== 'Escape') return; if (selRef.current) { selRef.current = null; setSel(null); } else if (!inline) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const at = place => { const c = place && coords[place.toLowerCase()]; return c ? [c.lon, c.lat] : null; };
  const pins = useMemo(() => {
    const list = people.map(p => ({ ...p, ll: at(p.place), fromLL: p.from ? at(p.from) : null })).filter(p => p.ll);
    if (me?.place && at(me.place)) list.push({ ...me, me: true, ll: at(me.place), fromLL: me.from ? at(me.from) : null });
    return list;
  }, [people, me, coords]); // eslint-disable-line react-hooks/exhaustive-deps

  // The view: where the globe looks (lon, lat) and how big it is (radius in pixels).
  const base = Math.max(80, Math.min(size.w, size.h) / 2 - 24);
  const S_MAX = base * 22;
  const [view, setViewState] = useState({ lon: 10, lat: 30, s: base });
  const viewRef = useRef(view);
  const raf = useRef(0);
  const live = v => { viewRef.current = v; if (!raf.current) raf.current = requestAnimationFrame(() => { raf.current = 0; setViewState(viewRef.current); }); };
  const fit = v => ({ lon: wrapLon(v.lon), lat: clampLat(v.lat), s: Math.max(base * 0.8, Math.min(S_MAX, v.s)) });
  const setView = v => live(fit(v));
  const moving = on => frame.current?.classList.toggle('moving', on);

  const fly = (target, ms = 900) => {
    cancelAnimationFrame(anim.current);
    const from = viewRef.current; const to = fit(target);
    if (reduce || !ms) { live(to); return; }
    const a = [from.lon, from.lat], b = [to.lon, to.lat];
    const path = geoInterpolate(a, b); const ang = geoDistance(a, b);
    // a long way: rise above the globe, then come down where you're going
    const l0 = Math.log(from.s), l1 = Math.log(to.s);
    const mid = ang > 0.2 ? Math.log(Math.max(base, Math.min(from.s, to.s) / (1 + ang * 4))) : (l0 + l1) / 2;
    const dip = Math.max(0, (l0 + l1) / 2 - mid);
    const t0 = performance.now(); const dur = ms + Math.min(500, ang * 400);
    const step = now => {
      const t = ease(Math.min(1, (now - t0) / dur));
      const c = path(t);
      live({ lon: c[0], lat: c[1], s: Math.exp(l0 + (l1 - l0) * t - dip * Math.sin(Math.PI * t)) });
      if (t < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  // Frame the friends so that every portrait stands on its own: close enough that two
  // nearby cities don't overlap, far enough that everyone (and every trip) stays in view.
  const frameOn = list => {
    const ptsAll = list.flatMap(p => (p.fromLL ? [p.ll, p.fromLL] : [p.ll]));
    if (!ptsAll.length) return { ...viewRef.current, s: base };
    let x = 0, y = 0, z = 0;
    ptsAll.forEach(([lo, la]) => { const a = lo / D, b = la / D; x += Math.cos(b) * Math.cos(a); y += Math.cos(b) * Math.sin(a); z += Math.sin(b); });
    const c = [Math.atan2(y, x) * D, Math.atan2(z, Math.hypot(x, y)) * D];
    const dmax = Math.max(...ptsAll.map(p => geoDistance(p, c)));
    let dmin = Infinity;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const d = geoDistance(list[i].ll, list[j].ll); if (d > 0.0004 && d < dmin) dmin = d; }
    const room = Math.max(60, Math.min(size.w - 150, size.h - 230) / 2);
    const sFit = dmax > 1e-4 ? room / Math.sin(Math.min(dmax, Math.PI / 2)) : Infinity;
    const sSep = Number.isFinite(dmin) ? 70 / dmin : 0;
    const sDef = base * (list.length > 1 ? 3 : 5);
    const trip = list.length === 1 && list[0].fromLL;
    let s = trip ? Math.min(sFit, S_MAX) : Math.min(Math.max(sDef, sSep), sFit, S_MAX);
    if (dmax > 1.3) s = base;
    s = Math.max(s, base);
    // portraits stand above their city
    // the whole globe is seen upright, never from above the Pole: whoever is far apart stays at its two sides
    return { lon: c[0], lat: s > base * 1.05 ? c[1] + (26 / s) * D : Math.max(-20, Math.min(28, c[1])), s };
  };
  const spots = useMemo(() => places.map(p => ({ ...p, ll: at(p.city) })).filter(p => p.ll), [places, coords]); // eslint-disable-line react-hooks/exhaustive-deps
  const allBox = () => frameOn(pins.length ? pins : spots.slice(0, 6));

  // First the whole globe, slowly turning towards the friends.
  const placedKey = pins.length ? pins.map(p => p.id + p.place).join('|') : `s${spots.length}`;
  const started = useRef(false);
  useEffect(() => {
    if (!size.w) return undefined;
    if (!started.current) { started.current = true; const f = frameOn(pins); live({ lon: f.lon - 40, lat: 25, s: base }); }
    const t = setTimeout(() => fly(allBox(), 1400), pins.length || spots.length ? 450 : 0);
    return () => clearTimeout(t);
  }, [placedKey, size.w, size.h]); // eslint-disable-line react-hooks/exhaustive-deps

  const z = view.s / base; // 1 = the whole globe
  // Closer than a country: finer coastlines, loaded only the first time you get there.
  useEffect(() => { if (z > 2.2 && !hi) import('./lib/globe50m.json').then(m => setHi(m.default || m)).catch(() => {}); }, [z > 2.2]); // eslint-disable-line react-hooks/exhaustive-deps

  const center = [view.lon, view.lat];
  const proj = useMemo(() => geoOrthographic().scale(view.s).translate([size.w / 2, size.h / 2]).rotate([-view.lon, -view.lat]).clipAngle(90).precision(0.6), [view, size.w, size.h]);
  const pathOf = useMemo(() => geoPath(proj), [proj]);
  const reach = Math.asin(Math.min(1, Math.hypot(size.w, size.h) / 2 / view.s));
  const data = hi && z > 2.2 ? hi : world;
  const paths = useMemo(() => {
    if (!data) return null;
    return {
      land: pathOf({ type: 'MultiPolygon', coordinates: visible(data.land, center, reach) }) || '',
      borders: pathOf({ type: 'MultiLineString', coordinates: visible(data.borders, center, reach) }) || '',
    };
  }, [pathOf, data]); // eslint-disable-line react-hooks/exhaustive-deps
  const landOf = useRef(new Map()); // city → its country, worked out once
  const litLands = useMemo(() => { if (!lands) return []; const m = new Map(); const look = (ll, city) => { if (!landOf.current.has(city)) landOf.current.set(city, countryOf(ll, lands)); return landOf.current.get(city); };
    spots.forEach(p => { const c = look(p.ll, p.city); if (c) m.set(c, m.get(c) || !!p.mine); }); pins.forEach(p => { const c = look(p.ll, p.place); if (c) m.set(c, m.get(c) || !!p.me); });
    return lands.filter(c => m.has(c[0])).map(c => ({ name: c[0], c: c[1], r: c[2], shape: { type: 'MultiPolygon', coordinates: c[3] }, mine: m.get(c[0]) })); }, [lands, spots, pins]);
  const litD = useMemo(() => litLands.filter(l => geoDistance(l.c, center) < reach + l.r + .03).map(l => ({ name: l.name, mine: l.mine, d: pathOf(l.shape) || '' })), [litLands, pathOf]); // eslint-disable-line react-hooks/exhaustive-deps
  const litShow = Math.max(0, Math.min(1, (11 - z) / 5)); // close to a city the streets matter, not the country
  const grat = useMemo(() => pathOf(GRAT) || '', [pathOf]);
  const nightD = useMemo(() => night.map(g => pathOf(g) || ''), [pathOf, night]);
  const sphere = useMemo(() => pathOf(SPHERE) || '', [pathOf]);
  const facing = ll => geoDistance(ll, center) < Math.PI / 2 - 0.03;
  const toScreen = ll => { const q = proj(ll); return { left: q[0], top: q[1] }; };

  // ---- gestures: turn, pinch, wheel, double tap, with a little inertia ----
  const pan = (v, dx, dy) => ({ ...v, lon: v.lon - (dx / (v.s * Math.max(0.25, Math.cos(v.lat / D)))) * D, lat: v.lat + (dy / v.s) * D });
  const zoomed = (v, factor, px, py) => {
    const p0 = geoOrthographic().scale(v.s).translate([size.w / 2, size.h / 2]).rotate([-v.lon, -v.lat]);
    const ll = p0.invert([px, py]);
    const nv = fit({ ...v, s: v.s * factor });
    if (!ll || geoDistance(ll, [v.lon, v.lat]) > Math.PI / 2) return nv;
    const q = geoOrthographic().scale(nv.s).translate([size.w / 2, size.h / 2]).rotate([-nv.lon, -nv.lat])(ll);
    return fit(pan(nv, px - q[0], py - q[1]));
  };
  const zoomAt = (factor, px, py) => live(zoomed(viewRef.current, factor, px, py));
  const pts = useRef(new Map());
  const gest = useRef({ moved: false, vel: [0, 0], t: 0, pinch: null, tap: 0 });
  const local = e => { const r = frame.current.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const onDown = e => {
    cancelAnimationFrame(anim.current);
    moving(true);
    pts.current.set(e.pointerId, local(e));
    gest.current.moved = false; gest.current.vel = [0, 0]; gest.current.t = performance.now();
    if (pts.current.size === 2) { const [a, b] = [...pts.current.values()]; gest.current.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; }
  };
  const onMove = e => {
    if (!pts.current.has(e.pointerId)) return;
    const prev = pts.current.get(e.pointerId); const cur = local(e);
    pts.current.set(e.pointerId, cur);
    if (pts.current.size === 2 && gest.current.pinch) {
      const [a, b] = [...pts.current.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (viewRef.current.s >= S_MAX * 0.985) gest.current.pinch.in = (gest.current.pinch.in || 1) * (d / gest.current.pinch.d); // still opening, at the end of the zoom
      zoomAt(d / gest.current.pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      gest.current.pinch.d = d; gest.current.moved = true; return;
    }
    const dx = cur[0] - prev[0], dy = cur[1] - prev[1];
    if (!gest.current.moved && Math.hypot(dx, dy) < 2) return;
    if (!gest.current.moved) frame.current.setPointerCapture?.(e.pointerId);
    gest.current.moved = true;
    setView(pan(viewRef.current, dx, dy));
    const now = performance.now(); const dt = Math.max(1, now - gest.current.t);
    gest.current.vel = [dx / dt, dy / dt]; gest.current.t = now;
  };
  const onUp = e => {
    const p = pts.current.get(e.pointerId);
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) { if (gest.current.pinch?.in > 1.25) { gest.current.pinch = null; pts.current.clear(); moving(false); if (goIn()) return; } gest.current.pinch = null; }
    if (pts.current.size > 0) return;
    const moved = gest.current.moved;
    if (moved && !reduce) {
      let [vx, vy] = gest.current.vel; let last = performance.now();
      const glide = now => {
        const dt = now - last; last = now; vx *= Math.pow(0.94, dt / 16); vy *= Math.pow(0.94, dt / 16);
        if (Math.hypot(vx, vy) < 0.02) { moving(false); return; }
        setView(pan(viewRef.current, vx * dt, vy * dt));
        anim.current = requestAnimationFrame(glide);
      };
      anim.current = requestAnimationFrame(glide);
      return;
    }
    moving(false);
    if (moved) return;
    const svg = frame.current.querySelector('svg');
    if (p && svg && svg.contains(e.target)) {
      // a tap on the globe leaves the focus; a double tap comes closer
      const now = performance.now();
      if (selRef.current) { setSel(null); gest.current.tap = 0; return; }
      if (now - gest.current.tap < 320) { gest.current.tap = 0; fly(zoomed(viewRef.current, 2, p[0], p[1]), 450); }
      else gest.current.tap = now;
    }
  };
  const onWheel = e => { e.preventDefault(); cancelAnimationFrame(anim.current); const [px, py] = local(e); zoomAt(Math.exp(-e.deltaY * 0.0022), px, py); };
  useEffect(() => { const el = frame.current; if (!el) return undefined; el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel); });
  // As close as the world goes: one more step in and you are on the streets of the city under your eyes.
  const underEyes = max => { const mid = [size.w / 2, size.h / 2]; return dots.flatMap(d => d.members).map(d => { const c = coords[d.city.toLowerCase()]; const q = c && proj([c.lon, c.lat]); return { d, c, far: q ? Math.hypot(q[0] - mid[0], q[1] - mid[1]) : 1e9 }; }).filter(x => x.far <= max).sort((a, b) => a.far - b.far)[0]; };
  const goIn = () => { const one = viewRef.current.s < S_MAX * 0.985 ? null : underEyes(150); if (one) onPlace?.(one.d); return !!one; };
  // «+» comes closer to the city of yours near the middle of the screen, so that it does not slip away on the way in.
  const comeCloser = () => { if (goIn()) return; const v = viewRef.current; const to = underEyes(130)?.c; fly({ ...v, ...(to ? { lon: to.lon, lat: to.lat } : {}), s: v.s * 2 }, 420); };
  const swallowClick = e => { if (gest.current.moved) { e.stopPropagation(); e.preventDefault(); gest.current.moved = false; } };
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem('mt_globe_hint'); } catch { return true; } });
  useEffect(() => { if (!hint) return undefined; const t = setTimeout(() => { setHint(false); try { localStorage.setItem('mt_globe_hint', '1'); } catch { /* ok */ } }, 4200); return () => clearTimeout(t); }, [hint]);

  // Neighbours share one marker until you zoom in: a small capsule of faces, no names.
  // Friends on the other side of the world wait there until you turn the globe.
  const groups = useMemo(() => {
    const out = [];
    pins.filter(p => facing(p.ll)).forEach(p => {
      const s2 = toScreen(p.ll);
      const g = out.find(g => Math.hypot(g.left - s2.left, g.top - s2.top) < 50);
      if (g) g.members.push(p); else out.push({ ...s2, members: [p], ll: p.ll });
    });
    out.forEach(g => { g.members.sort((a, b) => (a.me ? 1 : 0) - (b.me ? 1 : 0)); g.key = g.members.map(m => m.id).sort().join('-');
      if (g.members.length > 1) { const pts = g.members.map(m => toScreen(m.ll)); g.left = pts.reduce((k, q) => k + q.left, 0) / pts.length; g.top = pts.reduce((k, q) => k + q.top, 0) / pts.length; } });
    // A name under a portrait only where it has room: labels never sit on top of each other.
    return out.map((g, _, all) => ({ ...g, room: !all.some(o => o !== g && Math.abs(o.left - g.left) < 150 && o.top - g.top > -30 && o.top - g.top < 90) }));
  }, [pins, proj]); // eslint-disable-line react-hooks/exhaustive-deps

  // A small round photo on every city you know something about. Close together they become one, with how many they are:
  // nothing disappears and nothing piles up. Under a portrait they give way: the list still has them.
  const dots = useMemo(() => { const out = [];
    for (const p of spots) { if (!facing(p.ll)) continue; const s2 = toScreen(p.ll);
      if (s2.left < -60 || s2.top < -60 || s2.left > size.w + 60 || s2.top > size.h + 60 || groups.some(g => Math.abs(g.left - s2.left) < 44 && s2.top - g.top > -74 && s2.top - g.top < 24)) continue;
      const near = out.find(o => Math.hypot(o.left - s2.left, o.top - s2.top) < 46); if (near) near.members.push(p); else out.push({ ...p, ...s2, members: [p] }); }
    const boxes = [...out.map(o => [o.left - 18, o.top - 18, o.left + 18, o.top + 18]), ...groups.map(g => [g.left - 34, g.top - 70, g.left + 34, g.top + 12])];
    if (viewRef.current.s / base > 3.2) out.forEach(o => { if (o.members.length > 1) return; const w = o.city.length * 3.7 + 4; const b = [o.left - w, o.top + 19, o.left + w, o.top + 35]; if (boxes.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])) return; o.named = true; boxes.push(b); });
    return Object.assign(out, { boxes }); }, [spots, groups]); // eslint-disable-line react-hooks/exhaustive-deps
  const openDot = d => { if (d.members.length === 1) return onPlace?.(d); const t = frameOn(d.members); if (t.s > viewRef.current.s * 1.15) fly(t, 800); else onSearch?.(); };
  // A city opened from the list: the globe turns there behind its page.
  useEffect(() => { const p = goTo && spots.find(x => x.key === goTo); if (p) { setSel(null); fly(frameOn([p]), 900); } }, [goTo]); // eslint-disable-line react-hooks/exhaustive-deps
  const focus = p => {
    if (sel && sel.length === 1 && sel[0] === p.id) { setSel(null); fly(allBox(), 800); return; }
    setSel([p.id]);
    if (p.fromLL && geoDistance(p.ll, p.fromLL) > 0.01) fly(frameOn([p]), 850);
    else { const s = Math.min(S_MAX, Math.max(viewRef.current.s * 2.2, base * 7)); fly({ lon: p.ll[0], lat: p.ll[1] + (34 / s) * D, s }, 850); }
    const el = cards.current?.querySelector(`[data-id="${p.id}"]`);
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
  };
  const nStory = p => (onStory ? storyCount(p) : 0);
  // A ring like a story: their saved places in that city open full screen.
  const tapPin = p => { const n = nStory(p) || (onStory && p.place ? 1 : 0); if (n) { if (!(sel && sel.length === 1 && sel[0] === p.id)) focus(p); onStory(p); } else focus(p); };
  const openGroup = g => {
    if (g.members.length === 1) return tapPin(g.members[0]);
    const target = frameOn(g.members);
    // Different cities that a closer look can separate: come closer.
    if (target.s > viewRef.current.s * 1.2) { setSel(null); fly(target, 800); return; }
    // Same city: the map is about them, and the cards below show only them.
    const ids = g.members.map(m => m.id);
    if (sel && sel.length === ids.length && ids.every(id => sel.includes(id))) { setSel(null); return; }
    setSel(ids);
    cards.current?.scrollTo?.({ left: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  // Trips: the real route over the globe, from the departure to the arrival, and a little plane on it.
  const trips = pins.filter(p => p.mode === 'going' && p.fromLL && geoDistance(p.ll, p.fromLL) > 0.01).map((p, i) => {
    const arrived = p.startsOn && p.startsOn < today();
    const d = pathOf({ type: 'LineString', coordinates: [p.fromLL, p.ll] }) || '';
    return { p, i, a: facing(p.fromLL) ? proj(p.fromLL) : null, d, arrived, id: `${uid}trip${i}` };
  });
  const selPin = sel && pins.find(p => p.id === sel[0] && facing(p.ll));
  // One soft light per city, however many friends are there.
  const lit = pins.filter(p => (!sel || isSel(p.id)) && facing(p.ll)).filter((p, i, all) => all.findIndex(o => geoDistance(o.ll, p.ll) < 0.002) === i);
  // The portraits drop in once, when the map opens; after that they just appear.
  const [settled, setSettled] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSettled(true), 1900); return () => clearTimeout(t); }, []);
  // City names for orientation: the big ones from afar, more as you come closer, never under a portrait.
  const cities = useMemo(() => {
    const max = z > 9 ? 3 : z > 4.5 ? 2 : z > 1.9 ? 1 : 0;
    if (!max) return [];
    const taken = [...groups.map(g => [g.left - 34, g.top - 70, g.left + 34, g.top + 36]), ...dots.boxes, [0, size.h - 80, 230, size.h], [size.w - 260, size.h - 34, size.w, size.h]];
    const mine = new Set(dots.flatMap(d => d.members.map(p => p.city)));
    const out = [];
    for (const r of [1, 2, 3]) for (const c of CITY_LL) {
      if (c.rank !== r || c.rank > max || mine.has(c.name) || !facing(c.ll)) continue;
      const [sx, sy] = proj(c.ll);
      if (sx < -10 || sy < -10 || sx > size.w + 10 || sy > size.h + 10) continue;
      const box = [sx - 4, sy - 8, sx + 8 + c.name.length * 6.1, sy + 8];
      if (taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
      taken.push(box); out.push({ ...c, x: sx, y: sy });
    }
    return out;
  }, [groups, dots, proj]); // eslint-disable-line react-hooks/exhaustive-deps
  const friendsOut = people.length;
  const sub = friendsOut ? `${friendsOut} ${friendsOut === 1 ? 'amico in giro' : 'amici in giro'}` : 'Nessun amico in giro, per ora';
  const scale = Math.min(1.2, Math.max(0.85, 0.8 + z * 0.05));
  const farOut = z < 1.4;
  const glowR = Math.min(70, 24 + z * 8);

  const ui = <div className={'fmap' + (inline ? ' inline' : '')} role={inline ? 'region' : 'dialog'} aria-modal={inline ? undefined : 'true'} aria-label="La vostra mappa">
    <div className="fmTop">
      {!inline && <button type="button" className="fmRound" aria-label="Chiudi la mappa" onClick={onClose}><X size={20} /></button>}
      {!inline && <div className="fmTitle"><strong>La vostra mappa</strong><small>{sub}</small></div>}
      {inline && onExpand && <button type="button" className="fmRound fmExpand" aria-label="Ingrandisci la mappa" onClick={onExpand}><Maximize2 size={18} /></button>}
      <button type="button" className="fmRound" aria-label={farOut ? 'Vai sui tuoi amici' : 'Tutto il mondo'} onClick={() => (farOut ? fly(allBox()) : fly({ ...viewRef.current, s: base }))}>{farOut ? <LocateFixed size={19} /> : <Globe size={19} />}</button>
    </div>
    <div className={'fmFrame' + (sel ? ' focus' : '')} ref={frame} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClickCapture={swallowClick}>
      <svg className="fmSvg" width={size.w} height={size.h} aria-hidden="true">
        <defs>
          <radialGradient id={uid + 'halo'}><stop offset=".86" stopColor="var(--accent)" stopOpacity=".1" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient>
          <radialGradient id={uid + 'sea'} cx=".38" cy=".32" r=".75"><stop offset="0" stopColor="#fcfcfd" /><stop offset="1" stopColor="#e6e8ed" /></radialGradient>
          <radialGradient id={uid + 'shade'} cx=".42" cy=".38" r=".62"><stop offset=".55" stopColor="#17243d" stopOpacity="0" /><stop offset="1" stopColor="#17243d" stopOpacity=".1" /></radialGradient>
          <radialGradient id={uid + 'gloss'} cx=".32" cy=".24" r=".5"><stop offset="0" stopColor="#fff" stopOpacity=".42" /><stop offset=".6" stopColor="#fff" stopOpacity=".06" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <radialGradient id={uid + 'glow'}><stop offset="0" stopColor="var(--accent)" stopOpacity=".14" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient>
          <radialGradient id={uid + 'lglow'}><stop offset="0" stopColor="var(--accent)" stopOpacity=".42" /><stop offset=".5" stopColor="var(--accent)" stopOpacity=".14" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient>
          {paths && <clipPath id={uid + 'land'}><path d={paths.land} /></clipPath>}
        </defs>
        {z < 3 && <circle className="fmHalo" cx={size.w / 2} cy={size.h / 2} r={view.s * 1.12} fill={`url(#${uid}halo)`} />}
        <path className="fmSea" d={sphere} fill={`url(#${uid}sea)`} />
        <path className="fmGrat" d={grat} />
        {paths && <g className="fmShapes"><path className="fmShore" d={paths.land} /><path className="fmLand" d={paths.land} />{litShow > 0 && <g className="fmLitLands" clipPath={`url(#${uid}land)`} style={{ opacity: litShow }}>{litD.map(l => <path key={l.name} className={l.mine ? 'mine' : undefined} d={l.d} />)}</g>}<path className="fmBorders" d={paths.borders} /></g>}
        <g className="fmNight" aria-hidden="true">{nightD.map((d, i) => <path key={i} d={d} />)}</g>
        {z < 3 && <path className="fmShade" d={sphere} fill={`url(#${uid}shade)`} />}
        {z < 2 && <path className="fmGloss" d={sphere} fill={`url(#${uid}gloss)`} />}
        {lit.map(p => { const [x, y] = proj(p.ll); return <circle key={'g' + p.id} cx={x} cy={y} r={glowR} fill={`url(#${uid}glow)`} />; })}
        {paths && <g clipPath={`url(#${uid}land)`} className="fmLit">{lit.map(p => { const [x, y] = proj(p.ll); return <circle key={'l' + p.id} cx={x} cy={y} r={glowR * 0.75} fill={`url(#${uid}lglow)`} />; })}</g>}
        {trips.map(t => <g key={'trip' + t.p.id} className={'fmTrip' + (t.p.me ? ' mine' : '') + (isSel(t.p.id) ? ' on' : sel ? ' dim' : '')} style={{ '--i': t.i }}>
          <path className="fmTripGlow" d={t.d} pathLength="1" />
          <path id={t.id} className="fmTripLine" d={t.d} pathLength="1" />
          {!reduce && <path className="fmTripFlow" d={t.d} pathLength="1" />}
          {t.a && <circle className="fmFrom" cx={t.a[0]} cy={t.a[1]} r={4.2} />}
          {!t.arrived && t.d && <g className="fmPlane">
            <path d={PLANE} transform="scale(1.25)" />
            {reduce ? <animateMotion dur="1ms" fill="freeze" keyPoints="0.5;0.5" keyTimes="0;1" rotate="auto"><mpath href={'#' + t.id} /></animateMotion> : <animateMotion dur={`${5 + t.i * 0.7}s`} begin="1.8s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .55 1"><mpath href={'#' + t.id} /></animateMotion>}
          </g>}
        </g>)}
        {selPin && (() => { const [x, y] = proj(selPin.ll); return <circle key={'rip' + sel.join()} className="fmRipple" cx={x} cy={y} r={60} />; })()}
      </svg>
      <div className={'fmPins' + (settled ? ' settled' : '')}>
      {paths && cities.map(c => <button key={'c' + c.name} type="button" className="fmCity" style={{ left: c.x, top: c.y }} aria-label={`Apri ${c.name}`} onClick={() => onCity?.(c.name)}><i aria-hidden="true" />{c.name}</button>)}
      {dots.map(d => { const many = d.members.length; return <button key={'s' + d.city} type="button" className={'fmSpot' + (many > 1 ? ' many' : '') + (sel ? ' dim' : '')} style={{ left: d.left, top: d.top }} aria-label={many > 1 ? `${many} città vicine: ${d.members.slice(0, 3).map(p => p.city).join(', ')}` : `${d.city}, ${d.line}`} onClick={() => openDot(d)}><span className="fsFace" aria-hidden="true">{many > 1 ? many : d.img ? <img src={d.img} alt="" /> : d.face || <MapPin size={15} />}</span>{d.named && <span className="fsName" aria-hidden="true">{d.city}</span>}</button>; })}
      {groups.map(g => {
        const p = g.members[0]; const many = g.members.length > 1;
        const on = g.members.some(m => isSel(m.id));
        if (many) {
          const names = g.members.map(m => (m.me ? 'tu' : m.first));
          const who = `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
          const samePlace = g.members.every(m => m.place === p.place);
          const shown = g.members.slice(0, 3); const more = g.members.length - shown.length;
          return <button key={g.key} type="button" className={'fmGroup' + (on ? ' on' : sel ? ' dim' : '')} style={{ left: g.left, top: g.top, '--s': scale }}
            aria-label={`${samePlace ? `A ${p.place}` : 'Qui vicino'}: ${who}`} onClick={() => openGroup(g)}>
            <span className="fgFaces" aria-hidden="true">{shown.map(m => <span key={m.id} className={'fgAv' + (m.me ? ' me' : '') + (nStory(m) ? ' hasStory' : '')}>{m.face}</span>)}{more > 0 && <span className="fgAv fgMore">+{more}</span>}</span>
          </button>;
        }
        const ns = nStory(p);
        return <button key={g.key} type="button" className={'fmPin' + (p.me ? ' me' : '') + (p.mode === 'going' ? ' going' : '') + (ns ? ' hasStory' : '') + (on ? ' on' : sel ? ' dim' : '')}
          style={{ left: g.left, top: g.top, '--s': scale }}
          aria-label={(p.me ? `Tu, ${p.label}` : p.label) + (ns ? `, ${ns} ${ns === 1 ? 'posto salvato' : 'posti salvati'} a ${p.place}` : '')}
          onClick={() => openGroup(g)}>
          {p.mode !== 'going' && <span className="fmPulse" aria-hidden="true" />}
          <span className="fmFace" aria-hidden="true">{p.face}</span>
          {p.mode === 'going' && <span className="fmBadge" aria-hidden="true"><Plane size={11} /></span>}
          <span className="fmTail" aria-hidden="true" />
          {(on || (g.room && z > 2.5)) && <span className="fmLabel" style={{ '--lx': `${g.left < 0 || g.left > size.w ? 0 : Math.max(0, 96 - g.left) - Math.max(0, g.left - (size.w - 110))}px` }} aria-hidden="true">{`${p.me ? 'Tu' : p.first} · ${p.from && p.mode === 'going' ? `${p.from} → ${p.place}` : p.place}`}</span>}
        </button>;
      })}
      </div>
      <div className="fmZoom" role="group" aria-label="Zoom">
        <button type="button" aria-label="Avvicina" onClick={comeCloser}><Plus size={18} /></button>
        <button type="button" aria-label="Allontana" onClick={() => fly({ ...viewRef.current, s: viewRef.current.s / 2 }, 420)}><Minus size={18} /></button>
      </div>
      {hint && <p className="fmHint" aria-hidden="true">Trascina per girare</p>}
      {onWhere && <button type="button" className={'fmMe' + (me ? ' on' : '')} onClick={onWhere}><Navigation size={15} aria-hidden="true" />{me ? (me.mode === 'going' ? `Stai andando a ${me.place}` : `Sei a ${me.place}`) : 'Dove sei? Dove vai?'}</button>}
      {onPhoto && <button type="button" className="fmShot" aria-label={`Aggiungi una foto da ${me?.place || 'qui'}`} onClick={onPhoto}><Camera size={19} aria-hidden="true" /></button>}
    </div>
    {people.length + moves.length > 0 && <div className="fmCards" ref={cards}>
      {people.filter(p => !sel || sel.length < 2 || sel.includes(p.id)).map(p => <div key={p.id} data-id={p.id} className={'fmCard' + (sel && sel.length === 1 && sel[0] === p.id ? ' on' : '')}>
        <button type="button" className="fmWho" aria-label={nStory(p) ? `${p.first}, ${p.place}: ${nStory(p)} nella storia` : undefined} onClick={() => { const pin = pins.find(x => x.id === p.id); if (pin) tapPin(pin); else onOpen(p); }}>
          <span className={'fmAv' + (nStory(p) ? ' hasStory' : '')} aria-hidden="true">{p.face}</span>
          <span className="fmText"><strong>{p.first}</strong><small>{p.mode === 'going' ? <Plane size={12} aria-hidden="true" /> : <MapPin size={12} aria-hidden="true" />}{p.mode === 'going' ? (p.from ? `${p.from} → ${p.place}${p.when}` : `Va a ${p.place}${p.when}`) : `È a ${p.place}`}</small></span>
        </button>
        <button type="button" className="fmAdvise" aria-label={`Consiglia un posto a ${p.first}`} onClick={() => onAdvise(p)}>Consiglia</button>
      </div>)}
      {!(sel && sel.length > 1) && moves.map(m => <div key={'m' + m.key} className="fmCard move">
        <button type="button" className="fmWho" aria-label={`${m.city}: ${m.line}`} onClick={() => onPlace?.(m)}>
          <span className="fmPic" aria-hidden="true">{m.img ? <img src={m.img} alt="" /> : m.face || <MapPin size={18} />}</span>
          <span className="fmText"><strong>{m.city}</strong><small>{m.line}</small></span>
        </button>
        <button type="button" className="fmGo" aria-label={m.act === 'go' ? `Andiamo ${m.at} insieme` : m.act === 'space' ? `Crea lo spazio ${m.city}` : `Apri ${m.city}`} onClick={() => onMoveCard?.(m)}>{m.act === 'go' ? 'Andiamoci' : m.act === 'space' ? 'Crea' : 'Apri'}</button>
      </div>)}</div>}
    {onSearch && <div className="fmFind"><button type="button" className="fmPlaces" onClick={onSearch}><Search size={19} aria-hidden="true" /><span>Cerca una città</span>{total > 0 && <small>{total} città{litLands.length > 1 ? `, ${litLands.length} paesi` : ''}</small>}</button>{onNear && <button type="button" className="fmNear" aria-label="Vicino a me" title="Vicino a me" disabled={nearBusy} onClick={onNear}><LocateFixed size={19} aria-hidden="true" /></button>}</div>}
    {!total && !people.length && <p className="fmStart">Salva un posto o di’ dove vai: il suo paese si accende, per te e per i tuoi amici.</p>}
  </div>;
  return inline ? ui : createPortal(ui, document.body);
}
