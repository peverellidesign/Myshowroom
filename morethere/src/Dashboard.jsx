// «Dashboard» in the profile: interactive charts of what you did in morethere (src/lib/stats.js).
// One hue (the app's blue), thin marks, a tooltip on every mark (hover, focus or tap), numbers in a table too.
import React, { useState } from 'react';
import { savesByWeek, rhythm, topCollections, kinds, closest, destinations, spending, headline, paceLabel } from './lib/stats.js';

const fmtDay = t => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const euro = v => v.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: v % 1 ? 2 : 0 });

function Columns({ rows, label, value = r => r.count, unit = 'scoperte', highlightLast = false }) {
  const [on, setOn] = useState(null);
  const max = Math.max(1, ...rows.map(value));
  const sel = on ?? (highlightLast ? rows.length - 1 : null);
  return <div className="dbCols" onMouseLeave={() => setOn(null)}>
    <div className="dbColsPlot" role="list">
      {rows.map((r, k) => { const v = value(r); return <button key={k} type="button" role="listitem" className={'dbCol' + (k === sel ? ' on' : '') + (!v ? ' zero' : '')}
        aria-label={`${label(r)}: ${v} ${unit}`} onMouseEnter={() => setOn(k)} onFocus={() => setOn(k)} onClick={() => setOn(k)}>
        <i style={{ height: `${Math.max(v ? 6 : 2, (v / max) * 100)}%` }} />
        {k === sel && <span className="dbTip"><b>{v}</b> {unit}<small>{label(r)}</small></span>}
      </button>; })}
    </div>
    <div className="dbColsAxis" aria-hidden="true">{rows.map((r, k) => <span key={k}>{r.axis ?? ''}</span>)}</div>
  </div>;
}

function HBars({ rows, unit = '', format = v => v, sub }) {
  const [on, setOn] = useState(null);
  const max = Math.max(1, ...rows.map(r => r.count));
  return <ul className="dbBars">{rows.map((r, k) => <li key={r.label} className={k === on ? 'on' : ''}>
    <button type="button" aria-label={`${r.label}: ${format(r.count)}${unit ? ` ${unit}` : ''}${sub ? `, ${sub(r)}` : ''}`} onMouseEnter={() => setOn(k)} onMouseLeave={() => setOn(null)} onFocus={() => setOn(k)} onBlur={() => setOn(null)} onClick={() => setOn(o => (o === k ? null : k))}>
      <span className="dbBarLabel">{r.label}{r.now && <em>{r.now}</em>}</span>
      <span className="dbBarTrack"><i style={{ width: `${Math.max(r.count ? 4 : 0, (r.count / max) * 100)}%` }} />{r.mine > 0 && <i className="mine" style={{ width: `${(r.mine / max) * 100}%` }} />}</span>
      <span className="dbBarVal">{format(r.count)}</span>
    </button>
    {k === on && sub && <small className="dbBarSub">{sub(r)}</small>}
  </li>)}</ul>;
}

const Table = ({ caption, rows, head = ['', 'Numero'], cell = r => r.count }) => <table className="srOnly"><caption>{caption}</caption><thead><tr>{head.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((r, k) => <tr key={k}><th scope="row">{r.label}</th><td>{cell(r)}</td></tr>)}</tbody></table>;

export default function Dashboard({ me, items, collections, friends, spaces, messages, thoughts, going, expenses }) {
  const h = headline({ items, collections, friends, spaces });
  const weeks = savesByWeek(items).map((w, k, all) => ({ ...w, label: `Settimana del ${fmtDay(w.start)}`, axis: k % 3 === 0 || k === all.length - 1 ? fmtDay(w.start) : '' }));
  const days = rhythm(items).map(d => ({ ...d, axis: d.label[0] }));
  const cols = topCollections(items);
  const people = closest({ me, friends, messages, thoughts });
  const places = destinations(items, { going });
  const money = spending(expenses, { me, spaces });
  const busiest = days.reduce((a, b) => (b.count > a.count ? b : a), days[0]);
  const tiles = [['Scoperte', h.saved, h.month ? `+${h.month} in 30 giorni` : 'nessuna in 30 giorni'], ['Raccolte', h.collections, ''], ['Amici', h.friends, ''], ['Spazi', h.spaces, ''], ['Provate', h.tried, h.saved ? `${Math.round((h.tried / h.saved) * 100)}% delle scoperte` : '']];
  return <div className="dash">
    <div className="dbTiles">{tiles.map(([l, v, s]) => <div key={l} className="dbTile"><b>{v.toLocaleString('it-IT')}</b><span>{l}</span>{s && <small>{s}</small>}</div>)}</div>

    <section className="dbCard" aria-label="Le tue scoperte nel tempo"><div className="dbHead"><h3>Nel tempo</h3><small>{paceLabel(weeks)}</small></div>
      <Columns rows={weeks} label={r => r.label} highlightLast />
      <Table caption="Scoperte per settimana" rows={weeks} head={['Settimana', 'Scoperte']} /></section>

    {cols.length > 0 && <section className="dbCard" aria-label="Le raccolte che riempi di più"><div className="dbHead"><h3>Cosa salvi di più</h3><small>le raccolte più piene</small></div>
      <HBars rows={cols} unit="scoperte" />
      <div className="dbSub">Che cosa salvi</div>
      <HBars rows={kinds(items).filter(r => r.count)} unit="scoperte" /></section>}

    {people.length > 0 && <section className="dbCard" aria-label="Con chi ti scambi di più"><div className="dbHead"><h3>Con chi ti intendi</h3><small>messaggi e scoperte scambiate</small></div>
      <HBars rows={people} sub={r => [r.messages && `${r.messages} messaggi`, r.shared && `${r.shared} scoperte scambiate`].filter(Boolean).join(' · ')} /></section>}

    {places.length > 0 && <section className="dbCard" aria-label="Le tue mete"><div className="dbHead"><h3>Le tue mete</h3><small>le città delle tue scoperte</small></div>
      <HBars rows={places} sub={r => (r.count ? `${r.count} scoperte` : 'ancora nessuna scoperta qui')} /></section>}

    {money.length > 0 && <section className="dbCard" aria-label="Spese nei tuoi spazi"><div className="dbHead"><h3>Spese nei tuoi spazi</h3><small><i className="dbKeyMine" aria-hidden="true" /> la parte pagata da te</small></div>
      <HBars rows={money} format={euro} sub={r => `Totale ${euro(r.count)} · pagato da te ${euro(r.mine)}`} />
      <Table caption="Spese per spazio" rows={money} head={['Spazio', 'Totale (pagato da te)']} cell={r => `${euro(r.count)} (${euro(r.mine)})`} /></section>}

    <section className="dbCard" aria-label="Il tuo ritmo"><div className="dbHead"><h3>Il tuo ritmo</h3><small>{busiest.count ? `salvi di più il ${{ Lun: 'lunedì', Mar: 'martedì', Mer: 'mercoledì', Gio: 'giovedì', Ven: 'venerdì', Sab: 'sabato', Dom: 'domenica' }[busiest.label]}` : 'giorni della settimana'}</small></div>
      <Columns rows={days} label={r => ({ Lun: 'Lunedì', Mar: 'Martedì', Mer: 'Mercoledì', Gio: 'Giovedì', Ven: 'Venerdì', Sab: 'Sabato', Dom: 'Domenica' })[r.label]} />
      <Table caption="Scoperte per giorno della settimana" rows={days} head={['Giorno', 'Scoperte']} /></section>
  </div>;
}
