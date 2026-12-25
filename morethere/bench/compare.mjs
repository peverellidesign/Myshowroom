// Same inputs, baseline (bench/baseline) vs current code. Prints one line per scenario: ID, before, after.
// Usage: TZ=Europe/Rome node bench/compare.mjs [todo|all]
const suites = [
  ['todo', () => import('../tests/scenarios/todo.cases.mjs').then(m => [...m.TODO_CASES, ...m.TODO_EDGES, ...m.TODO_EXTRA]), () => import('./baseline/lib/todo.js'), () => import('../src/lib/todo.js')],
  ['places', () => import('../tests/scenarios/places.cases.mjs').then(m => m.PLACES_CASES), () => import('../tests/scenarios/places.cases.mjs').then(m => m.placesAdapters()).then(a => a.base), () => import('../tests/scenarios/places.cases.mjs').then(m => m.placesAdapters()).then(a => a.cur)],
  ['foryou', () => import('../tests/scenarios/foryou.cases.mjs').then(m => m.FORYOU_CASES), () => import('../tests/scenarios/foryou.cases.mjs').then(m => m.foryouAdapters()).then(a => a.base), () => import('../tests/scenarios/foryou.cases.mjs').then(m => m.foryouAdapters()).then(a => a.cur)],
];
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null;
const rows = []; let before = 0, after = 0, n = 0;
for (const [name, cases, base, cur] of suites) {
  if (only && only !== name) continue;
  const [C, B, N] = await Promise.all([cases(), base(), cur()]);
  for (const c of C) {
    const safe = async E => { try { return await c.run(E); } catch (e) { return { pass: false, observed: `errore: ${e.message.slice(0, 80)}` }; } };
    const b = await safe(B), a = await safe(N); n++; before += b.pass; after += a.pass;
    rows.push(`${c.id.padEnd(6)} ${b.pass ? 'ok ' : 'NO '} → ${a.pass ? 'ok ' : 'NO '} | prima: ${b.observed} | dopo: ${a.observed}`);
  }
}
console.log(rows.join('\n'));
console.log(`\nScenari superati: prima ${before}/${n}, dopo ${after}/${n}`);
