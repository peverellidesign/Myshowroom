// Performance, before (bench/baseline) and after (src/lib), on synthetic data. Reproducible: fixed seeds.
// Usage: TZ=Europe/Rome node --expose-gc bench/run.mjs [runs=30]
// Paths measured (what the phone does):
//   home     open the home: «Da fare» for every chat + «Per te» topics
//   message  a new message in one chat: «Da fare» again (after: only that chat is recomputed, the others come from the memo)
//   edit     a discovery edited: «Per te» topics + search index
//   search   typing «caffe milano» letter by letter over the whole collection
//   reopen   reopening with nothing changed (after: memo hits)
// Loads: 100 / 1 000 / 10 000 items and messages.
import { performance } from 'node:perf_hooks';
import { conv, rng, ME, A } from '../tests/scenarios/harness.mjs';

const RUNS = Number(process.argv[2] || 30);
const B = { todo: await import('./baseline/lib/todo.js'), foryou: await import('./baseline/lib/foryou.js') };
const N = { todo: await import('../src/lib/todo.js'), foryou: await import('../src/lib/foryou.js'), lib: await import('../src/lib/library.js') };
const fold = x => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const BODIES = ['Puoi mandarmi il preventivo?', 'Ci sei domani?', 'Ti mando il contratto', 'Cena domani alle 20', 'Facciamo alle 21 invece', 'Sì, confermo', 'Ok', 'Ti va un caffè venerdì alle 10?', 'Guarda https://example.org/a?x=1', 'Ahah', 'Bellissimo!', 'Ti faccio sapere'];
const TITLES = ['Caffè specialty a Milano', 'Rolex Daytona del 1970', 'Trattoria da Pino, Milano', 'Weekend a New York', 'Musei di New York', 'Nvidia supera le attese', 'Ricetta del risotto', 'Hotel a Lisbona', 'La mostra di Gae Aulenti', 'Scarpe New Balance 990'];

function dataset(n, seed) {
  const r = rng(seed);
  const chats = Math.max(5, Math.round(n / 40)); const perChat = Math.max(4, Math.round(n / chats));
  const timelines = Array.from({ length: chats }, () => conv(Array.from({ length: perChat }, () => [r() < 0.5 ? A : ME, BODIES[Math.floor(r() * BODIES.length)]]), { gap: 7 }).tl);
  const items = Array.from({ length: n }, (_, i) => ({ id: `i${i}`, title: `${TITLES[i % TITLES.length]} ${i}`, note: `• Punto ${i}\n• Altro`, url: `https://example.org/${i}`, created: Date.parse('2026-12-25T12:00:00Z') - i * 3600e3, collection: i % 3 ? 'Idee' : 'Milano' }));
  return { timelines, items, now: +new Date(timelines[0][timelines[0].length - 1].at) + 60e3 };
}

// Before: what App.jsx did (old helpers, every chat recomputed every render, search folded on every keystroke).
const before = {
  todo(d) { for (const tl of d.timelines) { B.todo.openQuestion(tl, ME); B.todo.latestPlan(tl, d.now); B.todo.openPromise(tl, ME, d.now); } },
  topics(d) { B.foryou.topicsOf(d.items); },
  search(d) { const q = 'caffe milano'; for (let k = 1; k <= q.length; k++) { const words = fold(q.slice(0, k)).split(/\s+/).filter(Boolean); d.items.filter(i => { let u = i.url || ''; try { u = decodeURIComponent(u); } catch { /* keep */ } const h = fold([i.title, i.note, u, i.collection].join(' ').replace(/[-_/+.]+/g, ' ')); return words.every(w => h.includes(w)); }); } },
};
// After: memo per chat (only a changed chat is read again), index folded once per item.
const after = {
  memo: null, index: null,
  todo(d) { d.timelines.forEach((tl, k) => this.memo(`c${k}`, tl, ME, d.now)); },
  topics(d) { N.foryou.topicsOf(d.items); },
  search(d) { const q = 'caffe milano'; for (let k = 1; k <= q.length; k++) N.lib.searchItems(d.items, q.slice(0, k), this.index); },
  fresh() { this.memo = N.todo.makeChatMemo(); this.index = N.lib.makeSearchIndex(); },
};

const PATHS = {
  home: { before: d => { before.todo(d); before.topics(d); }, after: d => { after.fresh(); after.todo(d); after.topics(d); } },
  message: { prep: d => { after.fresh(); after.todo(d); }, before: d => { const tl = d.timelines[0]; tl.push({ ...tl[tl.length - 1], at: new Date(d.now).toISOString(), m: { id: `n${Math.random()}`, body: 'Ci sei stasera?' } }); before.todo(d); tl.pop(); }, after: d => { const tl = d.timelines[0]; d.timelines[0] = [...tl, { ...tl[tl.length - 1], at: new Date(d.now).toISOString(), m: { id: `n${Math.random()}`, body: 'Ci sei stasera?' } }]; after.todo(d); d.timelines[0] = tl; } },
  edit: { prep: d => { after.fresh(); after.search(d); }, before: d => { d.items[0] = { ...d.items[0], title: d.items[0].title + ' (modificato)' }; before.topics(d); before.search(d); }, after: d => { d.items[0] = { ...d.items[0], title: d.items[0].title + ' (modificato)' }; after.topics(d); after.search(d); } },
  search: { prep: d => { after.fresh(); after.search(d); }, before: d => before.search(d), after: d => after.search(d) },
  reopen: { prep: d => { after.fresh(); after.todo(d); }, before: d => before.todo(d), after: d => after.todo(d) },
};

const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const rows = [];
for (const n of [100, 1000, 10000]) {
  const runs = n === 10000 ? Math.max(10, Math.min(RUNS, 30)) : RUNS;
  for (const [name, path] of Object.entries(PATHS)) {
    const out = {};
    for (const side of ['before', 'after']) {
      const d = dataset(n, 42); path.prep?.(d); path[side](d); // warm-up
      const times = []; global.gc?.(); const m0 = process.memoryUsage().heapUsed;
      // A collection before each run (outside the timing), the same on both sides: one GC pause does not decide the p95.
      for (let i = 0; i < runs; i++) { path.prep?.(d); global.gc?.(); const t = performance.now(); path[side](d); times.push(performance.now() - t); }
      out[side] = { med: q(times, 0.5), p95: q(times, 0.95), mem: (process.memoryUsage().heapUsed - m0) / 1e6 };
    }
    const diff = ((out.after.p95 - out.before.p95) / out.before.p95) * 100;
    rows.push({ n, name, runs, ...out, diff });
    console.log(`${String(n).padStart(5)} ${name.padEnd(8)} prima med ${out.before.med.toFixed(2)} ms p95 ${out.before.p95.toFixed(2)} ms | dopo med ${out.after.med.toFixed(2)} ms p95 ${out.after.p95.toFixed(2)} ms | p95 ${diff >= 0 ? '+' : ''}${diff.toFixed(0)}% (${runs} esecuzioni)`);
  }
}
if (process.env.BENCH_JSON) (await import('node:fs')).writeFileSync(process.env.BENCH_JSON, JSON.stringify(rows, null, 1));
