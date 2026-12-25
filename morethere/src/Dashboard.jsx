// «Dashboard» in the profile: interactive charts of what you did in morethere (src/lib/stats.js).
// One hue (the app's blue), thin marks, a tooltip on every mark (hover, focus or tap), numbers in a table too.
import React, { useEffect, useRef, useState } from 'react';
import { savesByWeek, countByWeek, growth, rhythm, topCollections, topSources, closest, destinations, spending, headline, paceLabel } from './lib/stats.js';

const fmtDay = t => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const euro = v => v.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: v % 1 ? 2 : 0 });

// Smooth curve through the points without overshooting (monotone cubic, Fritsch–Carlson).
function smooth(pts) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  const n = pts.length, d = [], m = [];
  for (let k = 0; k < n - 1; k++) d.push((pts[k + 1][1] - pts[k][1]) / (pts[k + 1][0] - pts[k][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) m[k] = d[k - 1] * d[k] <= 0 ? 0 : (d[k - 1] + d[k]) / 2;
  for (let k = 0; k < n - 1; k++) { if (!d[k]) { m[k] = m[k + 1] = 0; continue; } const a = m[k] / d[k], b = m[k + 1] / d[k], h = a * a + b * b; if (h > 9) { const t = 3 / Math.sqrt(h); m[k] = t * a * d[k]; m[k + 1] = t * b * d[k]; } }
  let path = `M${pts[0][0]},${pts[0][1]}`;
  for (let k = 0; k < n - 1; k++) { const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], h = (x1 - x0) / 3; path += `C${x0 + h},${y0 + m[k] * h} ${x1 - h},${y1 - m[k + 1] * h} ${x1},${y1}`; }
  return path;
}
const niceMax = v => { if (v <= 4) return Math.max(1, Math.ceil(v)); const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };

/** Interactive XY curve: drawn on opening, a crosshair that follows the finger or the mouse, the value of that week in a bubble. */
function Curve({ rows, unit, label, tip = (r, u) => `${r.count} ${u}`, height = 170 }) {
  const box = useRef(null);
  const [w, setW] = useState(320);
  const [on, setOn] = useState(null);
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width)))); ro.observe(el); return () => ro.disconnect(); }, []);
  const L = 30, R = 10, T = 14, B = 26, H = height;
  const max = niceMax(Math.max(...rows.map(r => r.count), 1));
  const x = k => L + (rows.length < 2 ? 0 : (k / (rows.length - 1)) * (w - L - R));
  const y = v => T + (1 - v / max) * (H - T - B);
  const pts = rows.map((r, k) => [x(k), y(r.count)]);
  const line = smooth(pts);
  const area = line && `${line}L${x(rows.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
  const sel = on ?? rows.length - 1;
  const pick = e => { const r = e.currentTarget.getBoundingClientRect(); const k = Math.round(((e.clientX - r.left) - L) / ((w - L - R) / Math.max(1, rows.length - 1))); setOn(Math.max(0, Math.min(rows.length - 1, k))); };
  const key = e => { if (e.key === 'ArrowLeft') { e.preventDefault(); setOn(Math.max(0, sel - 1)); } if (e.key === 'ArrowRight') { e.preventDefault(); setOn(Math.min(rows.length - 1, sel + 1)); } };
  const ticks = [0, max / 2, max];
  const xl = rows.length > 1 ? [0, Math.round((rows.length - 1) / 3), Math.round((2 * (rows.length - 1)) / 3), rows.length - 1] : [0];
  const sx = pts[sel]?.[0] ?? L, sy = pts[sel]?.[1] ?? y(0);
  const gid = useRef('g' + Math.random().toString(36).slice(2, 8)).current;
  return <div className="dbCurve" ref={box}>
    <div className="dbCurveTip" style={{ left: Math.min(Math.max(sx, 58), w - 58) }} aria-live="polite"><b>{tip(rows[sel], unit)}</b><small>{label(rows[sel])}</small></div>
    <svg width={w} height={H} role="slider" tabIndex={0} aria-label={`${unit} per settimana: usa le frecce per scorrere`} aria-valuemin={0} aria-valuemax={rows.length - 1} aria-valuenow={sel} aria-valuetext={`${label(rows[sel])}: ${tip(rows[sel], unit)}`}
      onPointerDown={pick} onPointerMove={pick} onKeyDown={key}>
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b4c9b" stopOpacity=".22" /><stop offset="1" stopColor="#2b4c9b" stopOpacity="0" /></linearGradient></defs>
      {ticks.map(t => <g key={t}><line x1={L} x2={w - R} y1={y(t)} y2={y(t)} className={t ? 'dbGrid' : 'dbBase'} /><text x={L - 8} y={y(t) + 4} className="dbYl">{Number.isInteger(t) ? t : t.toFixed(1)}</text></g>)}
      {xl.map(k => <text key={k} x={x(k)} y={H - 6} className="dbXl" textAnchor={k === 0 ? 'start' : k === rows.length - 1 ? 'end' : 'middle'}>{rows[k].axis}</text>)}
      <path d={area} fill={`url(#${gid})`} className="dbArea" />
      <path d={line} className="dbLine" pathLength="1" />
      <line x1={sx} x2={sx} y1={T - 6} y2={y(0)} className="dbCross" />
      <circle cx={sx} cy={sy} r="9" className="dbHalo" /><circle cx={sx} cy={sy} r="5" className="dbDot" />
    </svg>
  </div>;
}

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

const RANGES = [['3 mesi', 13], ['6 mesi', 26], ['1 anno', 52]];
export default function Dashboard({ me, items, collections, friends, spaces, messages, thoughts, going, expenses }) {
  const [n, setN] = useState(13);
  const h = headline({ items, collections, friends, spaces });
  const dress = w => ({ ...w, label: `Settimana del ${fmtDay(w.start)}`, axis: fmtDay(w.start) });
  const weeks = savesByWeek(items, { n }).map(dress);
  const grown = growth(items, { n }).map(dress);
  const talk = countByWeek((messages || []).map(m => m.created_at), { n }).map(dress);
  const days = rhythm(items).map(d => ({ ...d, axis: d.label[0] }));
  const cols = topCollections(items);
  const sources = topSources(items);
  const people = closest({ me, friends, messages, thoughts });
  const places = destinations(items, { going });
  const money = spending(expenses, { me, spaces });
  const busiest = days.reduce((a, b) => (b.count > a.count ? b : a), days[0]);
  const tiles = [['Scoperte', h.saved, h.month ? `+${h.month} in 30 giorni` : 'nessuna in 30 giorni'], ['Raccolte', h.collections, ''], ['Amici', h.friends, ''], ['Spazi', h.spaces, ''], ['Provate', h.tried, h.saved ? `${Math.round((h.tried / h.saved) * 100)}% delle scoperte` : '']];
  return <div className="dash">
    <div className="dbTiles">{tiles.map(([l, v, s]) => <div key={l} className="dbTile"><b>{v.toLocaleString('it-IT')}</b><span>{l}</span>{s && <small>{s}</small>}</div>)}</div>

    <div className="dbRange" role="radiogroup" aria-label="Periodo dei grafici">{RANGES.map(([l, v]) => <button key={v} type="button" role="radio" aria-checked={n === v} className={n === v ? 'on' : ''} onClick={() => setN(v)}>{l}</button>)}</div>

    <section className="dbCard" aria-label="Le tue scoperte nel tempo"><div className="dbHead"><h3>Nel tempo</h3><small>{paceLabel(weeks)}</small></div>
      <Curve key={'w' + n} rows={weeks} unit="scoperte" label={r => r.label} tip={r => `${r.count} ${r.count === 1 ? 'scoperta' : 'scoperte'}`} />
      <Table caption="Scoperte per settimana" rows={weeks} head={['Settimana', 'Scoperte']} /></section>

    <section className="dbCard" aria-label="La tua memoria cresce"><div className="dbHead"><h3>La tua memoria cresce</h3><small>{grown.length && grown[0].count < grown.at(-1).count ? `+${grown.at(-1).count - grown[0].count} in ${RANGES.find(r => r[1] === n)[0]}` : 'scoperte in tutto'}</small></div>
      <Curve key={'g' + n} rows={grown} unit="scoperte in tutto" label={r => (r.start + 7 * 864e5 > Date.now() ? 'Fino a oggi' : `Fino al ${fmtDay(r.start + 6 * 864e5)}`)} tip={r => `${r.count} in tutto`} />
      <Table caption="Scoperte in tutto, settimana per settimana" rows={grown} head={['Settimana', 'In tutto']} /></section>

    {talk.some(r => r.count) && <section className="dbCard" aria-label="Le tue chat nel tempo"><div className="dbHead"><h3>Le tue chat</h3><small>messaggi a settimana</small></div>
      <Curve key={'t' + n} rows={talk} unit="messaggi" label={r => r.label} tip={r => `${r.count} ${r.count === 1 ? 'messaggio' : 'messaggi'}`} />
      <Table caption="Messaggi per settimana" rows={talk} head={['Settimana', 'Messaggi']} /></section>}

    {cols.length > 0 && <section className="dbCard" aria-label="Le raccolte che riempi di più"><div className="dbHead"><h3>Cosa salvi di più</h3><small>le raccolte più piene</small></div>
      <HBars rows={cols} unit="scoperte" />
</section>}

    {sources.length > 0 && <section className="dbCard" aria-label="Le tue fonti"><div className="dbHead"><h3>Le tue fonti</h3><small>da dove prendi le tue scoperte</small></div>
      <HBars rows={sources} unit="scoperte" sub={r => `${Math.round((r.count / items.length) * 100)}% delle tue scoperte`} /></section>}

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
