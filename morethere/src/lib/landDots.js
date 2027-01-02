// The land drawn as dots, one every 2.4° (from Natural Earth 110m, public domain): a row per latitude, from -55.2° up, as runs
// of sea and land in base 36. Small enough to travel with the discovery's page, where the whole map would be too much.
const STEP = 2.4, FROM = -55.2;
const ROWS = 'q.1.1n r.1.1r s.2.1u t.3.1w v.2.1w.1.3 w.3.1z.1.2 y.3.23.1.1 z.5.1u.1.9.1.1 10.5.1u.4.a 12.6.p.3.u.4.3.6.a 13.7.o.5.u.d.a 13.9.n.6.u.e.a 15.8.o.6.u.f.a 16.9.n.8.3.2.p.e.b 16.c.l.8.3.2.q.d.6.1.5 17.c.l.9.3.2.t.a.d 17.d.l.b.2.2.t.6.1.2.d.1 16.f.k.c.3.1.u.1.1.2.i 16.g.l.b.12.1.2.1.f 16.h.k.b.19.1.c 15.j.k.b.s.2.b.3.4.1.9 15.i.k.c.q.1.d.4.2.1.b 15.f.n.d.p.2.2.3.1.1.6.1.h 16.c.p.e.n.2.2.4.q 16.c.p.f.m.2.3.3.q 16.b.i.1.5.h.k.1.1.1.5.2.p 16.8.j.q.v.1.m 13.1.3.1.1.4.j.r.a.1.8.1.2.1.6.1.n 12.1.s.o.d.2.9.3.6.1.m z.4.r.n.1.2.b.2.7.4.5.1.n w.5.s.n.1.5.7.4.5.5.5.1.n 9.1.k.3.2.1.6.2.l.l.1.7.6.4.4.5.1.1.r 8.1.k.3.7.1.n.l.1.7.4.7.2.6.1.1.q q.1.1.3.w.j.1.7.4.j.1.1.m q.5.5.1.p.i.1.5.2.o.m p.6.4.1.q.l.1.q.l o.b.q.9.1.3.1.w.3.1.h m.d.p.6.9.t.l k.f.q.3.9.s.2.1.2.2.d j.f.m.3.7.1.1.7.2.l.2.1.h i.g.k.3.4.c.1.l.1.2.3.1.c h.g.j.5.1.1.1.3.4.2.1.p.2.1.b g.j.h.4.1.4.1.4.2.p.c f.h.2.1.e.15.a f.h.g.11.b d.c.1.5.c.3.1.z.3.1.5 c.b.1.5.d.1.5.r.5.2.4 a.9.4.3.d.1.3.1.1.q.4.1.4 3.4.1.a.3.2.g.2.1.1.1.q.1.1.3 3.e.1.1.2.1.3.1.a.2.1.t.1 2.e.2.2.3.2.3.1.5.u 0.1.2.d.1.2.1.4.7.5.1.l 2.4.1.4.1.1.2.1.3.4.6.1.7.d.1.1 7.6.3.4.d.6.2.1.4 6.1.7.4.8.1.3.2.8 9.6.3.1.f 7.1.1.4.2.1.5.1.6 5.5.c'.split(' ');
let dots = null;
/** [[lng, lat]] of every dot of land. */
export function landDots() {
  if (dots) return dots; dots = [];
  ROWS.forEach((row, r) => { const lat = FROM + r * STEP; const runs = row.split('.').map(x => parseInt(x, 36)); const cols = runs.reduce((a, b) => a + b, 0); let k = 0;
    runs.forEach((len, i) => { if (i % 2) for (let j = k; j < k + len; j++) dots.push([-180 + (360 * (j + 0.5)) / cols, lat]); k += len; }); });
  return dots;
}
