// What can be measured on a discovery, drawn instead of told. One language, the dot: one minute, one day, one per cent.
// What to draw is decided in lib/insight.js, on this one discovery: nothing is likened to your other saves.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoOrthographic, geoDistance, geoInterpolate } from 'd3-geo';
import { ChevronRight } from 'lucide-react';
import { insightOf, seats, awayOf } from './lib/insight.js';
import { paletteOf, nearestOf, colourLine } from './lib/colors.js';
import { landDots } from './lib/landDots.js';

const S = 280, H = S / 2, R = 118; // every drawing lives in the same circle
const BLUE = '#223153', MID = '#a1adc6', PALE = '#dfe3eb';
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const disc = (x, y, r) => `M${(x - r).toFixed(1)},${y.toFixed(1)}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
const shortly = (t, n = 58) => (t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t);
const fullDay = t => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

/** In view once: the drawing comes alive when you get to it, not before. */
function useSeen() { const ref = useRef(null); const [seen, setSeen] = useState(false);
  useEffect(() => { const el = ref.current; if (!el || seen) return undefined; if (!('IntersectionObserver' in window)) { setSeen(true); return undefined; } const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.35 }); io.observe(el); return () => io.disconnect(); }, [seen]);
  return [ref, seen]; }

/** The discovery as a round picture on the drawing, or its initial. */
const Bubble = ({ x, y, img, letter }) => <span className="insBub" style={{ left: `${((x + H) / S) * 100}%`, top: `${((y + H) / S) * 100}%` }} aria-hidden="true">{img ? <img src={img} alt="" decoding="async" /> : <b>{letter}</b>}</span>;
const Caption = ({ strong, small, go, label, huge = true }) => { const body = <><span><strong className={huge ? 'huge' : undefined}>{strong}</strong>{small && <small>{small}</small>}</span>{go && <ChevronRight size={17} aria-hidden="true" />}</>; return <figcaption className="insCap" aria-live="polite">{go ? <button type="button" aria-label={label} onClick={go}>{body}</button> : <div>{body}</div>}</figcaption>; };
const Now = React.createContext(true);
const Panel = ({ title, children }) => <figure className={'insP' + (React.useContext(Now) ? ' now' : '')}><h3>{title}</h3>{children}</figure>;

/** The minutes it takes, on a dial of sixty rays: each lit ray is a minute. Beyond the hour, each ring is an hour. */
function Dial({ data }) {
  const [ref, seen] = useSeen(); const { minutes: m } = data; const hours = Math.ceil(m / 60);
  const g = useMemo(() => { const N = 6, r0 = 52, step = (R - r0) / (N - 1); const on = [], off = ['', '', '', '', '', ''];
    for (let k = 0; k < 60; k++) { const a = (k / 60) * 2 * Math.PI - Math.PI / 2; let d = ''; for (let j = 0; j < N; j++) { const lit = m <= 60 ? k < m : j < hours && k + 60 * j < m; const dot = disc((r0 + j * step) * Math.cos(a), (r0 + j * step) * Math.sin(a), 1.5 + j * 0.36); if (lit) d += dot; else off[j] += dot; } if (d) on.push({ k, d }); }
    return { on, off }; }, [m, hours]);
  return <Panel title="Quanto ci vuole"><div ref={ref} className={'insDraw' + (seen ? ' in' : '')}><svg viewBox={`${-H} ${-H} ${S} ${S}`} role="img" aria-label={`${data.strong}. ${data.small}`}>
    {g.off.map((d, k) => d && <path key={k} d={d} fill={PALE} className="insRing" style={{ '--k': k }} />)}{g.on.map(({ k, d }) => <path key={k} d={d} fill={BLUE} className="insRay" style={{ '--k': k }} />)}
  </svg></div><Caption strong={data.strong} small={hours > 1 ? `${data.small}: ogni giro è un’ora` : data.small} /></Panel>;
}

/** The days from the one it came out to today. Touch the blue ones to know what happened. */
function Calendar({ data, onNews }) {
  const [ref, seen] = useSeen(); const [sel, setSel] = useState(-1); const { cols, rows, cells } = data; const marks = cells.filter(c => c.mark); useEffect(() => setSel(-1), [data]);
  const years = cols === 12; const gap = Math.min((2 * R - (years ? 34 : 0)) / (cols - 1), (2 * R - 22) / Math.max(1, rows - 1), 38); const r = Math.min(gap * 0.3, 10); const at = k => [((k % cols) - (cols - 1) / 2) * gap + (years ? 20 : 0), (Math.floor(k / cols) - (rows - 1) / 2) * gap + (years ? 0 : 11)];
  const y0 = new Date(data.from).getFullYear(); const every = Math.ceil(rows / (236 / 15)); const heads = years ? Array.from({ length: rows }, (_, k) => (k % every ? null : { x: -H + 1, y: at(k * cols)[1], t: y0 + k })) : [...'LMMGVSD'].map((t, k) => ({ x: at(k)[0], y: at(0)[1] - Math.max(22, r + 14), t, mid: true }));
  const dots = useMemo(() => { const lines = Array.from({ length: rows }, () => ['', '']); for (const c of cells) { const [x, y] = at(c.k); if (!c.mark || c.mark === 'today') lines[Math.floor(c.k / cols)][c.in ? 1 : 0] += disc(x, y, c.in ? r : r * 0.42); } return lines; }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = marks[sel]; const pick = e => { const b = e.currentTarget.getBoundingClientRect(); const x = ((e.clientX - b.left) / b.width) * S - H, y = ((e.clientY - b.top) / b.height) * S - H; let best = -1, d = 26; marks.forEach((m, k) => { const [a, q] = at(m.k); const v = Math.hypot(a - x, q - y); if (v < d) { d = v; best = k; } }); setSel(best === sel ? -1 : best); };
  const key = e => { const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (step) { e.preventDefault(); setSel(k => (k + step + marks.length + (k < 0 && step < 0 ? 1 : 0)) % marks.length); } else if (e.key === 'Escape' && c) { e.stopPropagation(); setSel(-1); } };
  const said = { out: data.kind === 'memory' ? 'Il giorno del ricordo' : 'Il giorno in cui è uscita', saved: 'Il giorno in cui l’hai salvata', news: 'Una novità', today: 'Oggi' };
  return <Panel title={data.kind === 'memory' ? 'Quanto tempo è passato' : 'Quanto è recente'}><div ref={ref} className={'insDraw' + (seen ? ' in' : '')}><svg viewBox={`${-H} ${-H} ${S} ${S}`} role="slider" tabIndex={0} aria-label={`${data.strong}. ${data.small}. Usa le frecce per i giorni importanti`} aria-valuemin={0} aria-valuemax={marks.length} aria-valuenow={sel + 1} aria-valuetext={c ? `${said[c.mark]}, ${fullDay(c.t)}` : data.strong} onClick={pick} onKeyDown={key}>
    {heads.map((h, k) => h && <text key={k} x={h.x} y={h.y + 4} textAnchor={h.mid ? 'middle' : 'start'} className="insAx">{h.t}</text>)}{dots.map(([a, b], k) => <g key={k} className="insRow" style={{ '--k': k }}>{a && <path d={a} fill="#eceef3" />}{b && <path d={b} fill="#cfd6e4" />}</g>)}
    {marks.map((m, k) => { const [x, y] = at(m.k); return <g key={m.k} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}><g className="insMark" style={{ '--k': k }}>{m.mark === 'today' ? <circle r={r - 1} fill="#fff" stroke={BLUE} strokeWidth="2" /> : <circle r={m.mark === 'out' ? r * 1.35 : r} fill={BLUE} />}{k === sel && <circle r={r * 1.35 + 5} fill="none" stroke={MID} strokeWidth="1.5" />}</g></g>; })}
  </svg></div>{c ? <Caption huge={false} strong={c.update ? shortly(c.update.title) : said[c.mark]} small={`${fullDay(c.t)[0].toUpperCase()}${fullDay(c.t).slice(1)}`} label="Vai agli aggiornamenti" go={c.update && onNews} /> : <Caption strong={data.strong} small={data.small} label="Vai agli aggiornamenti" go={data.news > 0 && onNews ? onNews : undefined} />}</Panel>;
}

/** Near you: a compass with you in the middle, the discovery where it lies. */
function Compass({ data, place, img, letter, onPlace }) {
  const [ref, seen] = useSeen(); const d = Math.max(34, Math.min(R - 18, (data.m / 1000 / data.range) * R)); const x = d * Math.sin(data.turn), y = -d * Math.cos(data.turn);
  const rings = useMemo(() => [1, 2, 3, 4].map(k => { const q = (R * k) / 4, n = Math.round((2 * Math.PI * q) / 8.6); let s = ''; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; s += disc(q * Math.cos(a), q * Math.sin(a), 1.25); } return s; }), []);
  const steps = Math.max(2, Math.floor((d - 30) / 7)); const way = Array.from({ length: steps }, (_, k) => { const t = (14 + k * 7) / d; return [x * t, y * t]; });
  return <Panel title="Quanto è lontana"><div ref={ref} className={'insDraw' + (seen ? ' in' : '')}><svg viewBox={`${-H} ${-H} ${S} ${S}`} role="img" aria-label={`${data.strong}. ${data.small}`}>
    {rings.map((p, k) => <path key={k} d={p} fill={k === 3 ? MID : '#cfd6e4'} className="insRing" style={{ '--k': k * 2 }} />)}<text y={-R - 9} textAnchor="middle" className="insAx">N</text><text x={R * 0.72} y={R * 0.72 + 20} className="insAx">{data.range < 1 ? `${data.range * 1000} m` : `${data.range} km`}</text>
    {way.map(([a, b], k) => <circle key={k} cx={a} cy={b} r="2" fill={BLUE} className="insStep" style={{ '--k': k }} />)}<circle r="13" className="insHalo" /><circle r="6" fill={BLUE} stroke="#fff" strokeWidth="2.5" />
  </svg><Bubble x={x} y={y} img={img} letter={letter} /></div><Caption strong={data.strong} small={data.small} label={`Apri ${place} sulla mappa`} go={onPlace} /></Panel>;
}

/** Far away: the globe turns, and a line of dots goes from you to it. Without knowing where you are, it asks. */
function World({ place, at, from, data, img, letter, onPlace, onLocate }) {
  const [ref, seen] = useSeen(); const canvas = useRef(null); const turned = useRef(''); const [spot, setSpot] = useState(null);
  const lat0 = from?.lat, lng0 = from?.lng;
  useEffect(() => { const el = canvas.current; if (!el || !seen) return undefined; const px = Math.min(3, window.devicePixelRatio || 1) * 1.15; el.width = el.height = S * px; const c = el.getContext('2d'); const dots = landDots(); const to = [at.lng, at.lat]; const me = data ? [lng0, lat0] : null;
    const gone = me ? geoDistance(me, to) : 0; const path = me ? geoInterpolate(me, to) : null; const mid = me && gone < 2.5 ? path(0.5) : to; const Z = me ? R * Math.max(1, Math.min(2.4, 92 / (gone * R))) : R * 1.25; const n = Math.max(6, Math.round((gone * Z) / 7));
    const draw = (lng, k) => { const eye = [lng, mid[1]]; const p = geoOrthographic().scale(Z).translate([H, H]).rotate([-lng, -mid[1]]); c.setTransform(px, 0, 0, px, 0, 0); c.clearRect(0, 0, S, S);
      const sea = c.createRadialGradient(H - 30, H - 36, 20, H, H, R); sea.addColorStop(0, '#f9fafc'); sea.addColorStop(1, '#eef1f6'); c.fillStyle = sea; c.beginPath(); c.arc(H, H, R + 5, 0, 7); c.fill();
      const big = Math.sqrt(Z / R), top = Z > R ? Math.asin(Math.min(1, (R + 4) / Z)) : 1.5; c.fillStyle = '#9aa7c0'; for (const d of dots) { const far = geoDistance(d, eye); if (far > top) continue; const [x, y] = p(d); const deep = Math.cos(far); c.globalAlpha = 0.25 + 0.75 * deep; c.beginPath(); c.arc(x, y, (0.7 + 0.95 * deep) * big, 0, 7); c.fill(); }
      c.globalAlpha = 1; if (!me || k <= 0) return; const dot = (q, r, ring) => { if (geoDistance(q, eye) > 1.5) return; const [x, y] = p(q); // the way rises a little above the ground
        const t = ring ? 0 : q.t; const lift = 1 + Math.sin(Math.PI * t) * Math.min(0.16, gone * 0.12); const X = H + (x - H) * lift, Y = H + (y - H) * lift; if (ring) { c.fillStyle = '#fff'; c.beginPath(); c.arc(X, Y, r + 2, 0, 7); c.fill(); } c.fillStyle = BLUE; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); };
      for (let j = 1; j < n && j / n <= k; j++) dot(Object.assign(path(j / n), { t: j / n }), 1.9); dot(me, 5.5, true); };
    const land = () => { const q = geoOrthographic().scale(Z).translate([0, 0]).rotate([-mid[0], -mid[1]])(to); setSpot({ x: q[0], y: q[1] }); };
    // It turns once for a place: a list that arrives later only redraws it where it is.
    const here = `${to}|${me || ''}`; if (still() || turned.current === here) { draw(mid[0], 1); land(); return undefined; } setSpot(null); let raf; const t0 = performance.now(); const long = me ? 2300 : 1500;
    const turn = t => { const k = Math.min(1, (t - t0) / 1400), w = me ? Math.max(0, Math.min(1, (t - t0 - 1000) / 1200)) : 0; draw(mid[0] - 110 * (1 - k) ** 4, w); if (t - t0 > long - 350 && turned.current !== here) { turned.current = here; land(); } if (t - t0 < long) raf = requestAnimationFrame(turn); }; raf = requestAnimationFrame(turn); return () => cancelAnimationFrame(raf);
  }, [seen, at.lat, at.lng, lat0, lng0, !!data]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Panel title={data ? 'Quanto è lontana' : 'Dov’è'}><div ref={ref} className={'insDraw insGlobe' + (spot ? ' in' : '')}><canvas ref={canvas} aria-hidden="true" />{spot && <Bubble x={spot.x} y={spot.y} img={img} letter={letter} />}</div>
    {data ? <Caption strong={data.strong} small={data.small} label={`Apri ${place} sulla mappa`} go={onPlace} /> : <Caption huge={false} strong={place} small="Quanto dista da te?" label={`Quanto dista ${place} da te? Usa la posizione`} go={onLocate} />}</Panel>;
}

/** The picture remade with dots in its own colours. Choose a colour: its dots stay, and you can copy it. */
function Colours({ src, onCopy }) {
  const [ref, seen] = useSeen(); const canvas = useRef(null); const [data, setData] = useState(null); const [sel, setSel] = useState(-1); const grown = useRef(false);
  useEffect(() => { let off = false; setData(null); setSel(-1); grown.current = false; (async () => {
    const r = await fetch(src).catch(() => fetch(src, { cache: 'reload' })); if (!r.ok) return; const pic = await createImageBitmap(await r.blob()); const n = 96, side = Math.min(pic.width, pic.height); const c = Object.assign(document.createElement('canvas'), { width: n, height: n }); const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.drawImage(pic, (pic.width - side) / 2, (pic.height - side) / 2, side, side, 0, 0, n, n); pic.close?.(); const d = x.getImageData(0, 0, n, n).data; const px = []; for (let k = 0; k < n * n; k += 5) px.push([d[k * 4], d[k * 4 + 1], d[k * 4 + 2]]);
    const palette = paletteOf(px); const s = seats(560, R + 2); const mean = (a, b) => { const t = [0, 0, 0]; let q = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = Math.round(a) + i, v = Math.round(b) + j; if (u < 0 || v < 0 || u >= n || v >= n) continue; const k = (v * n + u) * 4; t[0] += d[k]; t[1] += d[k + 1]; t[2] += d[k + 2]; q++; } return t.map(v => v / q); };
    const dots = s.at.map(([a, b]) => { const rgb = mean((a / (2 * (R + 8)) + 0.5) * n, (b / (2 * (R + 8)) + 0.5) * n); return { x: a + H, y: b + H, rgb, of: nearestOf(rgb, palette) }; }); if (!off && palette.length) setData({ palette, dots });
  })().catch(() => { /* a picture that cannot be read has no drawing */ }); return () => { off = true; }; }, [src]);
  useEffect(() => { const el = canvas.current; if (!el || !data || !seen) return undefined; const px = Math.min(3, window.devicePixelRatio || 1) * 1.15; el.width = el.height = S * px; const c = el.getContext('2d'); const r = 4.1;
    const draw = k => { c.setTransform(px, 0, 0, px, 0, 0); c.clearRect(0, 0, S, S); data.dots.forEach((d, i) => { const g = Math.max(0, Math.min(1, k * 2.2 - (i / data.dots.length) * 1.2)); if (!g) return; c.globalAlpha = sel >= 0 && d.of !== sel ? 0.1 : 1; c.fillStyle = `rgb(${d.rgb.map(Math.round).join(',')})`; c.beginPath(); c.arc(d.x, d.y, r * (1 - (1 - g) ** 3), 0, 7); c.fill(); }); c.globalAlpha = 1; };
    if (still() || grown.current) { draw(1); return undefined; } let raf; const t0 = performance.now(); const go = t => { const k = Math.min(1, (t - t0) / 1300); draw(k); if (k < 1) raf = requestAnimationFrame(go); else grown.current = true; }; raf = requestAnimationFrame(go); return () => cancelAnimationFrame(raf); }, [data, seen, sel]);
  const c = data?.palette[sel];
  return <Panel title="I suoi colori"><div ref={ref} className="insDraw insTint"><canvas ref={canvas} role="img" aria-label={data ? `I colori della foto: ${data.palette.map(p => p.name.toLowerCase()).join(', ')}` : 'I colori della foto'} /></div>
    <div className="insPals" role="radiogroup" aria-label="Colori della foto">{data?.palette.map((p, k) => <button key={p.hex} type="button" role="radio" aria-checked={k === sel} aria-label={p.name} className={k === sel ? 'on' : ''} onClick={() => setSel(k === sel ? -1 : k)}><i style={{ background: p.hex }} /></button>)}</div>
    {c ? <Caption huge={false} strong={c.name} small={`${c.hex}, tocca per copiarlo`} label={`Copia ${c.name}, ${c.hex}`} go={() => onCopy(c.hex)} /> : <Caption huge={false} strong={data ? colourLine(data.palette) : ''} small={data ? 'Tocca un colore per vedere dov’è' : ''} />}</Panel>;
}

/** The article's own number, in dots. */
function Figure({ data, title = data.kind === 'days' ? 'Quanto manca' : 'In numeri' }) {
  const [ref, seen] = useSeen(); const { kind, total, on = 0, marks } = data;
  const g = useMemo(() => { const s = seats(total, R, 24); const lit = new Set(marks || []); const is = k => (marks ? lit.has(k) : kind === 'more' ? k >= on : k < on); const rings = Array.from({ length: 8 }, () => ['', '']);
    s.at.forEach(([x, y], k) => { const a = is(k); rings[Math.min(7, Math.floor((k / total) * 8))][a ? 1 : 0] += disc(x, y, s.dot * (marks && a ? 1.9 : 1)); }); return rings; }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Panel title={title}><div ref={ref} className={'insDraw' + (seen ? ' in' : '')}><svg viewBox={`${-H} ${-H} ${S} ${S}`} role="img" aria-label={`${data.strong}. ${data.small}`}>
    {g.map(([a, b], k) => <g key={k} className="insRing" style={{ '--k': k }}>{a && <path d={a} fill={kind === 'years' || kind === 'days' ? MID : PALE} />}{b && <path d={b} fill={BLUE} />}</g>)}</svg></div>
  <Caption huge strong={data.strong} small={data.unit ? `${data.small}: ogni punto è ${data.unit}` : data.small} /></Panel>;
}

/** Who of your friends knows this town, a dot for each place of theirs: the one to ask. */
function Circle({ data, face, first, onFriend }) {
  const [ref, seen] = useSeen(); const cols = [{ you: true, n: data.you }, ...data.friends]; const [sel, setSel] = useState(1); const top = Math.max(...cols.map(c => c.n)); const each = Math.ceil(top / 12); const room = 168, d = Math.min(15, room / Math.ceil(top / each) - 3); const c = cols[sel] || cols[1]; const near = `a ${data.place}`;
  return <Panel title="Tra i tuoi amici"><div ref={ref} className={'insDraw insCols' + (seen ? ' in' : '')} role="radiogroup" aria-label="Chi ne sa di più">{cols.map((x, k) => <button key={x.you ? 'me' : x.p.id} type="button" role="radio" aria-checked={k === sel} className={'insCol' + (k === sel ? ' on' : '')} aria-label={`${x.you ? 'Tu' : first(x.p)}: ${x.n}`} onClick={() => setSel(k)}>
    <span className="insStack">{Array.from({ length: Math.ceil(x.n / each) }, (_, j) => <i key={j} style={{ width: d, height: d, '--k': j + k }} />)}</span><span className="av">{x.you ? face(null) : face(x.p)}</span><small>{x.you ? 'Tu' : first(x.p)}</small></button>)}</div>
  {c.you ? <Caption huge={false} strong={`Tu ne hai ${c.n}`} small={`Scoperte tue ${near}`} /> : <Caption huge={false} strong={c.n === 1 ? `${first(c.p)} ne ha una ${near}` : `${first(c.p)} ne ha ${c.n} ${near}`} small={c.n > data.you ? 'Più di te: chiedi un consiglio' : 'Tra quelle che ti fa vedere'} label={`Apri il profilo di ${first(c.p)}`} go={() => onFriend(c.p)} />}</Panel>;
}

/**
 * The drawings of a discovery, side by side, the most useful for its kind first. With nothing certain to show, nothing.
 * `loadFacts(url)` answers at once from the phone, or asks our server to read the page: the drawings wait for it a moment.
 */
export default function Insight({ item, items, friends, known, updates, loadFacts, here, point, img, letter, face, first, onPlace, onFriend, onLocate, onCopy, onNews }) {
  const [facts, setFacts] = useState({ of: '', value: null }); const of = `${item.id}|${item.url || ''}`;
  useEffect(() => { let off = false; const done = value => { if (!off) { off = true; setFacts({ of, value }); } }; if (!item.url) { done(null); return undefined; } const t = setTimeout(() => done(null), 2500); Promise.resolve(loadFacts(item)).then(done, () => done(null)); return () => { off = true; clearTimeout(t); }; }, [of]); // eslint-disable-line react-hooks/exhaustive-deps
  const ready = facts.of === of; const fresh = updates?.length || 0;
  const data = useMemo(() => insightOf(item, { items, friends, known, facts: ready ? facts.value : null, updates }), [of, item.title, item.note, item.collection, item.memory_date, item.image_path, items, friends, facts, fresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const town = data.place ? point(data.place) : null; const at = item.spot || town; const label = data.place || item.town?.split(',')[0] || ''; const exact = !!item.spot && !!here?.exact; const away = at && here ? awayOf(here, at, { label: here.label, exact }) : null; const photo = img(item);
  const openTown = onPlace && data.place ? () => onPlace(data.place) : undefined; const rail = useRef(null); const [page, setPage] = useState(0); const [fits, setFits] = useState(false); const own = !item.url;
  const panels = [data.price && <Figure key="p" data={data.price} title="Quanto costa adesso" />, own && data.colours && photo && <Colours key="c" src={photo} onCopy={onCopy} />, data.takes && <Dial key="t" data={data.takes} />, data.age && <Calendar key="a" data={data.age} onNews={onNews} />,
    away?.near && <Compass key="w" data={away} place={label} img={photo} letter={letter(item)} onPlace={openTown} />, at && label && !away?.near && (away || !here) && <World key="w" place={label} at={at} from={away ? here : null} data={away} img={photo} letter={letter(item)} onPlace={openTown} onLocate={onLocate} />,
    data.figure && <Figure key="f" data={data.figure} />, !own && data.colours && photo && <Colours key="c" src={photo} onCopy={onCopy} />, data.circle && <Circle key="o" data={data.circle} face={face} first={first} onFriend={onFriend} />].filter(Boolean);
  useEffect(() => { rail.current?.scrollTo({ left: 0 }); setPage(0); }, [item.id]);
  useEffect(() => { const el = rail.current; if (!el) return undefined; const see = () => setFits(el.scrollWidth <= el.clientWidth + 4); see(); window.addEventListener('resize', see); return () => window.removeEventListener('resize', see); }, [panels.length, ready]);
  if (!ready || !panels.length) return null;
  const slide = () => { const el = rail.current; if (!el) return; const w = el.firstElementChild?.getBoundingClientRect().width || 1; setPage(el.scrollLeft + el.clientWidth > el.scrollWidth - 4 ? panels.length - 1 : Math.round(el.scrollLeft / w)); };
  return <section className={'ins' + (panels.length === 1 ? ' one' : '')} aria-label="Uno sguardo su questa scoperta"><div className="insRail" ref={rail} onScroll={slide}>{panels.map((p, k) => <Now.Provider key={p.key} value={k === page}>{p}</Now.Provider>)}</div>
    {panels.length > 1 && !fits && <div className="insPages" aria-hidden="true">{panels.map((p, k) => <i key={p.key} className={k === page ? 'on' : ''} />)}</div>}</section>;
}
