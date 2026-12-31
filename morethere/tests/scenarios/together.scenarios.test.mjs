// «Andiamoci insieme»: the invitation, the answer, the moves the map suggests, any city of the world.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { inviteText, inviteCity, invitesIn } from '../../src/lib/together.js';
import { nextMoves, buildAtlas, blankCity } from '../../src/lib/atlas.js';
import { citiesLike, countryOf } from '../../src/lib/world.js';
import { makeChatMemo, KEEP, todoRows, groupTodos } from '../../src/lib/todo.js';

const T0 = Date.UTC(2026, 11, 30, 10); const H = 3600e3, D = 24 * H; let n = 0;
const msg = (from, body, h = 0, more = {}) => ({ kind: 'msg', from, at: new Date(T0 + h * H).toISOString(), m: { id: more.id || `m${++n}`, body, created_at: new Date(T0 + h * H).toISOString(), ...more } });
const NOW = T0 + 2 * D; const read = (tl, o = {}) => invitesIn(tl, { now: NOW, ...o });

test('A01 our own words are read back, whatever the city', () => {
  for (const c of ['Lisbona', 'Aprica', 'Il Cairo', 'Monticello', 'New York']) assert.equal(inviteCity(inviteText(c)), c, inviteText(c));
  assert.equal(inviteCity('Vieni con me a Lisbona?'), 'Lisbona'); assert.equal(inviteCity('Ti va, andiamo a Kyoto a maggio?'), 'Kyoto');
});
test('A02 a question about a trip of theirs, a statement or a refusal is not an invitation', () => {
  for (const t of ['Vai a Lisbona?', 'Sei stato a Lisbona?', 'Andiamo a Lisbona', 'Non andiamo a Lisbona insieme?', 'Hai visto Milano ieri?', 'Andiamo al cinema?', '']) assert.equal(inviteCity(t), '', t);
});
test('A03 yes, no, maybe', () => {
  const ask = () => msg('me', 'Andiamo a Lisbona insieme?', 0, { id: 'q' });
  assert.equal(read([ask()])[0].state, 'open');
  assert.deepEqual(read([ask(), msg('leo', 'Sì, volentieri!', 1, { id: 'a' })]).map(v => [v.city, v.state, v.by, v.anchor]), [['Lisbona', 'yes', 'leo', 'a']]);
  assert.equal(read([ask(), msg('leo', 'No, questa volta no', 1)])[0].state, 'no'); assert.equal(read([ask(), msg('leo', 'Forse, ti dico', 1)])[0].state, 'open');
  assert.equal(read([ask(), msg('leo', 'Ci sto!', 1)])[0].state, 'yes'); assert.equal(read([ask(), msg('leo', 'Questa volta non posso', 1)])[0].state, 'no');
});
test('A04 a yes to something else is not a yes to the trip', () => {
  const tl = [msg('me', 'Andiamo a Lisbona insieme?', 0, { id: 'q' }), msg('me', 'Hai già cenato?', 1, { id: 'z' }), msg('leo', 'Sì', 2)];
  assert.equal(read(tl)[0].state, 'open'); assert.equal(read([...tl, msg('leo', 'Sì!', 3, { reply_to: 'q' })])[0].state, 'yes');
  assert.equal(read([msg('me', 'Andiamo a Lisbona insieme?'), msg('me', 'Sì dai', 1)])[0].state, 'open', 'your own yes is not theirs');
});
test('A05 a reaction answers too, a laugh does not', () => {
  const tl = [msg('me', 'Andiamo a Lisbona insieme?', 0, { id: 'q' })];
  assert.equal(read(tl, { reacts: [{ direct_id: 'q', user_id: 'leo', emoji: '👍' }] })[0].state, 'yes'); assert.equal(read(tl, { reacts: [{ direct_id: 'q', user_id: 'leo', emoji: '😂' }] })[0].state, 'open');
  assert.equal(read(tl, { reacts: [{ direct_id: 'q', user_id: 'me', emoji: '❤️' }] })[0].state, 'open');
});
test('A06 called off, asked again, forwarded, too old', () => {
  const ask = (h, id) => msg('me', 'Andiamo a Lisbona insieme?', h, { id });
  assert.equal(read([ask(0, 'q'), msg('leo', 'Sì!', 1), msg('leo', 'Mi spiace, dobbiamo annullare', 5)])[0].state, 'no');
  const two = read([ask(0, 'q'), msg('leo', 'No dai', 1), ask(20, 'q2'), msg('leo', 'Va bene, sì', 21)]); assert.equal(two.length, 1); assert.equal(two[0].state, 'yes');
  assert.equal(read([msg('me', 'Andiamo a Lisbona insieme?', 0, { forwarded: true })]).length, 0); assert.equal(read([ask(0, 'q')], { now: T0 + 90 * D }).length, 0);
});

const leo = { id: 'leo', first_name: 'Leo' }, edo = { id: 'edo', first_name: 'Edo' };
const it = (title, o = {}) => ({ id: `i${++n}`, title, category: 'Luoghi', created: T0, ...o });
test('A07 the moves under the globe: a reason in words, no more than three, none where a space exists', () => {
  const atlas = buildAtlas({ items: [it('Cervejaria Ramiro, Lisbona'), it('Museo del Prado, Madrid'), it('Osteria uno, Milano'), it('Osteria due, Milano'), it('Osteria tre, Milano')], friends: [{ p: leo, items: [it('Cervejaria Ramiro, Lisbona')] }],
    memories: [{ key: 't1', kind: 'trip', city: 'Monticello', title: 'andiamo a Monticello', at: T0, from: 'edo', withP: edo }], where: [] });
  const l = nextMoves(atlas, { now: NOW }); assert.deepEqual(l.map(x => [x.city, x.kind, x.act]), [['Lisbona', 'both', 'go'], ['Monticello', 'talk', 'go'], ['Milano', 'mine', 'go']]);
  assert.equal(l[0].line, '«Cervejaria Ramiro» piace a te e a Leo'); assert.equal(l[1].line, 'Ne avete parlato tu e Edo'); assert.deepEqual(l[1].to, ['edo']);
  assert.deepEqual(nextMoves(atlas, { now: NOW, spaces: [{ name: 'Lisbona a maggio' }] }).map(x => x.city), ['Monticello', 'Milano']); assert.deepEqual(nextMoves(atlas, { now: T0 + 60 * D }).map(x => x.city), ['Lisbona', 'Milano']);
});
test('A08 where you are comes first; where a friend is has its own card already', () => {
  const atlas = buildAtlas({ items: [it('Osteria uno, Milano')], friends: [{ p: leo, items: [it('Museo A, Kyoto'), it('Museo B, Kyoto'), it('Museo C, Kyoto'), it('Bar D, Oslo'), it('Bar E, Oslo'), it('Bar F, Oslo')] }], memories: [], where: [{ id: 'me', p: { id: 'me' }, me: true, place: 'Milano', mode: 'here' }, { id: 'leo', p: leo, place: 'Oslo', mode: 'here' }] });
  assert.deepEqual(nextMoves(atlas, { now: NOW }).map(x => [x.city, x.line]), [['Milano', 'Un posto ti aspetta'], ['Kyoto', 'Leo ha 3 posti da farti vedere']]); assert.deepEqual(nextMoves([]), []);
});
test('A09 any city opens, even an empty one', () => {
  assert.deepEqual(citiesLike('vien'), ['Vienna']); assert.deepEqual(citiesLike('v'), []); assert.ok(!citiesLike('vien', { not: ['Vienna'] }).length); assert.equal(citiesLike('york')[0], 'New York'); assert.ok(citiesLike('ba').length <= 6);
  const e = blankCity('Vienna'); assert.equal(e.key, 'vienna'); assert.equal(e.n, 0);
});
test('A10 countries that light up: inland, on the coast, on an island, at sea', () => {
  const c = JSON.parse(fs.readFileSync(new URL('../../src/lib/countries110m.json', import.meta.url)));
  for (const [ll, want] of [[[9.19, 45.46], 'Italy'], [[-9.14, 38.72], 'Portugal'], [[12.33, 45.44], 'Italy'], [[-74.01, 40.71], 'United States of America'], [[135.77, 35.01], 'Japan'], [[16.37, 48.21], 'Austria'], [[-30, 40], '']]) assert.equal(countryOf(ll, c), want, String(ll));
});
test('A11 «Da fare» keeps a promise two weeks and a question a month', () => {
  const memo = makeChatMemo(); const late = d => T0 + d * D; const rows = (tl, now) => groupTodos(todoRows({ analysis: memo('leo', tl, 'me', now, KEEP), person: leo, name: 'Leo', now }), {}, now, KEEP.rowDays);
  const promise = [msg('leo', 'Mi mandi il contratto?'), msg('me', 'Sì, te lo mando domani', 1)]; assert.equal(rows(promise, late(9)).length, 1); assert.equal(rows(promise, late(16)).length, 0);
  const q = [msg('leo', 'A che ora parti?')]; assert.equal(rows(q, late(25))[0].kind, 'reply'); assert.equal(rows(q, late(32)).length, 0);
  assert.equal(rows([msg('leo', 'Cena il 20 febbraio alle 20?'), msg('me', 'Sì!', 1)], late(45))[0]?.kind, 'date', 'a dated plan stays until its day');
});
