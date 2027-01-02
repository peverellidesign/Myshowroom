// A discovery, or a whole collection, outside morethere: as a picture, as a sheet of paper, as its link. One thing at a time, and
// one button. The files are made on the phone as soon as the panel opens, so that the phone's own share sheet (AirDrop, WhatsApp,
// Mail, print) opens at the first tap. How they are drawn: lib/press.js.
import React, { useEffect, useRef, useState } from 'react';
import { registerPlugin, Capacitor } from '@capacitor/core';
import { Copy, Download, Printer, Share, X } from 'lucide-react';
import { asPng, drawCard, drawPage, drawReview, fileName, lineOf, pdfFile, pictureFile, pieceOf, printPages, quoteOf } from './lib/press.js';

const touch = () => window.matchMedia?.('(pointer: coarse)').matches;
const canPass = file => { try { return !!navigator.canShare?.({ files: [file] }); } catch { return false; } };
// An app on the iPhone's Home Screen has no print window: its share sheet does.
const homeApp = () => navigator.standalone === true; const native = () => !!Capacitor.isNativePlatform?.();
const base64 = async blob => { const d = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s); };

/**
 * @param item, photo, source: one discovery; `facts()` what its page states, already kept on the phone or asked now
 * @param review { title, list, factsOf, sourceOf }: a collection instead; only what this phone already knows of each page
 */
export default function PassOn({ item, photo = '', source = '', facts, review: given, onClose, toast }) {
  const [review] = useState(() => given && { title: given.title, pieces: given.list.map(i => pieceOf(i, { facts: given.factsOf(i), source: given.sourceOf(i) })) });
  const [mode, setMode] = useState(review ? 'page' : 'card'); const [mine, setMine] = useState(false); const [piece, setPiece] = useState(null); const [out, setOut] = useState(null); const [step, setStep] = useState(''); const [busy, setBusy] = useState(false); const made = useRef([]);
  useEffect(() => { if (review) return undefined; let off = false; const set = f => { if (!off) { off = true; setPiece(pieceOf(item, { facts: f, source, photo })); } }; const t = setTimeout(() => set(null), 1500); Promise.resolve(facts?.()).then(set, () => set(null)); return () => { off = true; clearTimeout(t); }; }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const list = made.current; return () => list.splice(0).forEach(u => URL.revokeObjectURL(u)); }, []);
  useEffect(() => { if (!review && !piece) return undefined; if (mode === 'link') return undefined; let off = false; setOut(null); setStep(''); (async () => {
    const title = review ? review.title : piece.title; const sheets = review ? await drawReview(review.pieces, { title, words: mine, onPage: (n, of) => { if (off) throw new Error('left'); setStep(`Pagina ${n} di ${of}`); } }) : [await (mode === 'card' ? drawCard : drawPage)(piece, { words: mine })];
    const file = mode === 'card' ? pictureFile(sheets[0], fileName(title, 'jpg')) : await pdfFile(sheets, fileName(title, 'pdf'), title); const urls = sheets.map(s => URL.createObjectURL(s.blob)); made.current.push(...urls); if (!off) setOut({ mode, sheets, file, urls });
  })().catch(e => { if (!off && e.message !== 'left') { setStep(''); toast('Non riesco a prepararla: riprova'); } }); return () => { off = true; }; }, [piece, mode, mine, review]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(out.file), download: out.file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000); toast(out.mode === 'card' ? 'Immagine salvata' : 'PDF salvato'); };
  const pass = async data => { try { await navigator.share(data); } catch (e) { if (e?.name !== 'AbortError') toast('Condivisione non riuscita'); } };
  const copy = async (what, said) => { try { await (typeof what === 'string' ? navigator.clipboard.writeText(what) : navigator.clipboard.write([new ClipboardItem({ 'image/png': what.png() })])); toast(said); } catch { toast('Non riesco a copiare da qui'); } };
  const print = async () => { if (native() && Capacitor.isPluginAvailable?.('Paper')) { setBusy(true); try { await registerPlugin('Paper').print({ data: await base64(out.file), name: out.file.name.replace(/\.pdf$/, '') }); } catch { toast('Non trovo una stampante'); } finally { setBusy(false); } return; }
    if ((native() || homeApp()) && canPass(out.file)) return pass({ files: [out.file] }); await printPages(out.urls); };

  const now = out?.mode === mode ? out : null; const sharing = now && canPass(now.file); const first = mode === 'link' ? (navigator.share ? 'pass' : 'copy') : sharing && touch() ? 'pass' : 'save'; const link = piece?.url; const words = review ? review.pieces.some(p => p.words) : !!piece?.words; const quote = piece ? quoteOf(piece) : '';
  const go = () => (mode === 'link' ? (first === 'pass' ? pass({ title: piece.title, url: link }) : copy(link, 'Link copiato')) : first === 'pass' ? pass({ files: [now.file] }) : save());
  const quiet = mode === 'link' ? [first === 'pass' && ['Copia il link', Copy, () => copy(link, 'Link copiato')], ['Copia la citazione', Copy, () => copy(quote, 'Citazione copiata')]] : [mode === 'page' && ['Stampa', Printer, print], mode === 'card' && 'ClipboardItem' in window && ['Copia', Copy, () => copy({ png: () => asPng(now.sheets[0]) }, 'Immagine copiata')], first === 'save' && sharing && ['Condividi', Share, () => pass({ files: [now.file] })]];
  const tabs = [['card', 'Immagine'], ['page', 'Foglio'], link && ['link', 'Link']].filter(Boolean); const name = review ? 'Rassegna' : 'Falla girare';
  return <div className="overlay" role="presentation" onClick={onClose}><div className="modal sheet passOn" role="dialog" aria-modal="true" aria-label={name} onClick={e => e.stopPropagation()} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
    <div className="sheetGrab" aria-hidden="true" /><div className="sheetHead"><h2>{name}</h2><button type="button" className="close" aria-label="Chiudi" autoFocus onClick={onClose}><X /></button></div>
    {!review && <div className="poTabs" role="tablist" aria-label="Come">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>)}</div>}
    <div className={'poShow ' + mode} aria-busy={mode !== 'link' && !now}>{mode === 'link' ? <blockquote className="poQuote"><strong>{piece.title}</strong><small>{lineOf(piece)}</small><p>{quote}</p></blockquote>
      : now ? <span className={'poPaper' + (now.sheets.length > 1 ? ' many' : '')}><img src={now.urls[0]} alt={review ? `La copertina della rassegna «${review.title}»` : mode === 'card' ? 'L’immagine con il logo morethere' : 'Il foglio da stampare'} /></span> : <span className="poWait">{step}</span>}</div>
    {review && now && <p className="poNote">{now.sheets.length} pagine, {review.pieces.length} {review.pieces.length === 1 ? 'scoperta' : 'scoperte'}</p>}
    {words && mode !== 'link' && <label className="poMine"><span>{review ? 'Con le mie note' : 'Con la mia nota'}</span><input type="checkbox" role="switch" className="ncSwitch" checked={mine} onChange={e => setMine(e.target.checked)} /></label>}
    <button type="button" className="pill primary wide" disabled={busy || (mode !== 'link' && !now)} onClick={go}>{first === 'pass' ? <><Share size={18} aria-hidden="true" /> Condividi</> : first === 'copy' ? <><Copy size={18} aria-hidden="true" /> Copia il link</> : <><Download size={18} aria-hidden="true" /> {mode === 'card' ? 'Scarica' : 'Scarica il PDF'}</>}</button>
    <div className="poQuiet">{quiet.filter(Boolean).map(([l, Ic, f]) => <button key={l} type="button" className="textlink" disabled={busy || (mode !== 'link' && !now)} onClick={f}><Ic size={15} aria-hidden="true" /> {l}</button>)}</div>
  </div></div>;
}
