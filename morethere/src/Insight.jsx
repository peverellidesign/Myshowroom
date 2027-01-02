// What a discovery looks like next to the rest of your memory, drawn instead of told. One language, the dot: one discovery,
// one year, one day, one per cent. What to draw is decided in lib/insight.js, from what is already on the phone.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoOrthographic, geoDistance } from 'd3-geo';
import { ChevronRight } from 'lucide-react';
import { insightOf, seats, citiesOf } from './lib/insight.js';
import { landDots } from './lib/landDots.js';
import { smooth } from './lib/curve.js';

const S = 280, H = S / 2, R = 118; // every drawing lives in the same circle
const BLUE = '#223153', MID = '#a1adc6', PALE = '#dfe3eb';
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const day = t => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
const disc = (x, y, r) => `M${(x - r).toFixed(1)},${y.toFixed(1)}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
const shortly = (t, n = 58) => (t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t);

/** In view once: the drawing comes alive when you get to it, not before. */
function useSeen() { const ref = useRef(null); const [seen, setSeen] = useState(false);
  useEffect(() => { const el = ref.current; if (!el || seen) return; if (!('IntersectionObserver' in window)) { setSeen(true); return; } const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.35 }); io.observe(el); return () => io.disconnect(); }, [seen]);
  return [ref, seen]; }

/** A discovery as a round picture on the drawing, or its initial. */
const Bubble = ({ x, y, img, letter, big, small, k = 0 }) => <span className={'insBub' + (big ? ' big' : '') + (small ? ' small' : '')} style={{ '--k': k, left: `${((x + H) / S) * 100}%`, top: `${((y + H) / S) * 100}%` }} aria-hidden="true">{img ? <img src={img} alt="" decoding="async" /> : <b>{letter}</b>}</span>;
const Caption = ({ strong, small, go, label, huge }) => { const body = <><span><strong className={huge ? 'huge' : undefined}>{strong}</strong>{small && <small>{small}</small>}</span>{go && <ChevronRight size={17} aria-hidden="true" />}</>; return <figcaption className="insCap" aria-live="polite">{go ? <button type="button" aria-label={label} onClick={go}>{body}</button> : <div>{body}</div>}</figcaption>; };
const Now = React.createContext(true);
const Panel = ({ title, children }) => <figure className={'insP' + (React.useContext(Now) ? ' now' : '')}><h3>{title}</h3>{children}</figure>;

/** Your whole memory: the oldest discovery in the centre, the latest on the rim. This one with its picture, the near ones lit
 *  and joined by a thread, first to last: each subject draws a constellation of its own. Touch one to see which it is. */
function Memory({ data, img, letter, onOpen }) {
  const [ref, seen] = useSeen(); const [sel, setSel] = useState(null); const { list, total, n, group } = data;
  const g = useMemo(() => { const s = seats(list.length, R); const pts = list.map((x, k) => ({ ...x, x: s.at[k][0], y: s.at[k][1] })); const me = pts.find(p => p.me); const rings = Array.from({ length: 8 }, () => '');
    pts.forEach((p, k) => { if (!p.on) rings[Math.min(7, Math.floor((k / pts.length) * 8))] += disc(p.x, p.y, s.dot); });
    const lit = pts.filter(p => p.on && !p.me); const line = pts.filter(p => p.on); const mid = line.indexOf(me); const from = Math.max(0, Math.min(mid - 7, line.length - 14));
    // The ones with a picture show it, as long as no two touch.
    const faces = []; for (const p of [...lit].filter(x => img(x.item)).sort((a, b) => Math.abs(line.indexOf(a) - mid) - Math.abs(line.indexOf(b) - mid))) if (faces.length < 7 && Math.hypot(p.x - me.x, p.y - me.y) > 44 && faces.every(q => Math.hypot(p.x - q.x, p.y - q.y) > 36)) faces.push(p);
    return { dot: s.dot, me, rings, lit, faces, first: line[0], thread: line.slice(from, from + 14) }; }, [list, img]); // eslint-disable-line react-hooks/exhaustive-deps
  const on = g.lit.find(p => p.item.id === sel) || null; const i = on ? g.lit.indexOf(on) : -1;
  const pick = e => { const b = e.currentTarget.getBoundingClientRect(); const x = ((e.clientX - b.left) / b.width) * S - H, y = ((e.clientY - b.top) / b.height) * S - H; let best = null, d = 26; for (const p of g.lit) { const q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; best = p; } } setSel(best && best.item.id !== sel ? best.item.id : null); };
  const key = e => { const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (step && g.lit.length) { e.preventDefault(); setSel(g.lit[(i + step + g.lit.length) % g.lit.length].item.id); } else if (e.key === 'Enter' && on) onOpen(on.item); else if (e.key === 'Escape' && on) { e.stopPropagation(); setSel(null); } };
  return <Panel title="Nella tua memoria"><div ref={ref} className={'insDraw' + (seen ? ' in' : '') + (on ? ' picking' : '')}>
    <svg viewBox={`${-H} ${-H} ${S} ${S}`} role={g.lit.length ? 'slider' : 'img'} tabIndex={g.lit.length ? 0 : undefined} aria-label={`Le tue ${total} scoperte, ${n} vicine a questa${g.lit.length ? ': usa le frecce per vederle' : ''}`} aria-valuemin={g.lit.length ? 0 : undefined} aria-valuemax={g.lit.length || undefined} aria-valuenow={g.lit.length ? i + 1 : undefined} aria-valuetext={g.lit.length ? (on ? on.item.title : 'Questa scoperta') : undefined} onClick={pick} onKeyDown={key}>
      {g.rings.map((d, k) => d && <path key={k} d={d} className="insFar" style={{ '--k': k, fill: `hsl(${219 - k} ${18 + k}% ${91 - k * 1.6}%)` }} />)}
      {g.thread.length > 1 && <path className="insThread" pathLength="1" d={g.thread.map((p, k, v) => (k ? `Q${((p.x + v[k - 1].x) * 0.2).toFixed(1)},${((p.y + v[k - 1].y) * 0.2).toFixed(1)} ` : 'M') + `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('')} />}
      {g.lit.map((p, k) => <circle key={p.item.id} cx={p.x} cy={p.y} r={Math.min(8, Math.max(g.dot * 1.15, 3.4))} className="insLit" style={{ '--k': Math.min(k, 14) }} />)}
    </svg>
    {g.faces.filter(p => p !== on).map((p, k) => <Bubble key={p.item.id} x={p.x} y={p.y} img={img(p.item)} letter={letter(p.item)} k={k} small />)}
    {g.me && <Bubble x={g.me.x} y={g.me.y} img={img(g.me.item)} letter={letter(g.me.item)} big={!on} />}
    {on && <Bubble key={on.item.id} x={on.x} y={on.y} img={img(on.item)} letter={letter(on.item)} big />}
  </div>
  {on ? <Caption strong={shortly(on.item.title)} small={`Salvata il ${day(on.item.created)}`} label={`Apri ${on.item.title}`} go={() => onOpen(on.item)} />
    : n ? <Caption strong={!group ? 'Il suo filo' : group.kind === 'place' ? `Il filo di ${group.label}` : `Il filo di «${group.label}»`} small={`${n + 1 === total ? `Tutte le tue ${total}` : `${n + 1} delle tue ${total}`} scoperte, dal ${day(g.first.item.created)}`} />
      : <Caption strong={`Una delle tue ${total} scoperte`} small={`Salvata il ${day(g.me.item.created)}: le più vecchie sono al centro`} />}</Panel>;
}

/** The article's own number, in dots. */
function Figure({ data }) {
  const [ref, seen] = useSeen(); const { kind, total, on = 0, marks } = data;
  const g = useMemo(() => { const s = seats(total, R); const lit = new Set(marks || []); const is = k => (marks ? lit.has(k) : kind === 'more' ? k >= on : k < on); const rings = Array.from({ length: 8 }, () => ['', '']);
    s.at.forEach(([x, y], k) => { const a = is(k); rings[Math.min(7, Math.floor((k / total) * 8))][a ? 1 : 0] += disc(x, y, s.dot * (marks && a ? 1.9 : 1)); }); return rings; }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Panel title="In numeri"><div ref={ref} className={'insDraw' + (seen ? ' in' : '')}><svg viewBox={`${-H} ${-H} ${S} ${S}`} role="img" aria-label={`${data.strong}. ${data.small}`}>
    {g.map(([a, b], k) => <g key={k} className="insRing" style={{ '--k': k }}>{a && <path d={a} fill={kind === 'years' || kind === 'days' ? MID : PALE} />}{b && <path d={b} fill={BLUE} />}</g>)}</svg></div>
  <Caption huge strong={data.strong} small={data.unit ? `${data.small}: ogni punto è ${data.unit}` : data.small} /></Panel>;
}

/** The globe turns until the place is in front of you; the other dots are your cities. */
function World({ place, at, cities, point, img, letter, onPlace }) {
  const [ref, seen] = useSeen(); const canvas = useRef(null); const turned = useRef(''); const [done, setDone] = useState(false);
  const others = useMemo(() => [...cities].filter(([c]) => c !== place).map(([c, n]) => ({ c, n, at: point(c) })).filter(x => x.at), [cities, place]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const el = canvas.current; if (!el || !seen) return; const px = Math.min(3, window.devicePixelRatio || 1) * 1.15; el.width = el.height = S * px; const c = el.getContext('2d'); const dots = landDots();
    const draw = lng => { const eye = [lng, at.lat]; const p = geoOrthographic().scale(R).translate([H, H]).rotate([-lng, -at.lat]); c.setTransform(px, 0, 0, px, 0, 0); c.clearRect(0, 0, S, S);
      const sea = c.createRadialGradient(H - 30, H - 36, 20, H, H, R); sea.addColorStop(0, '#f9fafc'); sea.addColorStop(1, '#eef1f6'); c.fillStyle = sea; c.beginPath(); c.arc(H, H, R + 5, 0, 7); c.fill();
      c.fillStyle = '#9aa7c0'; for (const d of dots) { const far = geoDistance(d, eye); if (far > 1.5) continue; const [x, y] = p(d); const deep = Math.cos(far); c.globalAlpha = 0.25 + 0.75 * deep; c.beginPath(); c.arc(x, y, 0.7 + 0.95 * deep, 0, 7); c.fill(); }
      c.globalAlpha = 1; for (const o of others) { const q = [o.at.lng, o.at.lat]; if (geoDistance(q, eye) > 1.45) continue; const [x, y] = p(q); const r = Math.min(5.5, 2.6 + Math.sqrt(o.n) * 0.7); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r + 1.4, 0, 7); c.fill(); c.fillStyle = BLUE; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } };
    // It turns once for a place: a list that arrives later only redraws it where it is.
    const here = `${at.lat},${at.lng}`; if (still() || turned.current === here) { draw(at.lng); setDone(true); return; } let raf; const t0 = performance.now(); const turn = t => { const k = Math.min(1, (t - t0) / 1700); draw(at.lng - 110 * (1 - k) ** 4); if (k > 0.62) { turned.current = here; setDone(true); } if (k < 1) raf = requestAnimationFrame(turn); }; raf = requestAnimationFrame(turn); return () => cancelAnimationFrame(raf);
  }, [seen, at.lat, at.lng, others]);
  const here = cities.get(place) || 0;
  return <Panel title="Nel mondo"><div ref={ref} className={'insDraw insGlobe' + (done ? ' in' : '')}><canvas ref={canvas} aria-hidden="true" />{done && <Bubble x={0} y={0} img={img} letter={letter} big />}</div>
    <Caption strong={place} small={others.length > 1 && here ? `Una delle tue ${others.length + 1} città` : 'Aprila sulla mappa'} label={`Apri ${place} sulla mappa`} go={onPlace && (() => onPlace(place))} /></Panel>;
}

/** How what is near this one has grown, one dot each time; this one where it stands. */
function Time({ data, onOpen }) {
  const [ref, seen] = useSeen(); const { rows, now } = data; const mine = rows.findIndex(r => r.me); const [sel, setSel] = useState(mine); useEffect(() => setSel(mine), [mine, rows]);
  const L = -H + 8, W = S - 16, T = -104, B = 92; const t0 = rows[0].t, x = t => L + ((t - t0) / Math.max(1, now - t0)) * W, y = n => B - (n / rows.length) * (B - T);
  const pts = rows.map(r => [x(r.t), y(r.n)]); const steps = []; for (const p of pts) { if (steps.length && p[0] - steps.at(-1)[0] < 0.6) steps[steps.length - 1] = p; else steps.push(p); } const end = x(now); if (end - steps.at(-1)[0] > 0.6) steps.push([end, steps.at(-1)[1]]);
  const line = smooth(steps); const r = rows[sel] || rows[mine]; const [sx, sy] = pts[sel] || pts[mine]; const months = Math.max(1, Math.round((now - t0) / (30.4 * 864e5)));
  const pick = e => { const b = e.currentTarget.getBoundingClientRect(); const q = ((e.clientX - b.left) / b.width) * S - H; setSel(pts.reduce((best, p, k) => (Math.abs(p[0] - q) < Math.abs(pts[best][0] - q) ? k : best), 0)); };
  const key = e => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (step) { e.preventDefault(); setSel(Math.max(0, Math.min(rows.length - 1, sel + step))); } };
  return <Panel title="Nel tempo"><div ref={ref} className={'insDraw insTime' + (seen ? ' in' : '')}><svg viewBox={`${-H} ${-H} ${S} ${S}`} role="slider" tabIndex={0} aria-label="Quando le hai salvate: usa le frecce per scorrere" aria-valuemin={1} aria-valuemax={rows.length} aria-valuenow={r.n} aria-valuetext={`${r.item.title}, ${day(r.t)}`} onClick={pick} onKeyDown={key}>
    <defs><linearGradient id="insUnder" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={BLUE} stopOpacity=".16" /><stop offset="1" stopColor={BLUE} stopOpacity="0" /></linearGradient></defs>
    <path d={`${line}L${steps.at(-1)[0]},${B}L${steps[0][0]},${B}Z`} fill="url(#insUnder)" className="insArea" /><line x1={L} x2={L + W} y1={B} y2={B} stroke="#ececef" /><path d={line} pathLength="1" className="insLine" />
    {rows.length <= 40 && pts.map((p, k) => <circle key={k} cx={p[0]} cy={p[1]} r="2.6" className="insTick" />)}<line x1={sx} x2={sx} y1={sy} y2={B} stroke={MID} strokeDasharray="1 4" strokeLinecap="round" /><circle cx={sx} cy={sy} r="13" className="insHalo" /><circle cx={sx} cy={sy} r="6.5" fill={BLUE} stroke="#fff" strokeWidth="2.5" />
    <text x={L} y={B + 20} className="insAx">{day(t0)}</text><text x={L + W} y={B + 20} textAnchor="end" className="insAx">oggi</text></svg></div>
  {r.me ? <Caption strong={`È la ${r.n}ª di ${rows.length}`} small={months > 1 ? `In ${months} mesi${data.group ? `, ${data.group.kind === 'place' ? `per ${data.group.label}` : `in «${data.group.label}»`}` : ''}` : 'In un mese'} /> : <Caption strong={shortly(r.item.title)} small={`La ${r.n}ª, ${day(r.t)}`} label={`Apri ${r.item.title}`} go={() => onOpen(r.item)} />}</Panel>;
}

/** You and your friends, a dot for each discovery near this one. */
function Circle({ data, face, first, onFriend }) {
  const [ref, seen] = useSeen(); const cols = [{ you: true, n: data.you }, ...data.friends]; const [sel, setSel] = useState(1); const top = Math.max(...cols.map(c => c.n)); const each = Math.ceil(top / 12); const room = 168, d = Math.min(15, room / Math.ceil(top / each) - 3); const c = cols[sel] || cols[1]; const near = data.group?.kind === 'place' ? `a ${data.group.label}` : 'su questo';
  return <Panel title="Tra i tuoi amici"><div ref={ref} className={'insDraw insCols' + (seen ? ' in' : '')} role="radiogroup" aria-label="Chi ne sa di più">{cols.map((x, k) => <button key={x.you ? 'me' : x.p.id} type="button" role="radio" aria-checked={k === sel} className={'insCol' + (k === sel ? ' on' : '')} aria-label={`${x.you ? 'Tu' : first(x.p)}: ${x.n}`} onClick={() => setSel(k)}>
    <span className="insStack">{Array.from({ length: Math.ceil(x.n / each) }, (_, j) => <i key={j} style={{ width: d, height: d, '--k': j + k }} />)}</span><span className="av">{x.you ? face(null) : face(x.p)}</span><small>{x.you ? 'Tu' : first(x.p)}</small></button>)}</div>
  {c.you ? <Caption strong={`Tu ne hai ${c.n}`} small={`Con questa, ${near}`} /> : <Caption strong={c.n === 1 ? `${first(c.p)} ne ha una ${near}` : `${first(c.p)} ne ha ${c.n} ${near}`} small={c.n > data.you ? 'Più di te: chiedi un consiglio' : 'Tra quelle che ti fa vedere'} label={`Apri il profilo di ${first(c.p)}`} go={() => onFriend(c.p)} />}</Panel>;
}

/** The drawings of a discovery, side by side. With nothing certain to show, nothing. */
export default function Insight({ item, items, friends, known, point, img, letter, face, first, onOpen, onPlace, onFriend }) {
  const data = useMemo(() => insightOf(item, { items, friends, known }), [item.id, item.title, item.note, item.collection, items, friends]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = data.place ? point(data.place) : null; const cities = useMemo(() => (data.place ? citiesOf(items, known) : new Map()), [items, data.place]); // eslint-disable-line react-hooks/exhaustive-deps
  const rail = useRef(null); const [page, setPage] = useState(0);
  const panels = [data.memory && <Memory key="m" data={data.memory} img={img} letter={letter} onOpen={onOpen} />, data.figure && <Figure key="f" data={data.figure} />, at && <World key="w" place={data.place} at={at} cities={cities} point={point} img={img(item)} letter={letter(item)} onPlace={onPlace} />,
    data.time && <Time key="t" data={data.time} onOpen={onOpen} />, data.circle && <Circle key="c" data={data.circle} face={face} first={first} onFriend={onFriend} />].filter(Boolean);
  useEffect(() => { rail.current?.scrollTo({ left: 0 }); setPage(0); }, [item.id]);
  if (!panels.length) return null;
  const slide = () => { const el = rail.current; if (!el) return; const w = el.firstElementChild?.getBoundingClientRect().width || 1; setPage(el.scrollLeft + el.clientWidth > el.scrollWidth - 4 ? panels.length - 1 : Math.round(el.scrollLeft / w)); };
  return <section className={'ins' + (panels.length === 1 ? ' one' : '')} aria-label="Uno sguardo su questa scoperta"><div className="insRail" ref={rail} onScroll={slide}>{panels.map((p, k) => <Now.Provider key={p.key} value={k === page}>{p}</Now.Provider>)}</div>
    {panels.length > 1 && <div className="insPages" aria-hidden="true">{panels.map((p, k) => <i key={p.key} className={k === page ? 'on' : ''} />)}</div>}</section>;
}
