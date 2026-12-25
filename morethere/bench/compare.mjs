// Same inputs, baseline (bench/baseline) vs current code. Prints one line per scenario: ID, before, after.
// Usage: TZ=Europe/Rome node bench/compare.mjs [todo|all]
const suites = [
  ['todo', () => import('../tests/scenarios/todo.cases.mjs').then(m => [...m.TODO_CASES, ...m.TODO_EDGES, ...m.TODO_EXTRA]), () => import('./baseline/lib/todo.js'), () => import('../src/lib/todo.js')],
];
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null;
const rows = []; let before = 0, after = 0, n = 0;
for (const [name, cases, base, cur] of suites) {
  if (only && only !== name) continue;
  const [C, B, N] = await Promise.all([cases(), base(), cur()]);
  for (const c of C) {
    const safe = E => { try { return c.run(E); } catch (e) { return { pass: false, observed: `errore: ${e.message.slice(0, 80)}` }; } };
    const b = safe(B), a = safe(N); n++; before += b.pass; after += a.pass;
    rows.push(`${c.id.padEnd(6)} ${b.pass ? 'ok ' : 'NO '} → ${a.pass ? 'ok ' : 'NO '} | prima: ${b.observed} | dopo: ${a.observed}`);
  }
}
console.log(rows.join('\n'));
console.log(`\nScenari superati: prima ${before}/${n}, dopo ${after}/${n}`);
