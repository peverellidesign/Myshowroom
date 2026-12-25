// First open, truly cold: one fresh Node process per run (no warm JIT, no caches), before vs after.
// Measures «home»: «Da fare» for every chat + «Per te» topics, as App.jsx does on the first render.
// Usage: TZ=Europe/Rome node bench/cold.mjs [runs=30]
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const self = fileURLToPath(import.meta.url);

if (process.argv[2] === '--child') {
  const [n, side] = [Number(process.argv[3]), process.argv[4]];
  const { conv, rng, ME, A } = await import('../tests/scenarios/harness.mjs');
  const dir = side === 'before' ? './baseline/lib' : '../src/lib';
  const T = await import(`${dir}/todo.js`); const F = await import(`${dir}/foryou.js`);
  const BODIES = ['Puoi mandarmi il preventivo?', 'Ci sei domani?', 'Ti mando il contratto', 'Cena domani alle 20', 'Facciamo alle 21 invece', 'Sì, confermo', 'Ok', 'Ti va un caffè venerdì alle 10?', 'Guarda https://example.org/a?x=1', 'Ahah', 'Bellissimo!', 'Ti faccio sapere'];
  const TITLES = ['Caffè specialty a Milano', 'Rolex Daytona del 1970', 'Trattoria da Pino, Milano', 'Weekend a New York', 'Musei di New York', 'Nvidia supera le attese', 'Ricetta del risotto', 'Hotel a Lisbona', 'La mostra di Gae Aulenti', 'Scarpe New Balance 990'];
  const r = rng(42); const chats = Math.max(5, Math.round(n / 40)); const per = Math.max(4, Math.round(n / chats));
  const tls = Array.from({ length: chats }, () => conv(Array.from({ length: per }, () => [r() < 0.5 ? A : ME, BODIES[Math.floor(r() * BODIES.length)]]), { gap: 7 }).tl);
  const items = Array.from({ length: n }, (_, i) => ({ id: `i${i}`, title: `${TITLES[i % TITLES.length]} ${i}`, note: `• Punto ${i}\n• Altro`, url: `https://example.org/${i}`, created: Date.parse('2026-12-25T12:00:00Z') - i * 3600e3 }));
  const now = +new Date(tls[0][tls[0].length - 1].at) + 60e3;
  const m0 = process.memoryUsage().heapUsed; const t = performance.now();
  if (side === 'before') tls.forEach(tl => { T.openQuestion(tl, ME); T.latestPlan(tl, now); T.openPromise(tl, ME, now); });
  else { const memo = T.makeChatMemo(); tls.forEach((tl, k) => memo(`c${k}`, tl, ME, now)); }
  F.topicsOf(items);
  process.stdout.write(JSON.stringify({ ms: performance.now() - t, mb: (process.memoryUsage().heapUsed - m0) / 1e6 }));
  process.exit(0);
}

const RUNS = Number(process.argv[2] || 30);
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const rows = [];
for (const n of [100, 1000, 10000]) {
  const out = { before: [], after: [], mbB: [], mbA: [] };
  for (let i = 0; i < RUNS; i++) for (const side of i % 2 ? ['after', 'before'] : ['before', 'after']) {
    const r = spawnSync(process.execPath, [self, '--child', String(n), side], { encoding: 'utf8', env: { ...process.env, TZ: 'Europe/Rome' } });
    const { ms, mb } = JSON.parse(r.stdout); out[side].push(ms); (side === 'before' ? out.mbB : out.mbA).push(mb);
  }
  const row = { n, runs: RUNS, before: { med: q(out.before, 0.5), p95: q(out.before, 0.95), mb: q(out.mbB, 0.5) }, after: { med: q(out.after, 0.5), p95: q(out.after, 0.95), mb: q(out.mbA, 0.5) } };
  row.diff = ((row.after.p95 - row.before.p95) / row.before.p95) * 100; rows.push(row);
  console.log(`${String(n).padStart(5)} prima apertura  prima med ${row.before.med.toFixed(2)} ms p95 ${row.before.p95.toFixed(2)} ms (${row.before.mb.toFixed(1)} MB) | dopo med ${row.after.med.toFixed(2)} ms p95 ${row.after.p95.toFixed(2)} ms (${row.after.mb.toFixed(1)} MB) | p95 ${row.diff >= 0 ? '+' : ''}${row.diff.toFixed(0)}% (${RUNS} processi)`);
}
if (process.env.BENCH_JSON) (await import('node:fs')).writeFileSync(process.env.BENCH_JSON, JSON.stringify(rows, null, 1));
