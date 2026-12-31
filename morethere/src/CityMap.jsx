// The streets of one city, with only your places and your friends' on them. Loaded when a city is opened; drawn on
// the phone with MapLibre. What the map service sees is which part of the map is asked for, never whose places they are.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl/dist/maplibre-gl-csp';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-csp-worker?url';
import { Bed, Check, Landmark, MapPin, Plus, UtensilsCrossed } from 'lucide-react';
import { cityStyle } from './lib/cityStyle.js';
import { gather, boundsOf } from './lib/spots.js';

maplibregl.setWorkerUrl(workerUrl);
const ICON = { eat: UtensilsCrossed, see: Landmark, sleep: Bed };
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** `pins`: [{ id, lat, lng, title, label, group, face, tried }]; `room`: pixels covered by the sheet below. */
export default function CityMap({ city, center, pins, sel, onPick, me, room, onLeave, onTouch, onFail, drop, onDrop, onAdd }) {
  const box = useRef(null); const map = useRef(null); const els = useRef(new Map()); const [ready, setReady] = useState(false);
  const held = useRef(false); const [groups, setGroups] = useState([]); const live = useRef({}); live.current = { pins, me, onLeave, onTouch, room, drop, onDrop };
  const pad = () => { const h = box.current?.clientHeight || 600; if (window.innerWidth >= 760) return { top: 96, bottom: 60, left: 486, right: 70 }; const b = Math.min(live.current.room || 0, h - 220); return { top: 88, bottom: b + 50, left: 46, right: 46 }; }; // on a wide screen the sheet is on the left
  const up = () => { const b = pad(); return [(b.left - b.right) / 2, (b.top - b.bottom) / 2]; }; // the middle of what the sheet leaves free
  const place = () => { const m = map.current; if (!m) return; els.current.forEach((el, key) => { const p = el && el.__at; if (!p) return; const q = m.project([p.lng, p.lat]); el.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`; }); };
  const regroup = () => { const m = map.current; if (!m) return; const by = new Map(live.current.pins.map(p => [p.id, p])); const pts = live.current.pins.map(p => ({ id: p.id, ...m.project([p.lng, p.lat]) }));
    setGroups(gather(pts).map(g => { const l = g.ids.map(id => by.get(id)); return { key: l.map(p => p.id).join('|'), list: l, at: l.length === 1 ? l[0] : { lat: l.reduce((n, p) => n + p.lat, 0) / l.length, lng: l.reduce((n, p) => n + p.lng, 0) / l.length } }; })); };
  const fit = (pts, max = 15) => { const m = map.current; const b = boundsOf(pts, center); if (m && b) m.fitBounds(b, { padding: pad(), maxZoom: max, duration: still() ? 0 : 700 }); };

  // The street under your finger, read from the map already on the phone: nobody is asked.
  const streetAt = ({ lat, lng }) => { const m = map.current; if (!m) return ''; const at = m.project([lng, lat]); let best = '', d = 60;
    for (const f of m.querySourceFeatures('m', { sourceLayer: 'transportation_name' })) { const name = f.properties['name:it'] || f.properties.name; if (!name) continue;
      for (const line of f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : []) { const q = line.map(c => m.project(c));
        for (let k = 1; k < q.length; k++) { const a = q[k - 1], b = q[k]; const vx = b.x - a.x, vy = b.y - a.y; const t = Math.max(0, Math.min(1, ((at.x - a.x) * vx + (at.y - a.y) * vy) / (vx * vx + vy * vy || 1))); const n = Math.hypot(a.x + t * vx - at.x, a.y + t * vy - at.y); if (n < d) { d = n; best = name; } } } }
    return best; };
  // Touching a street or a square puts a point there, ready to become a place of yours.
  const touch = ll => { const m = map.current; const at = { lat: ll.lat, lng: ll.lng }; const set = () => live.current.onDrop?.({ ...at, street: streetAt(at) }); if (m.getZoom() >= 14.5) return set();
    live.current.onDrop?.({ ...at, street: '' }); m.easeTo({ center: ll, zoom: 15.6, offset: up(), duration: still() ? 0 : 600 }); m.once('idle', () => { const now = live.current.drop; if (map.current === m && now && now.lat === at.lat && now.lng === at.lng) set(); }); };

  useEffect(() => {
    let m; try { m = new maplibregl.Map({ container: box.current, style: cityStyle, center: [center.lng, center.lat], zoom: 12.2, minZoom: 7.5, maxZoom: 18.5, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: 120 }); } catch { onFail(); return undefined; }
    m.touchZoomRotate.disableRotation(); m.keyboard.disableRotation(); map.current = m;
    // No signal, or an old phone: never a blank map, the page goes on without it.
    let drew = false; const slow = setTimeout(() => { if (!drew) onFail(); }, 12000);
    m.on('sourcedata', e => { if (!drew && e.sourceId === 'm' && e.tile) { drew = true; clearTimeout(slow); setReady(true); } });
    // A piece of the city that did not arrive (a tunnel, a lift) is asked for again, three times at most.
    const again = new Map(); m.on('error', e => { const id = e.tile?.tileID?.canonical; if (!id || e.sourceId !== 'm') return; const k = `${id.z}/${id.x}/${id.y}`; const n = (again.get(k) || 0) + 1; again.set(k, n); if (n < 4) setTimeout(() => { if (map.current === m) m.refreshTiles('m', [id]); }, 1200 * n); });
    m.on('error', e => { if (!drew && ((e.sourceId === 'm' && !e.tile) || /webgl|context/i.test(String(e?.error?.message)))) onFail(); });
    m.on('render', place); m.on('moveend', regroup);
    const touched = e => { if (e.originalEvent) { held.current = true; live.current.onTouch?.(); } }; m.on('movestart', touched); m.on('click', e => { touched(e); if (live.current.onDrop) touch(e.lngLat); });
    // Pinching all the way out goes back to the world.
    m.on('zoomend', e => { if (e.originalEvent && m.getZoom() < 8.2) live.current.onLeave?.(); });
    m.easeTo({ center: [center.lng, center.lat], offset: up(), duration: 0 });
    if (import.meta.env.DEV) window.__cityMap = m;
    return () => { clearTimeout(slow); map.current = null; m.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The first places decide the view. Those found later join it: the view moves only if one of them is out of sight,
  // and never once you have moved the map or chosen a place yourself.
  const ids = pins.map(p => `${p.id}@${p.lat},${p.lng}`).join(' ');
  const seen = p => { const q = map.current.project([p.lng, p.lat]); const b = pad(); const { clientWidth: w, clientHeight: h } = box.current; return q.x > b.left - 26 && q.x < w - b.right + 26 && q.y > b.top - 24 && q.y < h - b.bottom + 10; };
  // You and what is nearest, or every place of the city.
  const view = () => { const { pins: l, me: here } = live.current; if (!here) return fit(l); const far = p => Math.hypot(p.lat - here.lat, (p.lng - here.lng) * Math.cos((here.lat * Math.PI) / 180)); return fit([here, ...[...l].sort((a, b) => far(a) - far(b)).slice(0, 4)], 16); };
  useEffect(() => { regroup(); if (!pins.length) return undefined; const t = setTimeout(() => { if (map.current && !held.current && (live.current.me || live.current.pins.some(p => !seen(p)))) view(); }, 350); return () => clearTimeout(t); }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const m = map.current; const p = sel && pins.find(x => x.id === sel); if (m && p) { held.current = true; m.easeTo({ center: [p.lng, p.lat], zoom: Math.max(m.getZoom(), 15), offset: up(), duration: still() ? 0 : 500 }); } }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (me && map.current) { held.current = false; view(); } }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(place);
  const hold = (key, at) => el => { if (el) { el.__at = at; els.current.set(key, el); } else els.current.delete(key); };
  const open = g => { const m = map.current; if (g.list.length === 1) return onPick(g.list[0].id); const far = Math.max(...g.list.map(p => Math.hypot(p.lat - g.at.lat, p.lng - g.at.lng)));
    // The same address: nothing to open any further, so the first of them is chosen, then the next.
    if (far < .00012 || m.getZoom() > 17.8) { const k = g.list.findIndex(p => p.id === sel); return onPick(g.list[(k + 1) % g.list.length].id); }
    const b = new maplibregl.LngLatBounds(); g.list.forEach(p => b.extend([p.lng, p.lat])); m.fitBounds(b, { padding: pad(), maxZoom: 18, duration: still() ? 0 : 500 }); };
  const shown = useMemo(() => groups.filter(g => g.list.every(p => pins.some(x => x.id === p.id))), [groups, ids]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div className={'cityMap' + (ready ? ' ready' : '')}>
    <div className="cmCanvas" ref={box} role="application" aria-label={`Strade di ${city}`} />
    <div className="cmPins">
      {me && <span className="cmMe" ref={hold('me', me)} aria-hidden="true"><i /></span>}
      {drop && <div className="cmDrop" ref={hold('drop', drop)}><i aria-hidden="true" /><button type="button" onClick={onAdd} aria-label={`Aggiungi un posto${drop.street ? ` in ${drop.street}` : ' qui'}`}>{drop.street && <span>{drop.street}</span>}<b><Plus size={15} strokeWidth={2.2} aria-hidden="true" />Aggiungi</b></button></div>}
      {shown.map(g => { const p = pins.find(x => x.id === g.list[0].id) || g.list[0]; const many = g.list.length > 1; const on = g.list.some(x => x.id === sel); const Icon = ICON[p.group] || MapPin; const face = !many && p.face;
        return <button key={g.key} type="button" ref={hold(g.key, g.at)} className={'cmPin' + (many ? ' many' : face ? ' face' : '') + (on ? ' on' : '')} aria-pressed={on} aria-label={many ? `${g.list.length} posti vicini: ${g.list.slice(0, 3).map(x => x.title).join(', ')}` : p.label} onClick={() => open(g)}>
          <span className="cmDot" aria-hidden="true">{many ? g.list.length : face || <Icon size={16} strokeWidth={2} />}</span>
          {!many && p.tried && <span className="cmTried" aria-hidden="true"><Check size={9} strokeWidth={4} /></span>}
          {on && !many && <span className="cmName" aria-hidden="true">{p.title}</span>}
        </button>; })}
    </div>
  </div>;
}
