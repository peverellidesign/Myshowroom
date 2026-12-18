import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Check, Trash2, X } from 'lucide-react';

// Cronoprogramma: one row per activity, a bar from its first to its last day, a line on today.
// Tap a row to change it; the summary on top says how the work is going.

const DAY = 864e5;
const iso = d => new Date(d - new Date(d).getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const MONTHS_LONG = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const short = t => { const d = new Date(t); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const days = (a, b) => Math.round((b - a) / DAY);

export default function Gantt({ tasks, members, meId, busy, onSave, onDelete, faceOf, nameOf }) {
  const [scale, setScale] = useState('weeks');
  const [edit, setEdit] = useState(null); // the activity being written or changed
  const scroller = useRef(null);
  const today = parse(iso(Date.now()));
  const dw = scale === 'weeks' ? 19 : 6; // pixels per day

  const rows = useMemo(() => tasks.map(t => {
    const a = parse(t.starts_on), b = parse(t.ends_on);
    return { ...t, a, b, late: !t.done && b < today, now: !t.done && a <= today && b >= today };
  }), [tasks, today]);
  const from = Math.min(today, ...rows.map(r => r.a)) - 4 * DAY;
  const to = Math.max(today + 21 * DAY, ...rows.map(r => r.b + 10 * DAY));
  const total = days(from, to);
  const x = t => days(from, t) * dw;

  // Ticks: every Monday close up, every first of the month from afar.
  const ticks = useMemo(() => {
    const out = [];
    for (let t = from; t <= to; t += DAY) { const d = new Date(t); if (scale === 'weeks' ? d.getDay() === 1 : d.getDate() === 1) out.push(t); }
    return out;
  }, [from, to, scale]);
  const months = useMemo(() => {
    const out = []; let t = from;
    while (t < to) { const d = new Date(t); const next = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(); out.push({ t, label: `${MONTHS_LONG[d.getMonth()]}${d.getFullYear() !== new Date(today).getFullYear() ? ` ${d.getFullYear()}` : ''}`, w: x(Math.min(next, to)) - x(t) }); t = next; }
    return out;
  }, [from, to, dw]); // eslint-disable-line react-hooks/exhaustive-deps

  // Open on today.
  useEffect(() => { const el = scroller.current; if (!el) return; const first = rows.filter(r => !r.done).reduce((m, r) => Math.min(m, r.a), today); el.scrollLeft = Math.max(0, x(Math.min(today, first)) - 24); }, [scale, tasks.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = rows.filter(r => r.done).length;
  const late = rows.filter(r => r.late).length;
  const end = rows.length ? Math.max(...rows.map(r => r.b)) : null;
  const mine = rows.filter(r => r.owner_id === meId && !r.done).length;

  const startNew = () => { const last = rows.length ? Math.max(...rows.map(r => r.b)) : today - DAY; const a = Math.max(today, last + DAY); setEdit({ id: null, title: '', startsOn: iso(a), endsOn: iso(a + 6 * DAY), ownerId: meId, done: false }); };
  const open = r => setEdit({ id: r.id, title: r.title, startsOn: r.starts_on, endsOn: r.ends_on, ownerId: r.owner_id, done: r.done });
  const ok = edit && edit.title.trim() && edit.startsOn && edit.endsOn && edit.endsOn >= edit.startsOn;
  const save = async () => { if (!ok) return; const r = await onSave(edit); if (r !== undefined) setEdit(null); };

  return <section className="gantt" aria-label="Cronoprogramma">
    <header className="gHead">
      <div className="gSum">
        <strong>{rows.length ? `${done} di ${rows.length} fatte` : 'Metti in fila il lavoro'}</strong>
        <small>{rows.length ? [late ? `${late} in ritardo` : 'tutto nei tempi', end ? `fine ${short(end)}` : '', mine ? `${mine} ${mine === 1 ? 'tocca' : 'toccano'} a te` : ''].filter(Boolean).join(' · ') : 'Ogni attività con le sue date e chi se ne occupa.'}</small>
        {rows.length > 0 && <span className="gProg" aria-hidden="true"><i style={{ width: `${(done / rows.length) * 100}%` }} /></span>}
      </div>
      <button type="button" className="pill dark small gAdd" onClick={startNew}><Plus size={16} aria-hidden="true" /> Attività</button>
    </header>

    {rows.length > 0 && <>
      <div className="gScale" role="group" aria-label="Scala">
        {[['weeks', 'Settimane'], ['months', 'Mesi']].map(([k, l]) => <button key={k} type="button" aria-pressed={scale === k} className={scale === k ? 'on' : ''} onClick={() => setScale(k)}>{l}</button>)}
      </div>
      <div className="gChart" ref={scroller}>
        <div className="gGrid" style={{ width: 132 + total * dw }}>
          <div className="gTop">
            <div className="gCorner" />
            <div className="gScaleRow" style={{ width: total * dw }}>
              <div className="gMonths">{months.map(m => <span key={m.t} style={{ width: m.w }}>{m.w > 46 && <b>{m.label}</b>}</span>)}</div>
              <div className="gTicks">{ticks.map(t => <span key={t} style={{ left: x(t) }}>{scale === 'weeks' ? short(t) : ''}</span>)}</div>
            </div>
          </div>
          <div className="gBody">
            <div className="gToday" style={{ left: 132 + x(today) + dw / 2 }} aria-hidden="true"><b>Oggi</b></div>
            {ticks.map(t => <i key={t} className="gLine" style={{ left: 132 + x(t) }} aria-hidden="true" />)}
            {rows.map(r => { const w = (days(r.a, r.b) + 1) * dw; const who = members.find(m => m.id === r.owner_id);
              return <button key={r.id} type="button" className={'gRow' + (r.done ? ' done' : '') + (r.late ? ' late' : '') + (r.now ? ' now' : '')} onClick={() => open(r)}
                aria-label={`${r.title}: dal ${short(r.a)} al ${short(r.b)}${who ? `, ${nameOf(who)}` : ''}${r.done ? ', fatta' : r.late ? ', in ritardo' : ''}`}>
                <span className="gName">{r.done && <Check size={13} aria-hidden="true" />}{r.title}</span>
                <span className="gTrack" style={{ width: total * dw }}>
                  <span className="gBar" style={{ left: x(r.a), width: Math.max(w, dw) }}>
                    {who && <span className="gWho" aria-hidden="true">{faceOf(who)}</span>}
                    {w > 90 && <span className="gDates">{short(r.a)} – {short(r.b)}</span>}
                  </span>
                </span>
              </button>; })}
          </div>
        </div>
      </div>
    </>}

    {edit && <div className="overlay" role="presentation" onClick={() => setEdit(null)}><div className="modal sheet gSheet" role="dialog" aria-modal="true" aria-label={edit.id ? 'Modifica attività' : 'Nuova attività'} onClick={e => e.stopPropagation()}>
      <div className="sheetHead"><h2>{edit.id ? 'Attività' : 'Nuova attività'}</h2><button type="button" className="iconBtn" aria-label="Chiudi" onClick={() => setEdit(null)}><X size={20} /></button></div>
      <input className="gTitle" autoFocus={!edit.id} aria-label="Cosa c'è da fare" placeholder="Cosa c'è da fare" maxLength={120} value={edit.title} onChange={e => setEdit(v => ({ ...v, title: e.target.value }))} />
      <div className="gDatesPick">
        <label><span>Dal</span><input type="date" value={edit.startsOn} onChange={e => setEdit(v => ({ ...v, startsOn: e.target.value, endsOn: v.endsOn < e.target.value ? e.target.value : v.endsOn }))} /></label>
        <label><span>Al</span><input type="date" min={edit.startsOn} value={edit.endsOn} onChange={e => setEdit(v => ({ ...v, endsOn: e.target.value }))} /></label>
      </div>
      <p className="gLabel">Chi se ne occupa</p>
      <div className="chips wrap gWhoPick">{[{ id: null }, ...members].map(m => <button key={m.id || 'none'} type="button" aria-pressed={edit.ownerId === m.id} className={'chip' + (edit.ownerId === m.id ? ' active' : '')} onClick={() => setEdit(v => ({ ...v, ownerId: m.id }))}>{m.id ? (m.id === meId ? 'Io' : nameOf(m)) : 'Nessuno'}</button>)}</div>
      {edit.id && <button type="button" className={'gDone' + (edit.done ? ' on' : '')} aria-pressed={edit.done} onClick={() => setEdit(v => ({ ...v, done: !v.done }))}><span aria-hidden="true">{edit.done && <Check size={14} />}</span>Fatta</button>}
      <div className="gActs">
        {edit.id && <button type="button" className="gDel" aria-label="Elimina l'attività" disabled={busy} onClick={async () => { const r = await onDelete(edit.id); if (r !== undefined) setEdit(null); }}><Trash2 size={17} /></button>}
        <button type="button" className="pill dark gSave" disabled={!ok || busy} onClick={save}>{edit.id ? 'Salva' : 'Aggiungi'}</button>
      </div>
    </div></div>}
  </section>;
}
