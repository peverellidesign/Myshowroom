import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Globe, MapPin, Plane, LocateFixed } from 'lucide-react';
import { MAP_W, MAP_H, project, dots as worldDots } from './lib/worldDots.js';

// Amici nel mondo: a quiet dot-matrix world, a portrait on each city where a
// friend is (or is going), and one card per friend underneath. Only cities,
// never a position: the same thing friends already see in the chats.

const DOTS = worldDots();
const WORLD = { x: 0, y: 0, w: MAP_W, h: MAP_H };
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Fit a rectangle of map units into the frame's aspect ratio, with a margin.
function fitBox(box, aspect, pad = 60, minW = 230) {
  let { x, y, w, h } = box;
  x -= pad; y -= pad; w += pad * 2; h += pad * 2;
  if (w < minW) { x -= (minW - w) / 2; w = minW; }
  if (w / h > aspect) { const nh = w / aspect; y -= (nh - h) / 2; h = nh; } else { const nw = h * aspect; x -= (nw - w) / 2; w = nw; }
  return { x, y, w, h };
}
const boxOf = pts => {
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

export default function FriendMap({ people, me, coordsOf, onAdvise, onOpen, onClose }) {
  const frame = useRef(null);
  const cards = useRef(null);
  const [size, setSize] = useState({ w: 390, h: 520 });
  const [coords, setCoords] = useState({});
  const [vb, setVb] = useState(WORLD);
  const [sel, setSel] = useState(null);
  const vbRef = useRef(WORLD);
  const anim = useRef(0);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Coordinates of every city on the map (cached on the phone after the first time).
  useEffect(() => {
    let live = true;
    const places = [...new Set([...people.map(p => p.place), me?.place].filter(Boolean))];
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
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const at = place => { const c = place && coords[place.toLowerCase()]; if (!c) return null; const [x, y] = project(c.lon, c.lat); return { x, y }; };
  const pins = useMemo(() => {
    const list = people.map(p => ({ ...p, pt: at(p.place) })).filter(p => p.pt);
    if (me?.place && at(me.place)) list.push({ ...me, me: true, pt: at(me.place) });
    return list;
  }, [people, me, coords]); // eslint-disable-line react-hooks/exhaustive-deps

  const aspect = size.w / Math.max(1, size.h);
  const fly = (target, ms = 900) => {
    cancelAnimationFrame(anim.current);
    const from = vbRef.current;
    if (reduce || !ms) { vbRef.current = target; setVb(target); return; }
    const t0 = performance.now();
    const step = now => {
      const k = ease(Math.min(1, (now - t0) / ms));
      const v = { x: from.x + (target.x - from.x) * k, y: from.y + (target.y - from.y) * k, w: from.w + (target.w - from.w) * k, h: from.h + (target.h - from.h) * k };
      vbRef.current = v; setVb(v);
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  const allBox = () => (pins.length ? fitBox(boxOf(pins.map(p => p.pt)), aspect, pins.length > 1 ? 70 : 90, pins.length > 1 ? 320 : 360) : fitBox(WORLD, aspect, 0, MAP_W));
  const worldBox = () => fitBox(WORLD, aspect, 0, MAP_W);

  // First the whole world, then a slow move onto the friends.
  const placedKey = pins.map(p => p.id + p.place).join('|');
  const started = useRef(false);
  useEffect(() => {
    if (!size.w) return;
    if (!started.current) { started.current = true; const w = worldBox(); vbRef.current = w; setVb(w); }
    const t = setTimeout(() => fly(allBox(), 1300), pins.length ? 450 : 0);
    return () => clearTimeout(t);
  }, [placedKey, size.w, size.h]); // eslint-disable-line react-hooks/exhaustive-deps

  const k = size.w / vb.w; // pixels per map unit
  const dotR = Math.min(2.6, 2.3 / Math.max(k, 0.01)); // the dots keep a fine grain when the map comes closer
  const toScreen = pt => ({ left: (pt.x - vb.x) * k, top: (pt.y - vb.y) * k });

  // Neighbours share one marker until you zoom in.
  const groups = useMemo(() => {
    const out = [];
    pins.forEach(p => {
      const s = toScreen(p.pt);
      const g = out.find(g => Math.hypot(g.left - s.left, g.top - s.top) < 46);
      if (g) g.members.push(p); else out.push({ ...s, members: [p], pt: p.pt });
    });
    return out;
  }, [pins, vb, size.w]); // eslint-disable-line react-hooks/exhaustive-deps

  // The land around a friend lights up in the app's blue.
  const tint = useMemo(() => DOTS.map(([x, y]) => {
    let d = Infinity;
    for (const p of pins) { const dd = Math.hypot(p.pt.x - x, p.pt.y - y); if (dd < d) d = dd; }
    return d < 9 ? 3 : d < 22 ? 2 : d < 40 ? 1 : 0;
  }), [pins]);

  const focus = p => {
    setSel(p.id);
    fly(fitBox({ x: p.pt.x, y: p.pt.y, w: 0, h: 0 }, aspect, 40, 300), 800);
    const el = cards.current?.querySelector(`[data-id="${p.id}"]`);
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
  };
  const openGroup = g => {
    if (g.members.length === 1) return focus(g.members[0]);
    fly(fitBox(boxOf(g.members.map(m => m.pt)), aspect, 30, 120), 800);
  };

  const friendsOut = people.length;
  const sub = friendsOut ? `${friendsOut} ${friendsOut === 1 ? 'amico in giro' : 'amici in giro'}` : 'Nessun amico in giro, per ora';
  const scale = Math.min(1.25, Math.max(0.85, k / 1.2));

  return createPortal(<div className="fmap" role="dialog" aria-modal="true" aria-label="Amici nel mondo">
    <div className="fmTop">
      <button type="button" className="fmRound" aria-label="Chiudi la mappa" onClick={onClose}><X size={20} /></button>
      <div className="fmTitle"><strong>Amici nel mondo</strong><small>{sub}</small></div>
      <button type="button" className="fmRound" aria-label={vb.w > MAP_W * 0.9 ? 'Vai sui tuoi amici' : 'Tutto il mondo'} onClick={() => (vb.w > MAP_W * 0.9 ? fly(allBox()) : fly(worldBox()))}>{vb.w > MAP_W * 0.9 ? <LocateFixed size={19} /> : <Globe size={19} />}</button>
    </div>
    <div className="fmFrame" ref={frame}>
      <svg className="fmSvg" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id="fmGlow"><stop offset="0" stopColor="var(--accent)" stopOpacity=".14" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></radialGradient>
        </defs>
        {pins.map(p => <circle key={'g' + p.id} cx={p.pt.x} cy={p.pt.y} r="38" fill="url(#fmGlow)" />)}
        <g className="fmDots">{DOTS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={tint[i] === 3 ? dotR * 1.25 : dotR} className={'d' + tint[i]} />)}</g>
      </svg>
      {groups.map(g => {
        const p = g.members[0]; const many = g.members.length > 1;
        const on = g.members.some(m => m.id === sel);
        return <button key={g.members.map(m => m.id).join('-')} type="button" className={'fmPin' + (p.me ? ' me' : '') + (p.mode === 'going' ? ' going' : '') + (on ? ' on' : '')}
          style={{ left: g.left, top: g.top, '--s': scale }}
          aria-label={many ? `${g.members.length} amici: ${g.members.map(m => m.first).join(', ')}` : p.me ? `Tu, ${p.label}` : p.label}
          onClick={() => openGroup(g)}>
          {!many && p.mode !== 'going' && <span className="fmPulse" aria-hidden="true" />}
          <span className="fmFace" aria-hidden="true">{p.face}</span>
          {many ? <span className="fmCount" aria-hidden="true">{g.members.length}</span> : p.mode === 'going' ? <span className="fmBadge" aria-hidden="true"><Plane size={11} /></span> : null}
          <span className="fmTail" aria-hidden="true" />
          {(on || (!many && k > 1.6)) && <span className="fmLabel" aria-hidden="true">{p.me ? 'Tu' : p.first} · {p.place}</span>}
        </button>;
      })}
      <p className="fmNote">Solo la città, mai la posizione esatta</p>
    </div>
    <div className="fmCards" ref={cards}>
      {people.length ? people.map(p => <div key={p.id} data-id={p.id} className={'fmCard' + (sel === p.id ? ' on' : '')}>
        <button type="button" className="fmWho" onClick={() => { const pin = pins.find(x => x.id === p.id); if (pin) focus(pin); else onOpen(p); }}>
          <span className="fmAv" aria-hidden="true">{p.face}</span>
          <span className="fmText"><strong>{p.first}</strong><small>{p.mode === 'going' ? <Plane size={12} aria-hidden="true" /> : <MapPin size={12} aria-hidden="true" />}{p.mode === 'going' ? `Va a ${p.place}${p.when}` : `È a ${p.place}`}</small></span>
        </button>
        <button type="button" className="fmAdvise" aria-label={`Consiglia un posto a ${p.first}`} onClick={() => onAdvise(p)}>Consiglia</button>
      </div>)
        : <div className="fmEmpty"><strong>Il mondo è tutto da riempire</strong><small>Quando un amico dice dove va, compare qui sulla sua città.</small></div>}
    </div>
  </div>, document.body);
}
