import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUp, MapPin, Play, X } from 'lucide-react';

// Before a photo or a video goes: look at it, write under it, see where it will be on the map. One message.
export default function MediaCompose({ draft, placeFor, onSend, onClose }) {
  const { items, label, group } = draft;
  const [i, setI] = useState(0); const [words, setWords] = useState(''); const [typed, setTyped] = useState(null); // null: the app reads it; '': off the map
  const [asking, setAsking] = useState(false); const box = useRef(null); const [h, setH] = useState(null);
  const place = typed ?? placeFor(words); const cur = items[Math.min(i, items.length - 1)];
  useEffect(() => { const el = box.current; if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 110)}px`; } }, [words]);
  useEffect(() => { const v = window.visualViewport; if (!v) return undefined; const fit = () => setH(v.height); fit(); v.addEventListener('resize', fit); return () => v.removeEventListener('resize', fit); }, []);
  const send = () => onSend(items, words.trim(), typed !== null ? typed.trim() : place || null);
  return createPortal(<div className="app photoLayer"><form className="mcSheet" style={h ? { height: h } : undefined} role="dialog" aria-modal="true" aria-label={`Manda ${group ? 'al gruppo' : `a ${label}`}`} onSubmit={e => { e.preventDefault(); setAsking(false); }} onKeyDown={e => e.key === 'Escape' && onClose()}>
    <header className="mcHead"><button type="button" className="mcClose" aria-label="Annulla" onClick={onClose}><X size={22} /></button><strong>{group ? `«${label}»` : label}</strong><span aria-hidden="true" /></header>
    <div className="mcStage">{cur.video ? <video key={cur.url} src={cur.url} poster={cur.poster} controls playsInline preload="metadata" /> : <img src={cur.url} alt="La foto che stai per mandare" />}</div>
    {items.length > 1 && <div className="mcStrip" role="group" aria-label={`${items.length} da mandare`}>{items.map((x, k) => <button key={x.url} type="button" className={k === i ? 'on' : ''} aria-label={`${x.video ? 'Video' : 'Foto'} ${k + 1}`} aria-pressed={k === i} onClick={() => setI(k)}><img src={x.poster || x.url} alt="" />{x.video && <Play size={14} aria-hidden="true" />}</button>)}</div>}
    <div className="mcPlace">{asking ? <input autoFocus aria-label="In che città?" placeholder="In che città?" maxLength={60} value={typed || ''} onChange={e => setTyped(e.target.value)} onBlur={() => { setAsking(false); if (!typed) setTyped(null); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
      : place ? <><span className="mcCity"><button type="button" aria-label={`Luogo: ${place}. Cambia`} onClick={() => { setTyped(place); setAsking(true); }}><MapPin size={15} aria-hidden="true" /> {place}</button><button type="button" aria-label="Non metterla sulla mappa" onClick={() => setTyped('')}><X size={15} /></button></span><small>Sulla mappa, solo per {group ? 'il gruppo' : 'voi due'}</small></>
        : <button type="button" className="mcAsk" onClick={() => { setTyped(''); setAsking(true); }}><MapPin size={15} aria-hidden="true" /> Dove?</button>}</div>
    <div className="mcBar"><textarea ref={box} rows={1} aria-label="Didascalia" placeholder="Aggiungi una didascalia" maxLength={2000} value={words} onChange={e => setWords(e.target.value)} />
      <button type="button" className="mcSend" aria-label="Invia" onClick={send}><ArrowUp size={21} /></button></div>
  </form></div>, document.body);
}
