import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// Any row that scrolls sideways, shown the way Apple shows its products:
// the row slides under two soft side walls that appear only where there is more to see,
// and on a computer two arrows page through it.
export default function Rail({ className, children, label, bleed = 20 }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState({ l: false, r: false });
  const update = useCallback(() => {
    const el = ref.current; if (!el) return;
    const l = el.scrollLeft > 4; const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdge(p => (p.l === l && p.r === r ? p : { l, r }));
  }, []);
  useEffect(() => {
    update(); const el = ref.current; if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update); ro.observe(el); return () => ro.disconnect();
  }, [update]);
  useEffect(update);
  const step = dir => { const el = ref.current; if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' }); };
  return <div className={'rail' + (edge.l ? ' atL' : '') + (edge.r ? ' atR' : '')} style={{ '--bleed': `${bleed}px` }}>
    <button type="button" className="railArrow l" aria-label={label ? `${label}: indietro` : 'Indietro'} tabIndex={-1} onClick={() => step(-1)}><ChevronLeft size={24} /></button>
    <div ref={ref} className={className} onScroll={update}>{children}</div>
    <button type="button" className="railArrow r" aria-label={label ? `${label}: avanti` : 'Avanti'} tabIndex={-1} onClick={() => step(1)}><ChevronRight size={24} /></button>
  </div>;
}
