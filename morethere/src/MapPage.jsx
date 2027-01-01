// The page of the map: one map, and one sheet that follows it. From afar who is out and what you could do together; over
// an area what you all have there, whatever town it is in; on a town its page. The sheet is dragged with a finger.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Globe, LocateFixed, MapPin, Minus, Navigation, Plane, Plus, Search, Share, X } from 'lucide-react';
import WorldMap from './WorldMap.jsx';
import { TILES_FROM } from './lib/mapStyle.js';
import { countryOf } from './lib/world.js';

const FAR = 5; // before this you are looking at the world, after it at an area

/** A sheet with three heights. Dragged by its head; raised by scrolling the list; as a column where there is room. */
function Sheet({ stops, stop, onStop, wide, town, at, head, children, ...rest }) {
  const el = useRef(null); const grab = useRef(null); const quiet = useRef(0);
  const down = e => { if (wide || e.button > 0 || e.target.closest('button,a,input')) return; grab.current = { y: e.clientY, h: el.current.offsetHeight, t: performance.now(), moved: false }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = e => { const g = grab.current; if (!g) return; const d = g.y - e.clientY; if (!g.moved && Math.abs(d) < 5) return; g.moved = true; el.current.classList.add('drag'); el.current.style.height = `${Math.max(stops.low - 20, Math.min(stops.up, g.h + d))}px`; g.v = (e.clientY - (g.last ?? g.y)) / Math.max(1, performance.now() - g.t); g.last = e.clientY; g.t = performance.now(); };
  const up = () => { const g = grab.current; grab.current = null; if (!g) return; const s = el.current; s.classList.remove('drag'); if (!g.moved) return onStop(stop === 'up' ? 'mid' : stop === 'low' ? 'mid' : 'up');
    const order = ['low', 'mid', 'up']; const h = s.offsetHeight; let to = order.reduce((a, b) => (Math.abs(stops[b] - h) < Math.abs(stops[a] - h) ? b : a)); if (Math.abs(g.v || 0) > 0.45) to = order[Math.max(0, Math.min(2, order.indexOf(stop) + (g.v < 0 ? 1 : -1)))]; s.style.height = `${stops[to]}px`; quiet.current = Date.now() + 400; return onStop(to); };
  useLayoutEffect(() => { if (el.current) el.current.style.height = wide ? '' : `${stops[stop]}px`; }, [stop, wide, stops.low, stops.mid, stops.up]); // eslint-disable-line react-hooks/exhaustive-deps
  // Another distance, another list: from its top. Only a finger raises the sheet, never the list changing under it.
  useLayoutEffect(() => { quiet.current = Date.now() + 400; if (el.current) el.current.scrollTop = 0; }, [at]);
  useEffect(() => { if (town) el.current?.focus({ preventScroll: true }); }, [town]); // whoever listens to the screen is told the page has changed
  return <div ref={el} tabIndex={town ? -1 : undefined} className={'placeSheet mapSheet ' + stop + (town ? ' town' : '')} onScroll={e => { if (!wide && stop !== 'up' && e.currentTarget.scrollTop > 60 && Date.now() > quiet.current && Date.now() > (rest['data-quiet'] || 0)) onStop('up'); }} {...rest}>
    <div className="msHead" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><div className="sheetGrab" aria-hidden="true" />{head}</div>
    {children}
  </div>;
}

/**
 * `people` ({ id, first, face, place, lat, lng, from, mode, … }) and `me`; `towns` and `spots` as in WorldMap; `open`: the
 * open town; `zone(view)`: the list for what is in sight; `townHead`, `townBody`: the page of the open town.
 */
export default function MapPage({ inline, people, me, moves, towns, spots, open, sel, near, nearBusy, drop, count, zone, townHead, townBody, raised, onRaise, quiet, storyCount, onStory, onAdvise, onChat, onMove, onPlace, onTown, onSpot, onAway, onDrop, onAdd, onWhere, onPhoto, onSearch, onNear, onCard, onClose, onFail }) {
  const root = useRef(null); const peek = useRef(null); const cards = useRef(null); const hand = useRef(null); const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight - (inline ? 230 : 0) }); const [peekH, setPeekH] = useState(150);
  const [view, setView] = useState({ z: 1, k: 1, center: null, towns: new Set(), spots: new Set() }); const [focus, setFocus] = useState(null);
  const wide = size.w >= 760; const mode = open ? 'town' : view.z < FAR ? 'world' : 'zone';
  useLayoutEffect(() => { const el = root.current; const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height })); ro.observe(el); return () => ro.disconnect(); }, []);
  useLayoutEffect(() => { const el = peek.current; if (!el) return undefined; const ro = new ResizeObserver(() => setPeekH(el.parentElement.offsetHeight)); ro.observe(el); setPeekH(el.parentElement.offsetHeight); return () => ro.disconnect(); }, [mode === 'town']);
  // Each distance has its own resting height; what you chose by hand stays until the distance changes.
  const [own, setOwn] = useState(null); useEffect(() => { setOwn(null); }, [mode, open?.key]);
  const rest = mode === 'world' || (mode === 'zone' && !view.towns.size && !view.spots.size) ? 'low' : 'mid'; const stop = raised ? 'up' : own || rest; const setStop = s => { onRaise(s === 'up'); setOwn(s === 'up' ? own : s); };
  const h = size.h; const outH = useRef(peekH); if (mode === 'world') outH.current = peekH; // with the friends' cards, from afar
  const stopsAt = m => ({ low: Math.min(h * 0.5, m === 'town' ? 176 : m === 'zone' ? 172 : outH.current), mid: Math.round(m === 'town' ? Math.max(h * 0.56, Math.min(300, h - 120)) : Math.max(Math.min(h * 0.46, 380), Math.min((m === 'world' ? outH.current : 70) + 90, h * 0.6))), up: h - (inline ? 6 : 64) }); const stops = stopsAt(mode);
  const resting = raised ? own || rest : stop; const room = wide ? 0 : stops[resting === 'up' ? 'mid' : resting]; const left = wide ? 436 : 0; const button = onWhere ? 56 : 0;
  const roomAt = z => { const m = open ? 'town' : z < FAR ? 'world' : 'zone'; return (wide ? 0 : m === mode ? room : stopsAt(m)[m === 'world' ? 'low' : 'mid']) + (m === 'world' ? button : 0); };
  const everyone = useMemo(() => [...people, ...(me && me.lat != null ? [{ ...me, me: true }] : [])].filter(p => p.lat != null), [people, me]);
  // The countries you and your friends have kept something in: the world lights up as the memory grows.
  const [lands, setLands] = useState(null); useEffect(() => { let on = true; import('./lib/countries110m.json').then(m => { if (on) setLands(m.default || m); }).catch(() => {}); return () => { on = false; }; }, []);
  const seen = useRef(new Map()); const litKey = [...towns.map(t => `${t.key}${t.lat}${t.mine}`), ...everyone.map(p => `${p.place}${p.lat}`)].join('|');
  const lit = useMemo(() => { if (!lands) return []; const m = new Map(); const look = (at, mine) => { const k = `${at.lat},${at.lng}`; if (!seen.current.has(k)) seen.current.set(k, countryOf([at.lng, at.lat], lands)); const c = seen.current.get(k); if (c) m.set(c, m.get(c) || !!mine); }; towns.forEach(t => look(t, t.mine)); everyone.forEach(p => look(p, p.me)); return lands.filter(c => m.has(c[0])).map(c => ({ name: c[0], shape: c[3], mine: m.get(c[0]) })); }, [lands, litKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [hint, setHint] = useState(() => { try { return !localStorage.getItem('mt_map_hint2'); } catch { return true; } });
  useEffect(() => { if (!hint) return undefined; const t = setTimeout(() => { setHint(false); try { localStorage.setItem('mt_map_hint2', '1'); } catch { /* ok */ } }, 5200); return () => clearTimeout(t); }, [hint]);
  const keys = e => { if (e.key !== 'Escape' || e.defaultPrevented) return; e.stopPropagation(); if (focus) setFocus(null); else if (open) onAway(); else if (!inline) onClose(); };
  useEffect(() => { if (inline) return undefined; const f = e => { if (e.key === 'Escape' && (e.target === document.body || root.current?.contains(e.target))) keys(e); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }); // eslint-disable-line react-hooks/exhaustive-deps
  const show = ids => { setFocus(ids); if (ids?.length === 1) cards.current?.querySelector(`[data-id="${ids[0]}"]`)?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); else cards.current?.scrollTo?.({ left: 0 }); };
  const nStory = p => (onStory ? storyCount(p) : 0); const pick = focus && focus.length > 1 ? people.filter(p => focus.includes(p.id)) : people;

  const row = <div className="wmFind">
    <button type="button" className="fmPlaces" onClick={onSearch}><Search size={19} aria-hidden="true" /><span>Cerca un luogo</span>{mode === 'world' && count > 0 && <small>{count === 1 ? '1 luogo' : `${count} luoghi`}{lit.length > 1 ? `, ${lit.length} nazioni` : ''}</small>}</button>
    {onNear && <button type="button" className="fmNear" aria-label="Vicino a me" title="Vicino a me" disabled={nearBusy} onClick={onNear}><LocateFixed size={19} aria-hidden="true" /></button>}</div>;
  const out = mode === 'world' && pick.length + moves.length > 0 && <div className="fmCards" ref={cards}>
    {pick.map(p => <div key={p.id} data-id={p.id} className={'fmCard' + (focus?.length === 1 && focus[0] === p.id ? ' on' : '')}>
      <button type="button" className="fmWho" aria-label={nStory(p) ? `${p.first}, ${p.place}: ${nStory(p)} nella storia` : undefined} onClick={() => { if (p.lat == null) return onChat(p); show([p.id]); hand.current?.fly({ lat: p.lat, lng: p.lng }, 4.6); return onStory(p); }}>
        <span className={'fmAv' + (nStory(p) ? ' hasStory' : '')} aria-hidden="true">{p.face}</span>
        <span className="fmText"><strong>{p.first}</strong><small>{p.mode === 'going' ? <Plane size={12} aria-hidden="true" /> : <MapPin size={12} aria-hidden="true" />}{p.cross || (p.mode === 'going' ? (p.fromName ? `${p.fromName} → ${p.place}${p.when}` : `Va a ${p.place}${p.when}`) : `È a ${p.place}`)}</small></span>
      </button>
      {p.cross ? <button type="button" className="fmAdvise" aria-label={`Scrivi a ${p.first}: ${p.cross}`} onClick={() => onChat(p)}>Scrivi</button> : <button type="button" className="fmAdvise" aria-label={`Consiglia un posto a ${p.first}`} onClick={() => onAdvise(p)}>Consiglia</button>}
    </div>)}
    {!(focus && focus.length > 1) && moves.map(m => <div key={'m' + m.key} className="fmCard move">
      <button type="button" className="fmWho" aria-label={`${m.city}: ${m.line}`} onClick={() => (m.act === 'invite' ? onMove(m) : onPlace(m.key))}><span className="fmPic" aria-hidden="true">{m.img ? <img src={m.img} alt="" /> : m.face || <MapPin size={18} />}</span><span className="fmText"><strong>{m.city}</strong><small>{m.line}</small></span></button>
      <button type="button" className="fmGo" aria-label={m.act === 'go' ? `Andiamo ${m.at} insieme` : m.act === 'space' ? `Crea lo spazio ${m.city}` : m.act === 'invite' ? 'Invita un amico' : `Apri ${m.city}`} onClick={() => onMove(m)}>{m.act === 'go' ? 'Andiamoci' : m.act === 'space' ? 'Crea' : m.act === 'invite' ? 'Invita' : 'Apri'}</button>
    </div>)}</div>;
  const whole = view.k < 1.35;

  const ui = <div ref={root} className={'fmap wmap ' + mode + (inline ? ' inline' : '') + (wide ? ' wide' : '') + (stop === 'up' ? ' raised' : '')} style={{ '--room': `${room}px` }} role={inline ? 'region' : 'dialog'} aria-modal={inline ? undefined : 'true'} aria-label="La vostra mappa" onKeyDown={keys}>
    <WorldMap people={everyone} towns={towns} spots={spots} lit={lit} open={open} sel={sel} near={near} room={room} roomAt={roomAt} left={left} top={inline ? 0 : 58} focus={focus} onFocus={show} storyCount={storyCount} onStory={onStory} onPlace={onPlace} onTown={onTown} onSpot={onSpot} onView={setView} onTouch={() => { if (stop === 'up') setStop(rest); }} onAway={onAway} onFail={onFail} drop={drop} onDrop={onDrop} onAdd={onAdd} hand={hand} />
    {!inline && <div className="wmTop"><button type="button" className="fmRound" aria-label="Chiudi la mappa" onClick={onClose}><X size={20} /></button>{mode === 'world' && <strong>La vostra mappa</strong>}</div>}
    <div className="wmTools">
      {mode === 'town' ? spots.some(s => s.key === open.key) && <button type="button" className={'fmMe cmNear' + (near ? ' on' : '')} aria-pressed={!!near} disabled={nearBusy} onClick={() => onNear(open)}><LocateFixed size={15} aria-hidden="true" />Vicino a me</button>
        : <>{mode === 'world' && onCard && <button type="button" className="fmRound" aria-label="Condividi la tua mappa" title="Condividi la tua mappa" onClick={onCard}><Share size={19} /></button>}<button type="button" className="fmRound" aria-label={whole ? 'Vai sui tuoi amici' : 'Tutto il mondo'} onClick={() => { show(null); if (whole) hand.current?.home(); else hand.current?.whole(); }}>{whole ? <LocateFixed size={19} /> : <Globe size={19} />}</button></>}
    </div>
    <div className="wmZoom" role="group" aria-label="Zoom"><button type="button" aria-label="Avvicina" onClick={() => hand.current?.closer()}><Plus size={18} /></button><button type="button" aria-label="Allontana" onClick={() => hand.current?.back()}><Minus size={18} /></button></div>
    {hint && mode === 'world' && <p className="fmHint" aria-hidden="true">Tocca due volte per avvicinarti</p>}
    {mode === 'world' && onWhere && <div className="wmMe"><button type="button" className={'fmMe' + (me ? ' on' : '')} onClick={onWhere}><Navigation size={15} aria-hidden="true" />{me ? (me.mode === 'going' ? `Stai andando a ${me.place}` : `Sei a ${me.place}`) : 'Dove sei? Dove vai?'}</button>{onPhoto && <button type="button" className="fmShot" aria-label={`Aggiungi una foto da ${me?.place || 'qui'}`} onClick={onPhoto}><Camera size={19} aria-hidden="true" /></button>}</div>}
    {view.z >= TILES_FROM && <p className="cmCredit">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> · <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> · <a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a></p>}
    {open ? <Sheet key="town" town stops={stops} stop={stop} onStop={setStop} wide={wide} data-quiet={quiet?.current || 0} role="dialog" aria-label={`${open.city}: cosa sapete`} head={townHead}>{townBody}</Sheet>
      : <Sheet key="zone" at={mode} stops={stops} stop={stop} onStop={setStop} wide={wide} role="group" aria-label="Cosa c’è qui" head={<div ref={peek}>{row}{out}</div>}>
        {zone({ ...view, far: mode === 'world', fly: (p, zoom) => hand.current?.fly(p, zoom) })}
      </Sheet>}
  </div>;
  return inline ? ui : createPortal(ui, document.body);
}
