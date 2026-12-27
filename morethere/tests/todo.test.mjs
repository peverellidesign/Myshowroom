// «Da fare»: every open question, plan, discovery and trip, and nothing that isn't.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isQuestion, isPlan, sinceMyLast, openQuestion, latestPlan, groupTodos } from '../src/lib/todo.js';

const ME = 'me', BOB = 'bob';
const now = Date.parse('2026-12-21T12:00:00Z');
const at = h => new Date(now - h * 3600e3).toISOString();
const msg = (from, body, h) => ({ kind: 'msg', from, at: at(h), m: { body } });

test('questions, with or without the question mark', () => {
  for (const t of ['Ci sei stasera?', 'fammi sapere', 'Che ne dici di sabato', 'ci stai per la cena', 'Mi fai sapere quando arrivi', 'confermi tu']) assert.ok(isQuestion(t), t);
  for (const t of ['Ok perfetto', 'Arrivo alle otto', 'Grazie mille!', 'domani lavoro', '']) assert.ok(!isQuestion(t), t);
});

test('plans need a time, a date, or a meeting word next to the day', () => {
  for (const t of ['Ci vediamo alle otto', 'domani cena da me', 'sabato aperitivo?', 'il 12/1 concerto', 'Venerdì alle 21:30 al solito posto', 'prenoto per giovedì', '3 gennaio parto']) assert.ok(isPlan(t), t);
  for (const t of ['oggi sono stanco', 'domani lavoro tutto il giorno', 'che giornata oggi', 'Bella foto', 'ottimo']) assert.ok(!isPlan(t), t);
});

test('a question stays open until you answer, even if more messages follow', () => {
  const tl = [msg(ME, 'ciao', 5), msg(BOB, 'Vieni sabato?', 4), msg(BOB, 'tanto per sapere', 3), msg(BOB, 'ok a dopo', 2)];
  assert.equal(openQuestion(tl, ME).m.body, 'Vieni sabato?');
  assert.equal(sinceMyLast(tl, ME).length, 3);
  tl.push(msg(ME, 'Sì, ci sono', 1));
  assert.equal(openQuestion(tl, ME), null, 'answered');
  assert.equal(sinceMyLast(tl, ME).length, 0);
});

test('the latest open question wins, and a discovery after it does not hide it', () => {
  const tl = [msg(BOB, 'Dove andiamo?', 4), msg(BOB, 'Ti piace il sushi?', 3), { kind: 'disc', from: BOB, at: at(2), t: {} }];
  assert.equal(openQuestion(tl, ME).m.body, 'Ti piace il sushi?');
});

test('plans from the last four days only, by either of you', () => {
  assert.equal(latestPlan([msg(ME, 'ci vediamo domani alle 8', 10)], now).m.body, 'ci vediamo domani alle 8');
  assert.equal(latestPlan([msg(BOB, 'cena sabato', 24 * 5)], now), null, 'too old');
  assert.equal(latestPlan([msg(BOB, 'oggi piove', 1)], now), null, 'not a plan');
});

test('ticked rows stay away until something new happens', () => {
  const p = { id: BOB };
  const row = { key: 'qbob', p, pri: 4, at: at(1) };
  assert.equal(groupTodos([row], { qbob: { sig: row.at } }, now).length, 0, 'ticked');
  assert.equal(groupTodos([{ ...row, at: at(0.5) }], { qbob: { sig: row.at } }, now).length, 1, 'a newer message brings it back');
});

test('stale rows drop after ten days, unless they must be kept (a trip, an unanswered ask)', () => {
  const p = { id: BOB };
  assert.equal(groupTodos([{ key: 'n', p, pri: 3, at: at(24 * 11) }], {}, now).length, 0);
  assert.equal(groupTodos([{ key: 'g', p, pri: 2, at: at(24 * 20), keep: true }], {}, now).length, 1);
  assert.equal(groupTodos([{ key: 'bday', p, pri: 4, at: '' }], {}, now).length, 1, 'no date: never stale');
});

test('one row per person or space; the most urgent leads, the rest ride along', () => {
  const bob = { id: BOB }, ann = { id: 'ann' }, w = { id: 'w1' };
  const list = groupTodos([
    { key: 'n-bob', p: bob, pri: 3, at: at(1) }, { key: 'q-bob', p: bob, pri: 4.5, at: at(2) },
    { key: 'n-ann', p: ann, pri: 3, at: at(3) }, { key: 'w1', space: w, pri: 3.8, at: at(4) },
  ], {}, now);
  assert.deepEqual(list.map(x => x.key), ['q-bob', 'w1', 'n-ann']);
  assert.deepEqual(list[0].more.map(x => x.key), ['n-bob']);
});

import { analyzeChat, whenOf, whenLabel, isCancel, isPromise, openPromise } from '../src/lib/todo.js';
const local = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi);

test('when: the day and the time a plan means, from the day it was written', () => {
  const wed = local(2026, 12, 23, 10); // Wednesday
  const W = t => whenOf(t, wed);
  assert.deepEqual(W('domani alle 8 cena?').date, local(2026, 12, 24, 20), 'a dinner at 8 is in the evening');
  assert.deepEqual(W('Ci vediamo venerdì alle 21:30').date, local(2026, 12, 25, 21, 30));
  assert.deepEqual(W('il 28/12 concerto').date, local(2026, 12, 28));
  assert.deepEqual(W('3 gennaio parto').date, local(2027, 1, 3), 'next year');
  assert.deepEqual(W('oggi alle tre caffè').date, local(2026, 12, 23, 15));
  assert.deepEqual(W('domani alle 9 di mattina colazione').date, local(2026, 12, 24, 9));
  assert.deepEqual(W('mercoledì aperitivo').date, local(2026, 12, 30), 'the same weekday is next week');
  assert.deepEqual(whenOf('ci vediamo alle otto', local(2026, 12, 23, 14)).date, local(2026, 12, 23, 20), 'a bare time is the next one');
  assert.equal(W('bella foto'), null);
  assert.equal(whenLabel(W('domani alle 8 cena?'), wed), 'Domani alle 20:00');
  assert.equal(whenLabel(W('oggi alle tre caffè'), wed), 'Oggi alle 15:00');
  assert.match(whenLabel(W('il 28/12 concerto'), wed), /^Lun 28 dic$/);
});

test('a plan goes away when its day is over or it is called off', () => {
  const t0 = local(2026, 12, 21, 10); const m = (from, body, d) => ({ kind: 'msg', from, at: new Date(t0.getTime() + d * 864e5).toISOString(), m: { body } });
  const tl = [m(BOB, 'Domani cena da me alle 20?', 0)];
  assert.ok(latestPlan(tl, local(2026, 12, 22, 12).getTime()).when, 'ahead: it shows, with its date');
  assert.equal(latestPlan(tl, local(2026, 12, 23, 9).getTime()), null, 'the day after: gone');
  const off = [...tl, m(ME, 'Scusa non riesco, facciamo un\'altra volta', 0.1)];
  assert.equal(latestPlan(off, local(2026, 12, 21, 18).getTime()), null, 'called off');
  for (const t of ['salta tutto', 'annulliamo', 'rimandiamo a settimana prossima', 'non riesco stasera']) assert.ok(isCancel(t), t);
  assert.ok(!isCancel('ci sono!'));
});

test('a link is not a question nor a plan', () => {
  assert.ok(!isQuestion('guarda qui https://maps.google.com/?q=Cova'));
  assert.ok(!isPlan('https://site.com/eventi/domani-alle-8'));
});

test('promises stay until you keep them', () => {
  const t0 = Date.parse('2026-12-21T10:00:00Z'); const m = (from, body, h, extra = {}) => ({ kind: 'msg', from, at: new Date(t0 + h * 3600e3).toISOString(), m: { body, ...extra } });
  for (const t of ['ok ti mando il link', 'te lo giro stasera', 'ti faccio sapere domani', 'prenoto io', 'ci penso io']) assert.ok(isPromise(t), t);
  for (const t of ['mandami il link', 'grazie', 'ti voglio bene']) assert.ok(!isPromise(t), t);
  const now = t0 + 5 * 3600e3;
  assert.equal(openPromise([m(BOB, 'mi mandi il posto?', 0), m(ME, 'sì ti mando il link dopo', 1)], ME, now).m.body, 'sì ti mando il link dopo');
  assert.equal(openPromise([m(ME, 'ti mando il link', 1), m(ME, 'https://x.it', 2)], ME, now), null, 'kept: a link');
  assert.equal(openPromise([m(ME, 'ti mando la foto', 1), m(ME, '', 2, { media_path: 'a.jpg' })], ME, now), null, 'kept: a photo');
  assert.equal(openPromise([m(ME, 'ti mando il link', 1), { kind: 'disc', from: ME, at: new Date(t0 + 2 * 3600e3).toISOString() }], ME, now), null, 'kept: a discovery');
  // Before: the friend's thanks closed the promise. Now only a receipt does («ricevuto»), or your follow-up; the old rule stays behind an option.
  assert.equal(openPromise([m(ME, 'ti faccio sapere', 1), m(BOB, 'perfetto grazie', 2)], ME, now, 3, { legacyThanks: true }), null, 'legacy: the friend thanked you');
  assert.ok(openPromise([m(ME, 'ti faccio sapere', 1), m(BOB, 'perfetto grazie', 2)], ME, now), 'thanks for a promise do not keep it');
  assert.equal(openPromise([m(ME, 'ti faccio sapere', 1), m(ME, 'allora confermo per sabato', 2)], ME, now), null, 'you let them know');
  assert.equal(openPromise([m(ME, 'ti mando il link', 1)], ME, t0 + 4 * 864e5), null, 'too old');
});

test('«Rispondi» on a question answers it; putting it off, or a forwarded message, does not', () => {
  const now = new Date('2026-12-27T10:00:00Z').getTime(); const at = m => new Date(now - m * 60e3).toISOString();
  const chat = (body, extra = {}) => analyzeChat([
    { kind: 'msg', from: 'b', at: at(30), m: { id: 'q', body: 'Hai visto la mostra di Triennale? È aperta fino a gennaio' } },
    { kind: 'msg', from: 'me', at: at(20), m: { id: 'r', body, ...extra } }], 'me', { now });
  assert.equal(chat('Ci andiamo insieme!', { reply_to: 'q' }).questions.length, 0);
  assert.equal(chat('Dopo ti dico', { reply_to: 'q' }).questions.length, 1);
  assert.equal(chat('Quale mostra?', { reply_to: 'q' }).questions.length, 1);
  // Someone else's words: no question, no promise, no plan.
  const f = analyzeChat([{ kind: 'msg', from: 'b', at: at(9), m: { id: 'a', body: 'Mi mandi il preventivo?', forwarded: true } }, { kind: 'msg', from: 'me', at: at(8), m: { id: 'c', body: 'Domani ti mando le foto', forwarded: true } }, { kind: 'msg', from: 'b', at: at(7), m: { id: 'd', body: 'Ci vediamo domani alle 20', forwarded: true } }], 'me', { now });
  assert.deepEqual([f.questions.length, f.promises.length, f.plans.length], [0, 0, 0]);
});
