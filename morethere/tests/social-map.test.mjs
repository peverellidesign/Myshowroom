// The map between people: crossings, what friends have just added, the picture of your map, the words under a sent link.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildAtlas, crossingLine, freshIn, nextMoves } from '../src/lib/atlas.js';
import { factsLine, mapFacts } from '../src/lib/mapCard.js';
import { placeLinkPage } from '../links.mjs';

const NOW = Date.parse('2027-01-01T10:00:00'); const DAY = 864e5; const at = (place, mode = 'here', starts_on = null) => ({ place, mode, starts_on });
const say = (me, w) => crossingLine(me, w, { day: d => d.slice(5), now: NOW });

test('two ways that cross are said, and only those', () => {
  assert.equal(say(at('Milano'), at('Milano, Italia')), 'È dove sei tu, adesso');
  assert.equal(say(at('Milano'), at('Lisbona')), ''); assert.equal(say(null, at('Milano')), ''); assert.equal(say(at('Milano'), null), '');
  assert.equal(say(at('Milano'), at('milano', 'going', '2027-01-04')), 'Arriva dove sei tu il 01-04');
  assert.equal(say(at('Milano'), at('Milano', 'going')), 'Sta arrivando dove sei tu'); assert.equal(say(at('Milano'), at('Milano', 'going', '2026-12-30')), 'Sta arrivando dove sei tu');
  assert.equal(say(at('Lisbona', 'going', '2027-02-01'), at('Lisbona')), 'È già dove stai andando tu');
  assert.equal(say(at('Lisbona', 'going', '2027-02-01'), at('Lisbona', 'going', '2027-02-03')), 'Negli stessi giorni, nello stesso posto');
  assert.equal(say(at('Lisbona', 'going', '2027-02-01'), at('Lisbona', 'going', '2027-03-20')), 'Va dove vai tu, dal 03-20'); assert.equal(say(at('Lisbona', 'going'), at('Lisbona', 'going')), 'Va dove vai tu');
});
test('a friend’s new place is new once, and never the ones from before you had the map', () => {
  const marco = { id: 'm', first_name: 'Marco' }, sara = { id: 's', first_name: 'Sara' }; const place = (title, days) => ({ title, category: 'Luoghi', town: 'Bellano, Lecco', created: NOW - days * DAY });
  const build = (friends, items = []) => buildAtlas({ items, friends }); const two = build([{ p: marco, items: [place('Crotto', 1), place('Vecchio molo', 9)] }]); const [e] = two;
  assert.deepEqual(freshIn(e, { base: NOW - 5 * DAY }, NOW), { n: 1, who: [marco] }); assert.equal(freshIn(e, { base: NOW }, NOW), null); assert.equal(freshIn(e, {}, NOW), null, 'the first time nothing is new');
  assert.equal(freshIn(e, { base: NOW - 30 * DAY, [e.key]: NOW - 1000 }, NOW), null, 'seen'); assert.equal(freshIn(e, { base: 1 }, NOW + 40 * DAY), null, 'old news is no news');
  assert.equal(freshIn(build([], [place('Mio', 1)])[0], { base: 1 }, NOW), null, 'yours is not news to you');
  const moves = l => nextMoves(l, { now: NOW, seen: { base: NOW - 15 * DAY } }).filter(m => m.kind === 'new').map(m => m.line);
  assert.deepEqual(moves(two), ['2 posti nuovi di Marco']); assert.deepEqual(moves(build([{ p: marco, items: [place('Crotto', 1)] }, { p: sara, items: [place('Spiaggia', 2)] }])), ['2 posti nuovi di Marco e Sara']);
  assert.ok(!nextMoves(two, { now: NOW }).some(m => m.kind === 'new'), 'without a memory of what you have seen, nothing is called new');
});
test('the picture counts towns and countries, and turns the globe to where they are', () => {
  const lands = JSON.parse(readFileSync(new URL('../src/lib/countries110m.json', import.meta.url), 'utf8'));
  const f = mapFacts([{ lat: 45.46, lng: 9.19 }, { lat: 46.01, lng: 9.28 }, { lat: 38.72, lng: -9.14 }], lands); assert.equal(f.towns, 3); assert.equal(f.lands.length, 2); assert.deepEqual(factsLine(f), ['3 luoghi', '2 nazioni']);
  assert.ok(f.center[0] > 0 && f.center[0] < 9 && f.center[1] > 35 && f.center[1] <= 38); assert.deepEqual(factsLine(mapFacts([{ lat: 45.46, lng: 9.19 }], lands)), ['1 luogo', '1 nazione']);
  const far = mapFacts([{ lat: 35.0, lng: 179 }, { lat: 35, lng: -179 }], lands); assert.ok(Math.abs(Math.abs(far.center[0]) - 180) < 1, 'across the date line, not on the other side of the world');
});
test('the words under a sent link are the real ones, escaped, and the usual page when nothing answers', async () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); const say2 = (v, ok = true) => placeLinkPage(html, 'a'.repeat(24), { get: async () => ({ ok, json: async () => v }) });
  const page = await say2({ city: 'Lisbona', owner: 'Anna', places: [{}, {}, {}] }); assert.match(page, /<meta property="og:title" content="Lisbona: 3 posti di Anna"/); assert.match(page, /<title>Lisbona: 3 posti di Anna<\/title>/); assert.match(page, /\/p\/a{24}"/);
  const bad = await say2({ city: '"><script>x', owner: '$1<b>', places: [{}] }); assert.ok(!bad.includes('<script>x') && !bad.includes('<b>')); assert.match(bad, /un posto di \$1/);
  assert.equal(await say2(null), html); assert.equal(await say2({ city: 'Lisbona', places: [] }), html); assert.equal(await say2({}, false), html); assert.equal(await placeLinkPage(html, 'x', { get: async () => { throw new Error('down'); } }), html);
});
