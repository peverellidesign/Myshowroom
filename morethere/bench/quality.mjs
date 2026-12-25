// Quality on the frozen holdout (tests/fixtures/holdout), before (bench/baseline) and after (src/lib).
// Usage: TZ=Europe/Rome node bench/quality.mjs
import fs from 'node:fs';
import { conv, todoState, civilIso, ME } from '../tests/scenarios/harness.mjs';

const read = f => JSON.parse(fs.readFileSync(new URL(`../tests/fixtures/holdout/${f}`, import.meta.url), 'utf8'));
const pct = x => (Number.isFinite(x) ? `${(x * 100).toFixed(0)}%` : 'n/d');
const f1 = (tp, fp, fn) => { const p = tp + fp ? tp / (tp + fp) : NaN; const r = tp + fn ? tp / (tp + fn) : NaN; return { p, r, f: p + r ? (2 * p * r) / (p + r) : NaN }; };

async function todo(T) {
  const H = read('todo.json'); const types = ['question', 'promise', 'plan']; const c = Object.fromEntries(types.map(t => [t, { tp: 0, fp: 0, fn: 0 }]));
  let wrongClose = 0, forgotten = 0, dates = 0, datesOk = 0;
  for (const h of H.cases) {
    const { tl, now } = conv(h.msgs, { start: H.start });
    const s = todoState(T, tl, ME, now);
    const got = { question: s.questions.length > 0, promise: s.promises.length > 0, plan: s.plans.length > 0 };
    for (const t of types) { const want = h.open.includes(t); if (want && got[t]) c[t].tp++; else if (!want && got[t]) c[t].fp++; else if (want && !got[t]) { c[t].fn++; if (t === 'question' || t === 'promise') wrongClose++; else forgotten++; } }
    if ('when' in h) { dates++; if ((s.plans[0]?.when ?? null) === h.when) datesOk++; }
  }
  return { per: Object.fromEntries(types.map(t => [t, f1(c[t].tp, c[t].fp, c[t].fn)])), wrongClose, forgotten, dates, datesOk, n: H.cases.length };
}
async function keyword(K) {
  const H = read('keyword.json'); let ok = 0;
  for (const [, text, want] of H) { const r = K.keywordOf(text); if ((r ? r[1] : null) === want && (!r || r.join('') === text)) ok++; }
  return { ok, n: H.length };
}
async function groups(G) {
  const H = read('groups.json'); const names = [...new Set(H.map(x => x[2]).filter(Boolean))]; const c = Object.fromEntries(names.map(n => [n, { tp: 0, fp: 0, fn: 0 }]));
  let abstainOk = 0, abstainWant = 0, ok = 0;
  for (const [, item, want] of H) {
    const got = G.groupOf(item)?.name ?? null; if (got === want) ok++;
    if (want === null) { abstainWant++; if (got === null) abstainOk++; }
    for (const n of names) { if (want === n && got === n) c[n].tp++; else if (got === n && want !== n) c[n].fp++; else if (want === n && got !== n) c[n].fn++; }
  }
  const fs1 = names.map(n => f1(c[n].tp, c[n].fp, c[n].fn).f).map(x => (Number.isFinite(x) ? x : 0));
  return { macroF1: fs1.reduce((a, b) => a + b, 0) / fs1.length, abstainOk, abstainWant, ok, n: H.length };
}

const out = {};
for (const [side, dir] of [['prima', './baseline/lib'], ['dopo', '../src/lib']]) {
  out[side] = { todo: await todo(await import(`${dir}/todo.js`)), keyword: await keyword(await import(`${dir}/keyword.js`)), groups: await groups(await import(`${dir}/groups.js`)) };
}
const row = (label, a, b) => console.log(`${label.padEnd(44)} ${String(a).padStart(10)} → ${String(b).padEnd(10)}`);
const P = out.prima, D = out.dopo;
console.log(`Insieme congelato: ${P.todo.n} conversazioni, ${P.keyword.n} frasi, ${P.groups.n} scoperte\n`);
for (const t of ['question', 'promise', 'plan']) row(`Da fare · ${t} · precisione / richiamo / F1`, `${pct(P.todo.per[t].p)}/${pct(P.todo.per[t].r)}/${pct(P.todo.per[t].f)}`, `${pct(D.todo.per[t].p)}/${pct(D.todo.per[t].r)}/${pct(D.todo.per[t].f)}`);
row('Da fare · chiusure sbagliate (domande, promesse)', P.todo.wrongClose, D.todo.wrongClose);
row('Da fare · appuntamenti dimenticati', P.todo.forgotten, D.todo.forgotten);
row('Da fare · date esatte', `${P.todo.datesOk}/${P.todo.dates}`, `${D.todo.datesOk}/${D.todo.dates}`);
row('Parole chiave · porzione esatta', `${P.keyword.ok}/${P.keyword.n}`, `${D.keyword.ok}/${D.keyword.n}`);
row('Raccolte · F1 macro per classe', pct(P.groups.macroF1), pct(D.groups.macroF1));
row('Raccolte · astensioni corrette', `${P.groups.abstainOk}/${P.groups.abstainWant}`, `${D.groups.abstainOk}/${D.groups.abstainWant}`);
row('Raccolte · esatte', `${P.groups.ok}/${P.groups.n}`, `${D.groups.ok}/${D.groups.n}`);
if (process.env.QUALITY_JSON) fs.writeFileSync(process.env.QUALITY_JSON, JSON.stringify(out, null, 1));
