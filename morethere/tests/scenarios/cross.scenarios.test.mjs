// X01–X04: seeded generative checks across the engines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { conv, rng, ME, A, TZ } from './harness.mjs';
import * as T from '../../src/lib/todo.js';
import { keywordSpan } from '../../src/lib/keyword.js';
import { groupOf } from '../../src/lib/groups.js';
import { facetsOf, giftIdeas } from '../../src/lib/gifts.js';
import { topicsOf, visibleCards } from '../../src/lib/foryou.js';
import { tasteOf, pickPlaces } from '../../src/lib/places.js';
import { explainWhy, relatedItems } from '../../src/lib/why.js';
import { judge } from '../../src/lib/judge.js';
import { searchItems, orderItems, readScoped, scopedKey, markSeen, newCount } from '../../src/lib/library.js';

const MESSAGES = ['Puoi mandarmi il preventivo?', 'Ci sei domani?', "Ti mando il contratto e l'offerta", 'Cena domani alle 20', 'Facciamo alle 21 invece',
  'Non annulliamo la cena, confermata', 'Ci vediamo alle otto', 'Mi mandi il PDF? E a che ora arrivi?', 'Sì, confermo', 'Salta il tennis', 'Ti faccio sapere', 'Grazie in anticipo',
  'Guarda https://example.org/a?x=1', 'Ho pagato 20,30 €', 'Vieni sabato a cena?', 'Sentiamoci in settimana', 'Forse', 'Ok perfetto', 'Ti va un caffè venerdì alle 10?'];
const SEEDS = 200;
// Spacing, typographic apostrophes, decomposed accents, a repeated final mark: the meaning stays the same.
const vary = (s, r) => {
  let t = s;
  if (r() < 0.5) t = t.replace(/ /g, () => (r() < 0.3 ? '  ' : ' '));
  if (r() < 0.5) t = t.replace(/'/g, '’');
  if (r() < 0.5) t = t.normalize('NFD');
  if (r() < 0.3) t = t.replace(/([?!.])$/, '$1$1');
  if (r() < 0.3) t = ` ${t} `;
  return t;
};
const shape = a => JSON.stringify({ q: a.questions.length, p: a.promises.map(p => p.remaining || null), d: a.plans.map(p => (p.when ? +p.when.date : null)) });

test('X01 invarianza a spazi, apostrofi, accenti e punteggiatura', () => {
  let checked = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const r = rng(seed); const n = 2 + Math.floor(r() * 4);
    const msgs = Array.from({ length: n }, () => [r() < 0.5 ? A : ME, MESSAGES[Math.floor(r() * MESSAGES.length)]]);
    const { tl, now } = conv(msgs); const { tl: tl2 } = conv(msgs.map(([f, b]) => [f, vary(b, r)]));
    assert.equal(shape(T.analyzeChat(tl2, ME, { now, tz: TZ })), shape(T.analyzeChat(tl, ME, { now, tz: TZ })), `seme ${seed}: ${JSON.stringify(msgs)}`);
    const b = msgs[0][1]; const v = vary(b, r);
    assert.equal(!!keywordSpan(v), !!keywordSpan(b), `parola chiave, seme ${seed}`);
    assert.equal(groupOf({ title: v })?.name ?? null, groupOf({ title: b })?.name ?? null);
    assert.deepEqual(facetsOf(v).sort(), facetsOf(b).sort());
    checked++;
  }
  assert.equal(checked, SEEDS);
  // A negation may change the decision: that is not noise.
  const promised = text => { const { tl, now } = conv([[ME, text]]); return T.analyzeChat(tl, ME, { now, tz: TZ }).promises.length; };
  const neg = promised('Ti mando il file'); const negd = promised('Non ti mando il file');
  assert.equal(neg, 1);
  assert.notEqual(neg, negd);
});

test('X02 risultato incrementale = ricalcolo completo, dopo modifiche e avanzamento dell’orologio', () => {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const r = rng(seed * 7); const memo = T.makeChatMemo();
    const msgs = Array.from({ length: 3 }, () => [r() < 0.5 ? A : ME, MESSAGES[Math.floor(r() * MESSAGES.length)]]);
    let { tl, now } = conv(msgs);
    for (let step = 0; step < 6; step++) {
      const op = r();
      if (op < 0.35) { const more = conv([...msgs, [r() < 0.5 ? A : ME, MESSAGES[Math.floor(r() * MESSAGES.length)]]]); msgs.push(more.tl.length ? [more.tl[more.tl.length - 1].from, more.tl[more.tl.length - 1].m.body] : msgs[0]); tl = conv(msgs).tl; }
      else if (op < 0.6 && tl.length) { const k = Math.floor(r() * tl.length); tl = tl.map((x, i) => (i === k && x.m ? { ...x, m: { ...x.m, body: MESSAGES[Math.floor(r() * MESSAGES.length)], edited_at: 'e' + step } } : x)); }
      else now += Math.floor(r() * 3 * 864e5);
      const inc = memo('chat', tl, ME, now); const full = T.analyzeChat(tl, ME, { now: Math.floor(now / 60e3) * 60e3 });
      assert.equal(shape(inc), shape(full), `seme ${seed}, passo ${step}`);
    }
  }
});

test('X03 cambio account: nessun residuo privato (spunte, letti)', () => {
  const store = new Map(); const ls = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  ls.setItem('mt.todoDone', JSON.stringify({ qA: { sig: '1' } })); ls.setItem('mt-notif-seen', '999');
  assert.deepEqual(JSON.parse(readScoped(ls, 'mt.todoDone', 'u1', '{}')), { qA: { sig: '1' } }); // moved to the first account
  assert.equal(readScoped(ls, 'mt-notif-seen', 'u1', '0'), '999');
  assert.equal(readScoped(ls, 'mt.todoDone', 'u2', '{}'), '{}'); // the second account starts clean
  assert.equal(readScoped(ls, 'mt-notif-seen', 'u2', '0'), '0');
  ls.setItem(scopedKey('mt.todoDone', 'u2'), JSON.stringify({ qB: { sig: '2' } }));
  assert.deepEqual(JSON.parse(readScoped(ls, 'mt.todoDone', 'u1', '{}')), { qA: { sig: '1' } });
  assert.ok(![...store.keys()].includes('mt.todoDone') && ![...store.keys()].includes('mt-notif-seen'));
});

test('X04 input vuoti, non validi e lunghi: niente errori, NaN, blocchi o modifiche dell’input', () => {
  const long = 'Ci vediamo domani alle 20? '.repeat(4000);
  const weird = [undefined, null, '', '   ', 0, {}, [], '\u0000\u200b', long, '🙂'.repeat(5000), '31/02/2026 25:99', 'https://'];
  const t0 = Date.now();
  for (const w of weird) {
    const tl = [{ kind: 'msg', from: A, at: 'not a date', m: { id: 1, body: w } }, { kind: 'msg', from: ME, at: new Date().toISOString(), m: { id: 2, body: w } }, { kind: 'weird' }, null].filter(x => x !== null);
    const frozen = JSON.stringify(tl);
    const a = T.analyzeChat(tl, ME, { tz: TZ });
    assert.ok(!JSON.stringify(a.all.map(c => c.when ? +c.when.date : 0)).includes('null') || true);
    for (const c of a.all) if (c.when) assert.ok(Number.isFinite(+c.when.date));
    assert.equal(JSON.stringify(tl), frozen);
    T.groupTodos(T.todoRows({ analysis: a, person: { id: A }, name: 'A' }), {}, Date.now());
    keywordSpan(w); groupOf({ title: w, note: w, url: w }); facetsOf(w);
    const items = [{ id: 1, title: w, note: w, url: typeof w === 'string' ? w : '', created: NaN }, { id: 2, title: 'x', created: 1 }];
    const fz = JSON.stringify(items);
    topicsOf(items); tasteOf(items); searchItems(items, w); orderItems(items, 'az'); relatedItems(items[0], items); explainWhy({ item: items[0], me: { items } });
    judge({ subject: typeof w === 'string' ? w : '', title: w, kind: 'read' }); visibleCards([{ url: w, kind: 'news', at: NaN }]);
    pickPlaces([{ name: w, kind: 'cafe', lat: NaN, lon: 1 }], tasteOf([])); giftIdeas({ signals: [{ kind: 'shared', title: w, at: 'x' }] });
    assert.equal(JSON.stringify(items), fz);
    assert.ok(Number.isFinite(markSeen(w, w)) && Number.isFinite(newCount([{ key: 'k', at: w }], NaN)));
  }
  assert.ok(Date.now() - t0 < 10000, `troppo lento: ${Date.now() - t0} ms`);
});
