import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Check, Trash2, X, GripVertical } from 'lucide-react';

// Cronoprogramma: how the work is going at a glance (a ring, three numbers, the people),
// then the timeline: one row per activity, its bar filling up as the days go by.
// Drag a bar to move it, pull its end to make it longer; tap it to change it.

const DAY = 864e5;
const iso = d => new Date(d - new Date(d).getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const MONTHS_LONG = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const WD = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];
const short = t => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const days = (a, b) => Math.round((b - a) / DAY);
// One tint of the app's blue for each person, so their work reads as theirs.
const TINTS = ['#2b4c9b', '#4a74d4', '#1e3772', '#6a8bd0', '#3a5fa8', '#8ea6d8'];
const NAME_W = 112;

function Ring({ value }) {
  const r = 27, c = 2 * Math.PI * r;
  return <svg className="gRing" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r={r} className="gRingBg" />
    <circle cx="32" cy="32" r={r} className="gRingFg" style={{ strokeDasharray: c, strokeDashoffset: c * (1 - value) }} />
    <text x="32" y="36.5" textAnchor="middle">{Math.round(value * 100)}<tspan dx="1" fontSize="9">%</tspan></text>
  </svg>;
}

export default function Gantt({ tasks, members, meId, busy, onSave, onDelete, faceOf, nameOf }) {
  const [scale, setScale] = useState('weeks');
  const [edit, setEdit] = useState(null); // the activity being written or changed
  const [who, setWho] = useState(null); // one person's work in focus
  const [drag, setDrag] = useState(null); // { id, mode, da, db } while a bar moves
  const scroller = useRef(null);
  const dragRef = useRef(null);
  const today = parse(iso(Date.now()));
  const dw = scale === 'weeks' ? 22 : 6; // pixels per day

  const tintOf = id => { const k = members.findIndex(m => m.id === id); return k < 0 ? '#8a97b4' : TINTS[k % TINTS.length]; };
  const rows = useMemo(() => tasks.map(t => {
    let a = parse(t.starts_on), b = parse(t.ends_on);
    if (drag && drag.id === t.id) { a += drag.da * DAY; b += drag.db * DAY; }
    const span = days(a, b) + 1;
    const gone = Math.min(1, Math.max(0, (days(a, today) + 1) / span));
    return { ...t, a, b, span, gone, late: !t.done && b < today, now: !t.done && a <= today && b >= today, soon: !t.done && a > today };
  }), [tasks, today, drag]);
  const from = Math.min(today, ...rows.map(r => r.a)) - 5 * DAY;
  const to = Math.max(today + 24 * DAY, ...rows.map(r => r.b + 12 * DAY));
  const total = days(from, to) + 1;
  const x = t => days(from, t) * dw;

  const dayList = useMemo(() => { const out = []; for (let t = from; t <= to; t += DAY) out.push(parse(iso(t))); return out; }, [from, to]);
  const months = useMemo(() => {
    const out = []; let t = from;
    while (t <= to) { const d = new Date(t); const next = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(); out.push({ t, label: MONTHS_LONG[d.getMonth()], year: d.getFullYear(), w: x(Math.min(next, to + DAY)) - x(t) }); t = next; }
    return out;
  }, [from, to, dw]); // eslint-disable-line react-hooks/exhaustive-deps

  // Open on the work that's left (or on today).
  useEffect(() => { const el = scroller.current; if (!el) return; const first = rows.filter(r => !r.done).reduce((m, r) => Math.min(m, r.a), today); const room = el.clientWidth - NAME_W; let left = x(Math.min(today, first)) - 12; if (x(today) - left > room - 60) left = x(today) - room * 0.3; el.scrollTo({ left: Math.max(0, left), behavior: 'auto' }); }, [scale, tasks.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // The numbers on top.
  const done = rows.filter(r => r.done).length;
  const late = rows.filter(r => r.late).length;
  const running = rows.filter(r => r.now).length;
  const end = rows.length ? Math.max(...rows.map(r => r.b)) : null;
  const left = end ? days(today, end) : 0;
  const people = members.map(m => ({ m, n: rows.filter(r => r.owner_id === m.id && !r.done).length, tint: tintOf(m.id) })).filter(p => p.n > 0 || rows.some(r => r.owner_id === p.m.id));

  // ---- drag a bar: the mouse at once, a finger after a short hold (so the chart still scrolls) ----
  const startDrag = (e, r, mode) => {
    if (busy || e.button > 0) return;
    const d = { id: r.id, mode, x0: e.clientX, y0: e.clientY, pid: e.pointerId, el: e.currentTarget, armed: e.pointerType === 'mouse', moved: false, timer: 0, r };
    if (!d.armed) d.timer = setTimeout(() => { d.armed = true; try { d.el.setPointerCapture(d.pid); } catch { /* gone */ } navigator.vibrate?.(8); setDrag({ id: r.id, mode, da: 0, db: 0 }); }, 260);
    else { try { d.el.setPointerCapture(d.pid); } catch { /* gone */ } }
    dragRef.current = d;
  };
  const moveDrag = e => {
    const d = dragRef.current; if (!d || e.pointerId !== d.pid) return;
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.armed) { if (Math.hypot(dx, dy) > 8) { clearTimeout(d.timer); dragRef.current = null; } return; }
    const n = Math.round(dx / dw);
    if (Math.abs(dx) > 4) d.moved = true;
    const db = d.mode === 'end' ? Math.max(n, -(d.r.span - 1)) : n;
    d.cur = { id: d.id, mode: d.mode, da: d.mode === 'end' ? 0 : n, db };
    setDrag(d.cur);
  };
  const endDrag = e => {
    const d = dragRef.current; if (!d || (e && e.pointerId !== d.pid)) return;
    clearTimeout(d.timer); dragRef.current = null;
    const cur = d.cur; setDrag(null);
    if (d.moved && cur && (cur.da || cur.db)) {
      const t = tasks.find(z => z.id === d.id);
      onSave({ id: t.id, title: t.title, startsOn: iso(parse(t.starts_on) + cur.da * DAY), endsOn: iso(parse(t.ends_on) + cur.db * DAY), ownerId: t.owner_id, done: t.done });
    } else if (!d.moved && e?.type === 'pointerup') open(d.r);
  };
  // While a finger drags a bar, the page must not scroll under it.
  useEffect(() => {
    const el = scroller.current; if (!el) return undefined;
    const stop = ev => { if (dragRef.current?.armed) ev.preventDefault(); };
    el.addEventListener('touchmove', stop, { passive: false });
    return () => el.removeEventListener('touchmove', stop);
  });

  const startNew = () => { const last = rows.length ? Math.max(...rows.map(r => r.b)) : today - DAY; const a = Math.max(today, last + DAY); setEdit({ id: null, title: '', startsOn: iso(a), endsOn: iso(a + 6 * DAY), ownerId: meId, done: false }); };
  const open = r => setEdit({ id: r.id, title: r.title, startsOn: r.starts_on, endsOn: r.ends_on, ownerId: r.owner_id, done: r.done });
  const ok = edit && edit.title.trim() && edit.startsOn && edit.endsOn && edit.endsOn >= edit.startsOn;
  const save = async () => { if (!ok) return; const r = await onSave(edit); if (r !== undefined) setEdit(null); };
  const dragRow = drag && rows.find(r => r.id === drag.id);

  return <section className="gantt" aria-label="Cronoprogramma">
    {rows.length ? <div className="gHero">
      <div className="gHeroTop">
        <Ring value={rows.length ? done / rows.length : 0} />
        <div className="gSum">
          <strong>{done} di {rows.length} fatte</strong>
          <small>{late ? `${late} in ritardo` : 'tutto nei tempi'}{end ? ` · fine ${short(end)}` : ''}</small>
        </div>
        <button type="button" className="gAdd" onClick={startNew} aria-label="Attività"><Plus size={18} aria-hidden="true" /><span>Attività</span></button>
      </div>
      <div className="gStats">
        <span className="gStat"><b>{running}</b><small>in corso</small></span>
        <span className={'gStat' + (late ? ' bad' : '')}><b>{late}</b><small>in ritardo</small></span>
        <span className="gStat"><b>{left > 0 ? left : 0}</b><small>{left > 0 ? (left === 1 ? 'giorno alla fine' : 'giorni alla fine') : 'consegnato'}</small></span>
      </div>
      {people.length > 0 && <div className="gPeople" role="group" aria-label="Chi se ne occupa">
        {people.map(p => <button key={p.m.id} type="button" aria-pressed={who === p.m.id} className={'gPerson' + (who === p.m.id ? ' on' : '')} style={{ '--t': p.tint }} onClick={() => setWho(w => (w === p.m.id ? null : p.m.id))}>
          <span className="gPAv" aria-hidden="true">{faceOf(p.m)}</span>{p.m.id === meId ? 'Tu' : nameOf(p.m)}<em>{p.n}</em>
        </button>)}
      </div>}
    </div> : <div className="gEmpty">
      <div className="gEmptyArt" aria-hidden="true">{[[8, 46, 0], [30, 40, 1], [52, 30, 2]].map(([l, w, k]) => <i key={k} style={{ left: `${l}%`, width: `${w}%`, '--k': k }} />)}<b /></div>
      <strong>Metti in fila il lavoro</strong>
      <small>Ogni attività con le sue date e chi se ne occupa: il cronoprogramma si disegna da solo.</small>
      <button type="button" className="pill dark gAddFirst" onClick={startNew} aria-label="Attività"><Plus size={16} aria-hidden="true" /> Aggiungi la prima attività</button>
    </div>}

    {rows.length > 0 && <>
      <div className="gBar2">
        <div className="gScale" role="group" aria-label="Scala">
          {[['weeks', 'Giorni'], ['months', 'Mesi']].map(([k, l]) => <button key={k} type="button" aria-pressed={scale === k} className={scale === k ? 'on' : ''} onClick={() => setScale(k)}>{l}</button>)}
        </div>
        <button type="button" className="gToToday" onClick={() => scroller.current?.scrollTo({ left: Math.max(0, x(today) - 60), behavior: 'smooth' })}>Oggi</button>
      </div>
      <div className={'gChart' + (drag ? ' dragging' : '') + (who ? ' focus' : '')} ref={scroller}>
        <div className="gGrid" style={{ width: NAME_W + total * dw }}>
          <div className="gTop">
            <div className="gCorner"><small>{rows.length} attività</small></div>
            <div className="gScaleRow" style={{ width: total * dw }}>
              <div className="gMonths">{months.map(m => <span key={m.t} style={{ width: m.w }}>{m.w > 40 && <b>{m.label}{m.year !== new Date(today).getFullYear() ? ` ${m.year}` : ''}</b>}</span>)}</div>
              {scale === 'weeks' && <div className="gDays">{dayList.map(t => { const d = new Date(t); const we = d.getDay() === 0 || d.getDay() === 6; return <span key={t} className={(we ? 'we' : '') + (t === today ? ' today' : '')} style={{ width: dw }}><i>{WD[d.getDay()]}</i>{d.getDate()}</span>; })}</div>}
            </div>
          </div>
          <div className="gBody">
            {scale === 'weeks' && dayList.map(t => { const g = new Date(t).getDay(); return g === 0 || g === 6 ? <i key={t} className="gWe" style={{ left: NAME_W + x(t), width: dw }} aria-hidden="true" /> : null; })}
            <div className="gToday" style={{ left: NAME_W + x(today) + dw / 2 }} aria-hidden="true"><span /></div>
            {rows.map((r, k) => { const w = r.span * dw; const owner = members.find(m => m.id === r.owner_id); const tint = tintOf(r.owner_id);
              const dim = who && r.owner_id !== who;
              return <div key={r.id} className={'gRow' + (r.done ? ' done' : '') + (r.late ? ' late' : '') + (r.now ? ' now' : '') + (dim ? ' dim' : '') + (drag?.id === r.id ? ' held' : '')} style={{ '--k': k, '--t': tint }}>
                <button type="button" className="gName" onClick={() => open(r)} aria-label={`${r.title}: dal ${short(r.a)} al ${short(r.b)}${owner ? `, ${nameOf(owner)}` : ''}${r.done ? ', fatta' : r.late ? ', in ritardo' : ''}`}>
                  <span className={'gDot' + (r.done ? ' ok' : '')} aria-hidden="true">{r.done && <Check size={10} strokeWidth={3} />}</span><span className="gNameT">{r.title}</span>
                </button>
                <span className="gTrack" style={{ width: total * dw }}>
                  <span className="gBar" style={{ left: x(r.a), width: Math.max(w, dw) }} onPointerDown={e => startDrag(e, r, 'move')} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={() => endDrag(null)} aria-hidden="true">
                    {!r.done && r.gone > 0 && <i className="gGone" style={{ width: `${r.gone * 100}%` }} />}
                    {owner && <span className="gWho">{faceOf(owner)}</span>}
                    {w > 96 && <span className="gDates">{r.span} {r.span === 1 ? 'giorno' : 'giorni'}</span>}
                    {!r.done && w > 40 && <span className="gGrip" onPointerDown={e => { e.stopPropagation(); startDrag(e, r, 'end'); }} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={() => endDrag(null)}><GripVertical size={12} /></span>}
                  </span>
                  {w <= 96 && <span className="gAfter" style={{ left: x(r.a) + Math.max(w, dw) + 8 }} aria-hidden="true">{short(r.a)}{r.span > 1 ? ` – ${short(r.b)}` : ''}</span>}
                </span>
              </div>; })}
            {dragRow && <div className="gTip" style={{ left: NAME_W + x(dragRow.a) }} aria-live="polite">{short(dragRow.a)} – {short(dragRow.b)} · {dragRow.span} {dragRow.span === 1 ? 'giorno' : 'giorni'}</div>}
          </div>
        </div>
      </div>
      <p className="gHint">Trascina una barra per spostarla, tira il bordo per allungarla. Dal telefono tieni premuto, poi trascina.</p>
    </>}

    {edit && <div className="overlay" role="presentation" onClick={() => setEdit(null)}><div className="modal sheet gSheet" role="dialog" aria-modal="true" aria-label={edit.id ? 'Modifica attività' : 'Nuova attività'} onClick={e => e.stopPropagation()}>
      <div className="sheetHead"><h2>{edit.id ? 'Attività' : 'Nuova attività'}</h2><button type="button" className="iconBtn" aria-label="Chiudi" onClick={() => setEdit(null)}><X size={20} /></button></div>
      <input className="gTitle" autoFocus={!edit.id} aria-label="Cosa c'è da fare" placeholder="Cosa c'è da fare" maxLength={120} value={edit.title} onChange={e => setEdit(v => ({ ...v, title: e.target.value }))} />
      <div className="gDatesPick">
        <label><span>Dal</span><input type="date" value={edit.startsOn} onChange={e => setEdit(v => ({ ...v, startsOn: e.target.value, endsOn: v.endsOn < e.target.value ? e.target.value : v.endsOn }))} /></label>
        <label><span>Al</span><input type="date" min={edit.startsOn} value={edit.endsOn} onChange={e => setEdit(v => ({ ...v, endsOn: e.target.value }))} /></label>
      </div>
      {edit.startsOn && edit.endsOn >= edit.startsOn && <p className="gSpan">{days(parse(edit.startsOn), parse(edit.endsOn)) + 1} giorni</p>}
      <p className="gLabel">Chi se ne occupa</p>
      <div className="chips wrap gWhoPick">{[{ id: null }, ...members].map(m => <button key={m.id || 'none'} type="button" aria-pressed={edit.ownerId === m.id} className={'chip' + (edit.ownerId === m.id ? ' active' : '')} onClick={() => setEdit(v => ({ ...v, ownerId: m.id }))}>{m.id && <span className="gChipAv" aria-hidden="true" style={{ '--t': tintOf(m.id) }}>{faceOf(m)}</span>}{m.id ? (m.id === meId ? 'Io' : nameOf(m)) : 'Nessuno'}</button>)}</div>
      {edit.id && <button type="button" className={'gDone' + (edit.done ? ' on' : '')} aria-pressed={edit.done} onClick={() => setEdit(v => ({ ...v, done: !v.done }))}><span aria-hidden="true">{edit.done && <Check size={14} />}</span>Fatta</button>}
      <div className="gActs">
        {edit.id && <button type="button" className="gDel" aria-label="Elimina l'attività" disabled={busy} onClick={async () => { const r = await onDelete(edit.id); if (r !== undefined) setEdit(null); }}><Trash2 size={17} /></button>}
        <button type="button" className="pill dark gSave" disabled={!ok || busy} onClick={save}>{edit.id ? 'Salva' : 'Aggiungi'}</button>
      </div>
    </div></div>}
  </section>;
}
