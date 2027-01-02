// What every drawing shares: the circle, the dot, the caption, the moment it comes into view.
import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Bell } from 'lucide-react';

export const S = 280, H = S / 2, R = 118; // every drawing lives in the same circle
export const BLUE = '#223153', MID = '#a1adc6', PALE = '#dfe3eb';
export const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const disc = (x, y, r) => `M${(x - r).toFixed(1)},${y.toFixed(1)}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
export const shortly = (t, n = 58) => (t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t);

/** In view once: the drawing comes alive when you get to it, not before. */
export function useSeen() { const ref = useRef(null); const [seen, setSeen] = useState(false);
  useEffect(() => { const el = ref.current; if (!el || seen) return undefined; if (!('IntersectionObserver' in window)) { setSeen(true); return undefined; } const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.35 }); io.observe(el); return () => io.disconnect(); }, [seen]);
  return [ref, seen]; }

export const Caption = ({ strong, small, go, label, huge = true, bell = false }) => { const body = <><span><strong className={huge ? 'huge' : undefined}>{strong}</strong>{small && <small>{small}</small>}</span>{go && (bell ? <Bell size={17} aria-hidden="true" /> : <ChevronRight size={17} aria-hidden="true" />)}</>; return <figcaption className="insCap" aria-live="polite">{go ? <button type="button" aria-label={label} onClick={go}>{body}</button> : <div>{body}</div>}</figcaption>; };
export const Now = React.createContext(true);
export const Panel = ({ title, note, children }) => <figure className={'insP' + (React.useContext(Now) ? ' now' : '')}><h3>{title}{note && <small>{note}</small>}</h3>{children}</figure>;

/** A photo's colours, read on the phone: `at(x, y)` is the mean around a point of the circle. Null when it cannot be read. */
export async function readPhoto(src) {
  const r = await fetch(src).catch(() => fetch(src, { cache: 'reload' })); if (!r.ok) return null; const pic = await createImageBitmap(await r.blob()); const n = 96, side = Math.min(pic.width, pic.height); const c = Object.assign(document.createElement('canvas'), { width: n, height: n }); const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.drawImage(pic, (pic.width - side) / 2, (pic.height - side) / 2, side, side, 0, 0, n, n); pic.close?.(); const d = x.getImageData(0, 0, n, n).data; const px = []; for (let k = 0; k < n * n; k += 5) px.push([d[k * 4], d[k * 4 + 1], d[k * 4 + 2]]);
  const at = (a, b, w = 1) => { const t = [0, 0, 0]; let q = 0; const cx = (a / (2 * (R + 8)) + 0.5) * n, cy = (b / (2 * (R + 8)) + 0.5) * n; for (let j = -w; j <= w; j++) for (let i = -w; i <= w; i++) { const u = Math.round(cx) + i, v = Math.round(cy) + j; if (u < 0 || v < 0 || u >= n || v >= n) continue; const k = (v * n + u) * 4; t[0] += d[k]; t[1] += d[k + 1]; t[2] += d[k + 2]; q++; } return t.map(v => v / (q || 1)); };
  return { px, at };
}
