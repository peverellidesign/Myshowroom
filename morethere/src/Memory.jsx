// What stays in mind of everything you saved, as one flower: firm in the middle, fading towards the edge. And a small test,
// because looking for a thing in your memory fixes it more than reading it again. Rules and studies: src/lib/memory.js.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { garden, fourOf, momentOf, yourWords, ALIVE } from './lib/memory.js';
import { seats } from './lib/insight.js';
import { S, H, R, disc, shortly, still, useSeen, Caption, readPhoto } from './Drawing.jsx';

const TINTS = [[0.85, '#223153'], [ALIVE, '#5b6b8f'], [0.5, '#a1adc6'], [0.3, '#cdd4e1'], [0, '#e6e9f0']];

/** The photo in a few dots, then in more: each clue makes it clearer. */
function Dotted({ src, level }) {
  const canvas = useRef(null); const [pic, setPic] = useState(null);
  useEffect(() => { let off = false; setPic(null); readPhoto(src).then(p => !off && setPic(p), () => {}); return () => { off = true; }; }, [src]);
  useEffect(() => { const el = canvas.current; if (!el || !pic) return undefined; const px = Math.min(3, window.devicePixelRatio || 1); el.width = el.height = S * px; const c = el.getContext('2d'); const n = [46, 150, 560][level]; const r = (R / Math.sqrt(n)) * 0.82; const dots = seats(n, R + 6, 60).at.map(([a, b]) => ({ a: a + H, b: b + H, rgb: pic.at(a, b, [6, 3, 1][level]).map(Math.round).join(',') }));
    const draw = k => { c.setTransform(px, 0, 0, px, 0, 0); c.clearRect(0, 0, S, S); dots.forEach((d, i) => { const g = Math.max(0, Math.min(1, k * 2 - i / n)); if (!g) return; c.fillStyle = `rgb(${d.rgb})`; c.beginPath(); c.arc(d.a, d.b, r * (1 - (1 - g) ** 3), 0, 7); c.fill(); }); };
    if (still()) { draw(1); return undefined; } let raf; const t0 = performance.now(); const go = t => { const k = Math.min(1, (t - t0) / 700); draw(k); if (k < 1) raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf); }, [pic, level]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

/** «Te la ricordi?»: the title covered, a clue at a time, then the answer. What you say moves its curve. */
function Recall({ list, photo, placeOf, whoOf, onMet, onClose }) {
  const [k, setK] = useState(0); const [level, setLevel] = useState(0); const [open, setOpen] = useState(false); const [known, setKnown] = useState(0); const item = list[k]; const head = useRef(null); useEffect(() => head.current?.focus(), []);
  const answer = yes => { onMet(item.id, yes ? 'y' : 'n'); setKnown(n => n + (yes ? 1 : 0)); setK(k + 1); setLevel(0); setOpen(false); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }; const img = item && photo(item); const words = item ? String(item.title).replace(/\s+/g, ' ').trim().split(' ').slice(0, 14) : []; const point = item && (String(item.note || '').split('\n').find(l => l.startsWith('• '))?.slice(2) || yourWords(item));
  const hint = item && [`Salvata ${momentOf(item.created).replace(/^./, c => c.toLowerCase())}`, level > 0 && [placeOf(item) && `a ${placeOf(item)}`.replace(/^a (A\p{L})/u, 'ad $1'), whoOf(item) && `da ${whoOf(item)}`].filter(Boolean).join(', '), level > 1 && item.collection && `in «${item.collection}»`].filter(Boolean).join(', ');
  return createPortal(<div className="overlay" role="presentation" onClick={onClose}><div className="modal sheet memSheet" role="dialog" aria-modal="true" aria-label="Te la ricordi?" onClick={e => e.stopPropagation()} onKeyDown={key}>
    <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2 ref={head} tabIndex={-1}>{item ? 'Te la ricordi?' : 'Fatto'}</h2><button type="button" className="close" aria-label="Chiudi" onClick={onClose}><X /></button></div>
    {!item ? <><div className="memEnd" role="status"><strong>{known} su {list.length}</strong><p>Averle cercate nella memoria le fissa più che rileggerle.</p></div><button type="button" className="pill dark wide" onClick={onClose}>Chiudi</button></> : <>
      <div className="memStep" role="img" aria-label={`${k + 1} di ${list.length}`}>{list.map((x, j) => <i key={x.id} className={j <= k ? 'on' : ''} />)}</div>
      {img && <div className="memPic">{open ? <img src={img} alt="" /> : <Dotted src={img} level={level} />}</div>}
      <p className="memTitle" aria-live="polite">{open ? shortly(item.title, 90) : words.map((w, j) => <i key={j} style={{ '--n': Math.max(1, Math.min(12, [...w].length - (level ? 1 : 0))) }} aria-label={level ? `${[...w][0]}…` : 'parola coperta'}>{level > 0 && [...w][0]}</i>)}</p>
      <p className="memHint">{open ? shortly(point || hint, 110) : hint}</p>
      <div className="memActs">{open ? <><button type="button" className="pill outline" onClick={() => answer(false)}>Mi era sfuggita</button><button type="button" className="pill dark" onClick={() => answer(true)}>La ricordavo</button></> : <><button type="button" className="pill outline" disabled={level > 1} onClick={() => setLevel(level + 1)}>Un indizio</button><button type="button" className="pill dark" onClick={() => setOpen(true)}>Scopri</button></>}</div></>}
  </div></div>, document.querySelector('.app') || document.body);
}

export default function MemoryGarden({ items, log, photo, placeOf, whoOf, onMet, onOpen }) {
  const [ref, seen] = useSeen(); const [sel, setSel] = useState(-1); const [four, setFour] = useState(null); const rows = useMemo(() => garden(items, log), [items, log]); const next = useMemo(() => fourOf(rows), [rows]);
  const shown = useMemo(() => (rows.length <= 900 ? rows : rows.filter((_, k) => Math.floor((k * 900) / rows.length) !== Math.floor(((k - 1) * 900) / rows.length))), [rows]); const s = useMemo(() => seats(shown.length, R + 4, 22), [shown.length]); const r = s.dot; useEffect(() => setSel(-1), [rows]);
  const petals = useMemo(() => { const out = []; for (let k = 0; k < shown.length; k += Math.ceil(shown.length / 24)) { const d = {}; for (let j = k; j < Math.min(shown.length, k + Math.ceil(shown.length / 24)); j++) { const f = TINTS.find(t => shown[j].left >= t[0])[1]; d[f] = (d[f] || '') + disc(s.at[j][0], s.at[j][1], r); } out.push(Object.entries(d)); } return out; }, [shown, s, r]);
  if (rows.length < 6) return null; const alive = rows.filter(x => x.left >= ALIVE).length; const c = shown[sel]; const pick = e => { const b = e.currentTarget.getBoundingClientRect(); const x = ((e.clientX - b.left) / b.width) * S - H, y = ((e.clientY - b.top) / b.height) * S - H; let best = -1, d = 24; s.at.forEach(([a, q], k) => { const v = Math.hypot(a - x, q - y); if (v < d) { d = v; best = k; } }); setSel(best === sel ? -1 : best); };
  const key = e => { const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (step) { e.preventDefault(); setSel(k => (k + step + shown.length + (k < 0 && step < 0 ? 1 : 0)) % shown.length); } else if (e.key === 'Escape' && c) { e.stopPropagation(); setSel(-1); } };
  return <section className="dbCard memGarden" aria-label="Cosa ti resta in mente"><div className="dbHead"><h3>Cosa ti resta in mente</h3><small>stima</small></div>
    <div ref={ref} className={'insDraw' + (seen ? ' in' : '')}><svg viewBox={`${-H} ${-H} ${S} ${S}`} role="slider" tabIndex={0} aria-label="Le tue scoperte, dalla più viva alla più sbiadita. Usa le frecce" aria-valuemin={0} aria-valuemax={shown.length} aria-valuenow={sel + 1} aria-valuetext={c ? `${c.item.title}, ne resta circa il ${Math.round(c.left * 20) * 5}%` : `${alive} su ${rows.length}`} onClick={pick} onKeyDown={key}>
      {petals.map((p, k) => <g key={k} className="insRing" style={{ '--k': k * 0.7 }}>{p.map(([f, d]) => <path key={f} d={d} fill={f} />)}</g>)}{c && <circle cx={s.at[sel][0]} cy={s.at[sel][1]} r={r + 4.5} fill="none" stroke="#223153" strokeWidth="2" />}</svg></div>
    {c ? <Caption huge={false} strong={shortly(c.item.title)} small={`Ne resta circa il ${Math.round(c.left * 20) * 5}%`} label={`Apri ${c.item.title}`} go={() => onOpen(c.item)} /> : <Caption strong={`${alive} su ${rows.length}`} small="Ancora vive. Verso il bordo, quelle che stanno sbiadendo" />}
    {next.length === 4 && <button type="button" className="pill outline wide memGo" onClick={() => setFour(next)}>Te le ricordi? Prova con 4</button>}
    {four && <Recall list={four} photo={photo} placeOf={placeOf} whoOf={whoOf} onMet={onMet} onClose={() => setFour(null)} />}</section>;
}
