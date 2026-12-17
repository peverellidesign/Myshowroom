import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Globe, MapPin, Plane, LocateFixed, Plus, Minus, Navigation, Maximize2 } from 'lucide-react';
import { MAP_W, MAP_H, project, dots as worldDots, dotsFine } from './lib/worldDots.js';
import { CITIES } from './lib/worldCities.js';

const CITY_PTS = CITIES.map(([name, lat, lon, rank]) => { const [x, y] = project(lon, lat); return { name, x, y, rank }; });

// Amici nel mondo: a quiet dot-matrix world, a portrait on each city where a
// friend is (or is going), and one card per friend underneath. Only cities,
// never a position: the same thing friends already see in the chats.

const DOTS = worldDots();
const FINE = dotsFine();
const tintOf = (pins, x, y) => { let d = Infinity; for (const p of pins) { const dd = Math.hypot(p.pt.x - x, p.pt.y - y); if (dd < d) d = dd; } return d < 7 ? 3 : d < 18 ? 2 : d < 34 ? 1 : 0; };
// The dots only change when the zoom level or the visible area moves to another tile,
// so dragging the map stays smooth.
// The real shapes of the countries (Natural Earth, simplified), loaded when the map opens.
// A soft band of shallow water along every coast, then the land, then white borders.
const Shapes = React.memo(function Shapes({ shapes, grat }) {
  return <g className="fmShapes">
    <path className="fmGrat" d={grat} vectorEffect="non-scaling-stroke" />
    <path className="fmShore" d={shapes.land} vectorEffect="non-scaling-stroke" />
    <path className="fmLand" d={shapes.land} vectorEffect="non-scaling-stroke" />
    <path className="fmBorders" d={shapes.borders} vectorEffect="non-scaling-stroke" />
  </g>;
});
const Dots = React.memo(function Dots({ list, r, pins, area }) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const [x, y] = list[i];
    if (area && (x < area[0] || x > area[2] || y < area[1] || y > area[3])) continue;
    const t = tintOf(pins, x, y);
    out.push(<circle key={i} cx={x} cy={y} r={t === 3 ? r * 1.25 : r} className={'d' + t} />);
  }
  return <g className="fmDots">{out}</g>;
});
// Where it is night right now: the sun's position from the clock, then the line where it
// sits `depth` degrees under the horizon. Three bands give the twilight a soft edge.
const R = Math.PI / 180;
function nightPath(date, depth) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const day = (date - start) / 864e5;
  const decl = 23.44 * Math.sin(2 * Math.PI * (284 + day) / 365) * R;
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60;
  const sunLon = -15 * (hours - 12);
  const C = Math.sin(-depth * R);
  const pts = [];
  for (let lon = -180; lon <= 180; lon += 3) {
    const H = (lon - sunLon) * R;
    const A = Math.sin(decl), B = Math.cos(decl) * Math.cos(H);
    const rr = Math.hypot(A, B) || 1e-9; const d = Math.atan2(B, A);
    const as = Math.asin(Math.max(-1, Math.min(1, C / rr)));
    let lat = [as - d, Math.PI - as - d].map(x => Math.atan2(Math.sin(x), Math.cos(x))).find(x => Math.abs(x) <= Math.PI / 2);
    if (lat === undefined) lat = decl > 0 ? -Math.PI / 2 : Math.PI / 2;
    pts.push(project(lon, lat / R));
  }
  const pole = decl > 0 ? -90 : 90;
  pts.push(project(180, pole), project(-180, pole));
  return 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z';
}
const WORLD = { x: 0, y: 0, w: MAP_W, h: MAP_H };
// The outline of the map itself (83°N to 57°S), so the night never spills past the edge of the world.
const EDGE = (() => { const l = []; for (let lat = 83; lat >= -57; lat -= 2) l.push(project(-180, lat)); for (let lat = -57; lat <= 83; lat += 2) l.push(project(180, lat)); return 'M' + l.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z'; })();
const MIN_W = 18;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Fit a rectangle of map units into the frame's aspect ratio, with a margin.
function fitBox(box, aspect, pad = 60, minW = 230) {
  let { x, y, w, h } = box;
  x -= pad; y -= pad; w += pad * 2; h += pad * 2;
  if (w < minW) { x -= (minW - w) / 2; w = minW; }
  if (w / h > aspect) { const nh = w / aspect; y -= (nh - h) / 2; h = nh; } else { const nw = h * aspect; x -= (nw - w) / 2; w = nw; }
  return { x, y, w, h };
}
// Keep the land on screen: no empty sea above the Arctic or past the edges.
const snap = v => {
  let { x, y } = v;
  y = v.h >= MAP_H ? (MAP_H - v.h) / 2 : Math.min(MAP_H - v.h, Math.max(0, y));
  x = v.w >= MAP_W ? (MAP_W - v.w) / 2 : Math.min(MAP_W - v.w, Math.max(0, x));
  return { ...v, x, y };
};
const PLANE = 'M8 0C8 .7 7.2 1 6.2 1H2.6L-1.6 7H-3.6L-1.2 1H-4.6L-6.2 3H-7.8L-6.8 0L-7.8-3H-6.2L-4.6-1H-1.2L-3.6-7H-1.6L2.6-1H6.2C7.2-1 8-.7 8 0Z';
const today = () => new Date().toISOString().slice(0, 10);
const boxOf = pts => {
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

export default function FriendMap({ people, me, coordsOf, onAdvise, onOpen, onClose, onWhere, inline, onExpand }) {
  const frame = useRef(null);
  const cards = useRef(null);
  const [size, setSize] = useState({ w: 390, h: 520 });
  const [coords, setCoords] = useState({});
  const [vb, setVb] = useState(WORLD);
  const [sel, setSel] = useState(null); // ids of the friends in focus
  const isSel = id => !!sel && sel.includes(id);
  const selRef = useRef(null);
  useEffect(() => { selRef.current = sel; }, [sel]);
  const [shapes, setShapes] = useState(null);
  const [hi, setHi] = useState(null);
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setClock(new Date()), 60000); return () => clearInterval(t); }, []);
  const night = useMemo(() => [-0.8, 6, 12].map(dep => nightPath(clock, dep)), [clock]);
  useEffect(() => { let live = true; import('./lib/worldShapes.json').then(m => { if (live) setShapes(m.default || m); }).catch(() => {}); return () => { live = false; }; }, []);
  const vbRef = useRef(WORLD);
  const anim = useRef(0);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Coordinates of every city on the map (cached on the phone after the first time).
  useEffect(() => {
    let live = true;
    const places = [...new Set([...people.flatMap(p => [p.place, p.from]), me?.place, me?.from].filter(Boolean))];
    places.forEach(pl => coordsOf(pl).then(c => { if (live && c) setCoords(m => ({ ...m, [pl.toLowerCase()]: c })); }).catch(() => {}));
    return () => { live = false; };
  }, [people, me, coordsOf]);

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

  const at = place => { const c = place && coords[place.toLowerCase()]; if (!c) return null; const [x, y] = project(c.lon, c.lat); return { x, y }; };
  const pins = useMemo(() => {
    const list = people.map(p => ({ ...p, pt: at(p.place), fromPt: p.from ? at(p.from) : null })).filter(p => p.pt);
    if (me?.place && at(me.place)) list.push({ ...me, me: true, pt: at(me.place), fromPt: me.from ? at(me.from) : null });
    return list;
  }, [people, me, coords]); // eslint-disable-line react-hooks/exhaustive-deps

  const aspect = size.w / Math.max(1, size.h);

  // Smooth on any phone: while the map moves, the browser only shifts what is already drawn
  // (the viewBox and one transform on the portraits); React redraws a few times a second
  // and once more when the movement ends.
  const svgRef = useRef(null);
  const layer = useRef(null);
  const committed = useRef(WORLD);
  const lastCommit = useRef(0);
  const paintRaf = useRef(0);
  const settle = useRef(0);
  const commit = () => { cancelAnimationFrame(paintRaf.current); paintRaf.current = 0; clearTimeout(settle.current); lastCommit.current = performance.now(); setVb(vbRef.current); };
  const paint = () => {
    paintRaf.current = 0;
    const v = vbRef.current, c = committed.current, W = frame.current?.clientWidth || size.w;
    svgRef.current?.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
    const kv = W / v.w, sc = c.w / v.w, tx = (c.x - v.x) * kv, ty = (c.y - v.y) * kv;
    if (layer.current) layer.current.style.transform = Math.abs(sc - 1) < 1e-4 && Math.abs(tx) < 0.05 && Math.abs(ty) < 0.05 ? '' : `translate3d(${tx}px,${ty}px,0) scale(${sc})`;
  };
  const live = v => {
    vbRef.current = v;
    if (performance.now() - lastCommit.current > 140) { commit(); return; }
    if (!paintRaf.current) paintRaf.current = requestAnimationFrame(paint);
    clearTimeout(settle.current); settle.current = setTimeout(commit, 150);
  };
  useLayoutEffect(() => { committed.current = vb; paint(); }, [vb]); // eslint-disable-line react-hooks/exhaustive-deps
  const moving = on => frame.current?.classList.toggle('moving', on);

  const fly = (target, ms = 900) => {
    cancelAnimationFrame(anim.current);
    const from = vbRef.current;
    if (reduce || !ms) { vbRef.current = target; commit(); return; }
    const t0 = performance.now();
    const step = now => {
      const t = ease(Math.min(1, (now - t0) / ms));
      const v = { x: from.x + (target.x - from.x) * t, y: from.y + (target.y - from.y) * t, w: from.w + (target.w - from.w) * t, h: from.h + (target.h - from.h) * t };
      if (t < 1) { live(v); anim.current = requestAnimationFrame(step); } else { vbRef.current = v; commit(); }
    };
    anim.current = requestAnimationFrame(step);
  };
  // Frame the friends so that every portrait stands on its own: close enough that two
  // nearby cities don't overlap, far enough that everyone (and every trip) stays in view.
  const frameOn = list => {
    const ptsAll = list.flatMap(p => (p.fromPt ? [p.pt, p.fromPt] : [p.pt]));
    if (!ptsAll.length) return fitBox(WORLD, aspect, 0, MAP_W);
    const b = boxOf(ptsAll);
    let dmin = Infinity;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const d = Math.hypot(list[i].pt.x - list[j].pt.x, list[i].pt.y - list[j].pt.y);
      if (d > 1.5 && d < dmin) dmin = d;
    }
    const kSep = Number.isFinite(dmin) ? 66 / dmin : 0;
    const kDefault = size.w / (list.length > 1 ? 200 : 260);
    const kFit = Math.min(b.w ? (size.w - 190) / b.w : Infinity, b.h ? (size.h - 230) / b.h : Infinity);
    const trip = list.length === 1 && list[0].fromPt;
    const k2 = trip ? Math.min(kFit, size.w / MIN_W) : Math.min(Math.max(kDefault, kSep), kFit, size.w / MIN_W);
    const w = size.w / k2, h = size.h / k2;
    // portraits stand above their city; the zoom buttons take the right edge
    const cx = b.x + b.w / 2 + 14 / k2, cy = b.y + b.h / 2 - 30 / k2;
    return snap({ x: cx - w / 2, y: cy - h / 2, w, h });
  };
  const allBox = () => frameOn(pins);
  const worldBox = () => fitBox(WORLD, aspect, 0, MAP_W);

  // First the whole world, then a slow move onto the friends.
  const placedKey = pins.map(p => p.id + p.place).join('|');
  const started = useRef(false);
  useEffect(() => {
    if (!size.w) return;
    if (!started.current) { started.current = true; const w = worldBox(); vbRef.current = w; commit(); }
    const t = setTimeout(() => fly(allBox(), 1300), pins.length ? 450 : 0);
    return () => clearTimeout(t);
  }, [placedKey, size.w, size.h]); // eslint-disable-line react-hooks/exhaustive-deps

  const k = size.w / vb.w; // pixels per map unit
  // Closer than a country: finer coastlines, loaded only the first time you get there.
  useEffect(() => { if (k > 2.4 && !hi) import('./lib/worldShapesHi.json').then(m => setHi(m.default || m)).catch(() => {}); }, [k > 2.4]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- gestures: drag, pinch, wheel, double tap, with a little inertia ----
  const MAX_W = MAP_W * 1.25;
  const clampView = v => {
    let { x, y, w, h } = v;
    if (w < MIN_W) { const c = [x + w / 2, y + h / 2]; h = h * MIN_W / w; w = MIN_W; x = c[0] - w / 2; y = c[1] - h / 2; }
    if (w > MAX_W) { const c = [x + w / 2, y + h / 2]; h = h * MAX_W / w; w = MAX_W; x = c[0] - w / 2; y = c[1] - h / 2; }
    const mx = w * 0.45, my = h * 0.45;
    x = Math.min(MAP_W - w + mx, Math.max(-mx, x)); y = Math.min(MAP_H - h + my, Math.max(-my, y));
    return { x, y, w, h };
  };
  const setView = v => live(clampView(v));
  const zoomAt = (factor, px, py) => {
    const v = vbRef.current; const kk = size.w / v.w;
    const mx = v.x + px / kk, my = v.y + py / kk;
    const w = v.w / factor, h = v.h / factor;
    setView({ x: mx - (px / size.w) * w, y: my - (py / size.h) * h, w, h });
  };
  const pts = useRef(new Map());
  const gest = useRef({ moved: false, last: null, vel: [0, 0], t: 0, pinch: null, tap: 0 });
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
      zoomAt(d / gest.current.pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      gest.current.pinch.d = d; gest.current.moved = true; return;
    }
    const dx = cur[0] - prev[0], dy = cur[1] - prev[1];
    if (!gest.current.moved && Math.hypot(dx, dy) < 2) return;
    if (!gest.current.moved) frame.current.setPointerCapture?.(e.pointerId);
    gest.current.moved = true;
    const v = vbRef.current; const kk = size.w / v.w;
    setView({ ...v, x: v.x - dx / kk, y: v.y - dy / kk });
    const now = performance.now(); const dt = Math.max(1, now - gest.current.t);
    gest.current.vel = [dx / dt, dy / dt]; gest.current.t = now;
  };
  const onUp = e => {
    const p = pts.current.get(e.pointerId);
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) gest.current.pinch = null;
    if (pts.current.size > 0) return;
    const moved = gest.current.moved;
    if (moved && !reduce) {
      let [vx, vy] = gest.current.vel; let last = performance.now();
      const glide = now => {
        const dt = now - last; last = now; vx *= Math.pow(0.94, dt / 16); vy *= Math.pow(0.94, dt / 16);
        if (Math.hypot(vx, vy) < 0.02) { moving(false); commit(); return; }
        const v = vbRef.current; const kk = size.w / v.w;
        setView({ ...v, x: v.x - vx * dt / kk, y: v.y - vy * dt / kk });
        anim.current = requestAnimationFrame(glide);
      };
      anim.current = requestAnimationFrame(glide);
      return;
    }
    moving(false);
    if (moved) { commit(); return; }
    if (p && e.target === frame.current.querySelector('svg')) {
      // a tap on the map leaves the focus; a double tap comes closer
      const now = performance.now();
      if (selRef.current) { setSel(null); gest.current.tap = 0; return; }
      if (now - gest.current.tap < 320) { gest.current.tap = 0; const v = vbRef.current; const kk = size.w / v.w; const target = clampView({ x: v.x + p[0] / kk - v.w / 4, y: v.y + p[1] / kk - v.h / 4, w: v.w / 2, h: v.h / 2 }); fly(target, 450); }
      else gest.current.tap = now;
    }
  };
  const onWheel = e => { e.preventDefault(); cancelAnimationFrame(anim.current); const [px, py] = local(e); zoomAt(Math.exp(-e.deltaY * 0.0022), px, py); };
  useEffect(() => { const el = frame.current; if (!el) return undefined; el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel); });
  const swallowClick = e => { if (gest.current.moved) { e.stopPropagation(); e.preventDefault(); gest.current.moved = false; } };
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem('mt_map_hint'); } catch { return true; } });
  useEffect(() => { if (!hint) return undefined; const t = setTimeout(() => { setHint(false); try { localStorage.setItem('mt_map_hint', '1'); } catch { /* ok */ } }, 4200); return () => clearTimeout(t); }, [hint]);
  const dotR = Math.min(2.6, 2.3 / Math.max(k, 0.01)); // the dots keep a fine grain when the map comes closer
  const toScreen = pt => ({ left: (pt.x - vb.x) * k, top: (pt.y - vb.y) * k });

  // Neighbours share one marker until you zoom in: a small capsule of faces, no names.
  const groups = useMemo(() => {
    const out = [];
    pins.forEach(p => {
      const s2 = toScreen(p.pt);
      const g = out.find(g => Math.hypot(g.left - s2.left, g.top - s2.top) < 50);
      if (g) g.members.push(p); else out.push({ ...s2, members: [p], pt: p.pt });
    });
    out.forEach(g => { g.members.sort((a, b) => (a.me ? 1 : 0) - (b.me ? 1 : 0)); g.key = g.members.map(m => m.id).sort().join('-'); });
    // A name under a portrait only where it has room: labels never sit on top of each other.
    return out.map((g, _, all) => ({ ...g, room: !all.some(o => o !== g && Math.abs(o.left - g.left) < 150 && o.top - g.top > -30 && o.top - g.top < 90) }));
  }, [pins, vb, size.w]); // eslint-disable-line react-hooks/exhaustive-deps

  // Far away a coarse grain, closer a finer one: the land lights up in blue around a friend.
  const fine = k > 0.95;
  const T = 80;
  const area = fine ? [Math.floor(vb.x / T) * T - T, Math.floor(vb.y / T) * T - T, Math.ceil((vb.x + vb.w) / T) * T + T, Math.ceil((vb.y + vb.h) / T) * T + T] : null;
  const areaKey = area ? area.join(',') : 'all';
  const rBucket = Math.round((fine ? Math.min(1.5, 1.65 / Math.max(k, 0.01)) : dotR) * 8) / 8;
  const areaMemo = useMemo(() => area, [areaKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const focus = p => {
    if (sel && sel.length === 1 && sel[0] === p.id) { setSel(null); fly(allBox(), 800); return; }
    setSel([p.id]);
    const kc = size.w / vbRef.current.w;
    if (p.fromPt && Math.hypot(p.pt.x - p.fromPt.x, p.pt.y - p.fromPt.y) > 4) fly(frameOn([p]), 850);
    else { const kk = Math.min(size.w / MIN_W, Math.max(kc * 2.2, size.w / 42)); const w = size.w / kk, h = size.h / kk; fly(snap({ x: p.pt.x - w / 2, y: p.pt.y - h / 2 - 34 / kk, w, h }), 850); }
    const el = cards.current?.querySelector(`[data-id="${p.id}"]`);
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
  };
  const openGroup = g => {
    if (g.members.length === 1) return focus(g.members[0]);
    const target = frameOn(g.members);
    // Different cities that a closer look can separate: come closer.
    if (target.w < vbRef.current.w * 0.85) { setSel(null); fly(target, 800); return; }
    // Same city: the map is about them, and the cards below show only them.
    const ids = g.members.map(m => m.id);
    if (sel && sel.length === ids.length && ids.every(id => sel.includes(id))) { setSel(null); return; }
    setSel(ids);
    cards.current?.scrollTo?.({ left: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  // Trips: an arc from the departure to the arrival, and a little plane on it.
  const trips = pins.filter(p => p.mode === 'going' && p.fromPt && Math.hypot(p.pt.x - p.fromPt.x, p.pt.y - p.fromPt.y) > 4).map((p, i) => {
    const a = p.fromPt, b = p.pt; const len = Math.hypot(b.x - a.x, b.y - a.y);
    const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - len * 0.32 };
    const arrived = p.startsOn && p.startsOn < today();
    return { p, i, a, b, d: `M${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}`, arrived };
  });
  const selPin = sel && pins.find(p => p.id === sel[0]);
  // One soft light per city, however many friends are there.
  const lit = pins.filter(p => !sel || isSel(p.id)).filter((p, i, all) => all.findIndex(o => Math.hypot(o.pt.x - p.pt.x, o.pt.y - p.pt.y) < 1.5) === i);
  // The portraits drop in once, when the map opens; after that they just appear.
  const [settled, setSettled] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSettled(true), 1900); return () => clearTimeout(t); }, []);
  // City names for orientation: the big ones from afar, more as you come closer, never under a portrait.
  const cities = useMemo(() => {
    const max = k > 4.2 ? 3 : k > 1.9 ? 2 : k > 0.95 ? 1 : 0;
    if (!max) return [];
    const taken = groups.map(g => [g.left - 34, g.top - 70, g.left + 34, g.top + 36]);
    const out = [];
    for (const r of [1, 2, 3]) for (const c of CITY_PTS) {
      if (c.rank !== r || c.rank > max) continue;
      const sx = (c.x - vb.x) * k, sy = (c.y - vb.y) * k;
      if (sx < -10 || sy < -10 || sx > size.w + 10 || sy > size.h + 10) continue;
      const box = [sx - 4, sy - 8, sx + 8 + c.name.length * 6.1, sy + 8];
      if (taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
      taken.push(box); out.push(c);
    }
    return out;
  }, [groups, vb, size.w, size.h]); // eslint-disable-line react-hooks/exhaustive-deps
  const friendsOut = people.length;
  const sub = friendsOut ? `${friendsOut} ${friendsOut === 1 ? 'amico in giro' : 'amici in giro'}` : 'Nessun amico in giro, per ora';
  const scale = Math.min(1.25, Math.max(0.85, k / 1.2));

  const view = <div className={'fmap' + (inline ? ' inline' : '')} role={inline ? 'region' : 'dialog'} aria-modal={inline ? undefined : 'true'} aria-label="Amici nel mondo">
    <div className="fmTop">
      {!inline && <button type="button" className="fmRound" aria-label="Chiudi la mappa" onClick={onClose}><X size={20} /></button>}
      {!inline && <div className="fmTitle"><strong>Amici nel mondo</strong><small>{sub}</small></div>}
      {inline && onExpand && <button type="button" className="fmRound fmExpand" aria-label="Ingrandisci la mappa" onClick={onExpand}><Maximize2 size={18} /></button>}
      <button type="button" className="fmRound" aria-label={vb.w > MAP_W * 0.9 ? 'Vai sui tuoi amici' : 'Tutto il mondo'} onClick={() => (vb.w > MAP_W * 0.9 ? fly(allBox()) : fly(worldBox()))}>{vb.w > MAP_W * 0.9 ? <LocateFixed size={19} /> : <Globe size={19} />}</button>
    </div>
    <div className={'fmFrame' + (sel ? ' focus' : '')} ref={frame} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClickCapture={swallowClick}>
      <svg ref={svgRef} className="fmSvg" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="fmGlow"><stop offset="0" stopColor="var(--accent)" stopOpacity=".14" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient>
          <radialGradient id="fmLandGlow"><stop offset="0" stopColor="var(--accent)" stopOpacity=".42" /><stop offset=".5" stopColor="var(--accent)" stopOpacity=".14" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient>
          <clipPath id="fmEdge"><path d={EDGE} /></clipPath>
          {shapes && <clipPath id="fmClip"><path d={(hi && k > 2.4 ? hi : shapes).land} /></clipPath>}
          <linearGradient id="fmArc" x1="0" x2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity=".15" /><stop offset=".5" stopColor="var(--accent)" stopOpacity=".85" /><stop offset="1" stopColor="var(--accent)" stopOpacity=".15" /></linearGradient>
        </defs>
        {shapes ? <Shapes shapes={hi && k > 2.4 ? hi : shapes} grat={shapes.grat} /> : <Dots list={fine ? FINE : DOTS} r={rBucket} pins={pins} area={areaMemo} />}
        <g className="fmNight" clipPath="url(#fmEdge)" aria-hidden="true">{night.map((d, i) => <path key={i} d={d} />)}</g>
        {lit.map(p => <circle key={'g' + p.id} cx={p.pt.x} cy={p.pt.y} r={Math.min(38, 70 / k)} fill="url(#fmGlow)" />)}
        {shapes && <g clipPath="url(#fmClip)" className="fmLit">{lit.map(p => <circle key={'l' + p.id} cx={p.pt.x} cy={p.pt.y} r={Math.min(30, 46 / k)} fill="url(#fmLandGlow)" />)}</g>}
        {shapes && <g className="fmCities">{cities.map(c => <g key={c.name}><circle cx={c.x} cy={c.y} r={1.7 / k} /><text x={c.x + 5 / k} y={c.y + 3.6 / k} fontSize={10.5 / k}>{c.name}</text></g>)}</g>}
        {trips.map(t => <g key={'trip' + t.p.id} className={'fmTrip' + (t.p.me ? ' mine' : '') + (isSel(t.p.id) ? ' on' : sel ? ' dim' : '')} style={{ '--i': t.i }}>
          <path className="fmTripLine" d={t.d} pathLength="1" vectorEffect="non-scaling-stroke" />
          <circle className="fmFrom" cx={t.a.x} cy={t.a.y} r={4.2 / Math.max(k, 0.3)} vectorEffect="non-scaling-stroke" />
          {!t.arrived && <g className="fmPlane">
            <path d={PLANE} transform={`scale(${1.25 / Math.max(k, 0.3)})`} />
            {reduce ? <animateMotion dur="1ms" fill="freeze" keyPoints="0.5;0.5" keyTimes="0;1" rotate="auto" path={t.d} /> : <animateMotion dur={`${5 + t.i * 0.7}s`} begin="1.8s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .55 1" path={t.d} />}
          </g>}
        </g>)}
        {selPin && <circle key={'rip' + sel.join()} className="fmRipple" cx={selPin.pt.x} cy={selPin.pt.y} r={60} vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className={'fmPins' + (settled ? ' settled' : '')} ref={layer}>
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
            <span className="fgFaces" aria-hidden="true">{shown.map(m => <span key={m.id} className={'fgAv' + (m.me ? ' me' : '')}>{m.face}</span>)}{more > 0 && <span className="fgAv fgMore">+{more}</span>}</span>
          </button>;
        }
        return <button key={g.key} type="button" className={'fmPin' + (p.me ? ' me' : '') + (p.mode === 'going' ? ' going' : '') + (on ? ' on' : sel ? ' dim' : '')}
          style={{ left: g.left, top: g.top, '--s': scale }}
          aria-label={p.me ? `Tu, ${p.label}` : p.label}
          onClick={() => openGroup(g)}>
          {p.mode !== 'going' && <span className="fmPulse" aria-hidden="true" />}
          <span className="fmFace" aria-hidden="true">{p.face}</span>
          {p.mode === 'going' && <span className="fmBadge" aria-hidden="true"><Plane size={11} /></span>}
          <span className="fmTail" aria-hidden="true" />
          {(on || (g.room && k > 1.6)) && <span className="fmLabel" style={{ '--lx': `${g.left < 0 || g.left > size.w ? 0 : Math.max(0, 96 - g.left) - Math.max(0, g.left - (size.w - 110))}px` }} aria-hidden="true">{`${p.me ? 'Tu' : p.first} · ${p.from && p.mode === 'going' ? `${p.from} → ${p.place}` : p.place}`}</span>}
        </button>;
      })}
      </div>
      <div className="fmZoom" role="group" aria-label="Zoom">
        <button type="button" aria-label="Avvicina" onClick={() => { const v = vbRef.current; fly(clampView({ x: v.x + v.w / 4, y: v.y + v.h / 4, w: v.w / 2, h: v.h / 2 }), 420); }}><Plus size={18} /></button>
        <button type="button" aria-label="Allontana" onClick={() => { const v = vbRef.current; fly(clampView({ x: v.x - v.w / 2, y: v.y - v.h / 2, w: v.w * 2, h: v.h * 2 }), 420); }}><Minus size={18} /></button>
      </div>
      {hint && <p className="fmHint" aria-hidden="true">Trascina per muoverti, due dita per avvicinarti</p>}
      {onWhere && <button type="button" className={'fmMe' + (me ? ' on' : '')} onClick={onWhere}><Navigation size={15} aria-hidden="true" />{me ? (me.mode === 'going' ? `Stai andando a ${me.place}` : `Sei a ${me.place}`) : 'Dove sei? Dove vai?'}</button>}
      <p className="fmNote">Solo la città, mai la posizione esatta</p>
    </div>
    <div className="fmCards" ref={cards}>
      {people.length ? people.filter(p => !sel || sel.length < 2 || sel.includes(p.id)).map(p => <div key={p.id} data-id={p.id} className={'fmCard' + (sel && sel.length === 1 && sel[0] === p.id ? ' on' : '')}>
        <button type="button" className="fmWho" onClick={() => { const pin = pins.find(x => x.id === p.id); if (pin) focus(pin); else onOpen(p); }}>
          <span className="fmAv" aria-hidden="true">{p.face}</span>
          <span className="fmText"><strong>{p.first}</strong><small>{p.mode === 'going' ? <Plane size={12} aria-hidden="true" /> : <MapPin size={12} aria-hidden="true" />}{p.mode === 'going' ? (p.from ? `${p.from} → ${p.place}${p.when}` : `Va a ${p.place}${p.when}`) : `È a ${p.place}`}</small></span>
        </button>
        <button type="button" className="fmAdvise" aria-label={`Consiglia un posto a ${p.first}`} onClick={() => onAdvise(p)}>Consiglia</button>
      </div>)
        : <div className="fmEmpty"><strong>Il mondo è tutto da riempire</strong><small>Quando un amico dice dove va, compare qui sulla sua città.</small></div>}
    </div>
  </div>;
  return inline ? view : createPortal(view, document.body);
}
