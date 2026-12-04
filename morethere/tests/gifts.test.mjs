// The gift engine: coherent, varied ideas that connect what a friend loves, each with its why.
import test from 'node:test';
import assert from 'node:assert/strict';
import { giftIdeas, facetsOf, buildProfile } from '../src/lib/gifts.js';

const NOW = Date.parse('2026-12-04T12:00:00Z');
const daysAgo = d => new Date(NOW - d * 864e5).toISOString();

test('facets: places, cuisines, passions and themes from plain Italian', () => {
  const f = facetsOf('Omakase a Tokyo e una degustazione di sake, poi la mostra di Hokusai al museo');
  for (const x of ['place:Tokyo', 'cuisine:giapponese', 'theme:art', 'theme:food']) assert.ok(f.includes(x), x);
  assert.deepEqual(facetsOf('Una giornata qualunque'), []);
  assert.ok(facetsOf('Weekend sul Lago di Como').includes('place:Lago di Como'));
  assert.ok(!facetsOf('Weekend sul Lago di Como').includes('place:Como'));
});

test('a trip ahead, a taste and a passion meet in one surprising idea, with the reasons', () => {
  const signals = [
    { kind: 'ask', title: 'Tokyo ad aprile', place: 'Tokyo', at: daysAgo(3) },
    { kind: 'react', react: 'fame', emoji: '🤤', title: 'Il miglior ramen di Milano', at: daysAgo(10) },
    { kind: 'shared', title: 'Sushi fatto in casa: la ricetta', at: daysAgo(40) },
    { kind: 'shared', title: 'Mostra di Hokusai al museo', at: daysAgo(20) },
  ];
  const ideas = giftIdeas({ signals, now: NOW });
  const top = ideas.slice(0, 3).map(i => i.title);
  assert.ok(top.some(t => /omakase a Tokyo/i.test(t)), `omakase in Tokyo among the first: ${top}`);
  const omakase = ideas.find(i => /omakase a Tokyo/i.test(i.title));
  assert.ok(omakase.surprise, 'connects two different signals');
  assert.match(omakase.why, /consigli per Tokyo/);
  assert.match(omakase.why, /ramen|Sushi/);
  assert.ok(ideas.some(i => /mostra a Tokyo/i.test(i.title)), 'art meets the trip too');
});

test('a 👎 takes a passion away', () => {
  const signals = [
    { kind: 'shared', title: 'Degustazione in cantina nelle Langhe', at: daysAgo(30) },
    { kind: 'react', react: 'no', emoji: '👎', title: 'Corso da sommelier', at: daysAgo(2) },
    { kind: 'react', react: 'no', emoji: '👎', title: 'Enoteca storica', at: daysAgo(2) },
    { kind: 'react', react: 'adoro', emoji: '😍', title: 'Rifugio in quota sulle Dolomiti', at: daysAgo(5) },
  ];
  const ideas = giftIdeas({ signals, now: NOW });
  assert.ok(!ideas.some(i => i.needs.includes('cuisine:vino')), ideas.map(i => i.title).join(' | '));
  assert.ok(ideas.some(i => i.needs.includes('act:trekking')));
});

test('varied: not every idea about the same thing', () => {
  const signals = [
    ...['Pizza a Napoli', 'La pizza di Franco Pepe', 'Pizzeria in centro', 'Pizza al taglio'].map((t, k) => ({ kind: 'shared', title: t, at: daysAgo(k) })),
    { kind: 'shared', title: 'Concerto jazz al Blue Note', at: daysAgo(4) },
    { kind: 'profile', text: 'Travel · Design', at: daysAgo(100) },
  ];
  const ideas = giftIdeas({ signals, now: NOW });
  const pizza = ideas.filter(i => i.needs.includes('cuisine:pizza')).length;
  assert.ok(pizza <= 2, `at most two about pizza, got ${pizza}`);
  assert.ok(ideas.some(i => i.needs.some(f => f === 'act:musica')), 'the concert shows up too');
});

test('your own discoveries become ideas when they meet two of their passions', () => {
  const signals = [
    { kind: 'ask', title: 'Firenze a maggio', place: 'Firenze', at: daysAgo(2) },
    { kind: 'shared', title: 'La gelateria più antica', at: daysAgo(15) },
  ];
  const mine = [
    { id: 'a', title: 'Gelateria dei Neri, Firenze' },
    { id: 'b', title: 'Report trimestrale' },
  ];
  const ideas = giftIdeas({ signals, mine, now: NOW });
  const it = ideas.find(i => i.item?.id === 'a');
  assert.ok(it, ideas.map(i => i.title).join(' | '));
  assert.match(it.why, /Firenze/);
  assert.ok(!ideas.some(i => i.item?.id === 'b'));
  // Something they already have or wish for is never suggested.
  const again = giftIdeas({ signals, mine, exclude: ['Gelateria dei Neri, Firenze'], now: NOW });
  assert.ok(!again.some(i => i.item?.id === 'a'));
});

test('old signals fade, a trip still ahead does not', () => {
  const p = buildProfile([
    { kind: 'shared', title: 'Surf a Lisbona', at: daysAgo(600) },
    { kind: 'ask', title: 'Kyoto', place: 'Kyoto', at: daysAgo(40) },
  ], NOW);
  assert.ok((p.w['place:Kyoto'] || 0) > (p.w['act:surf'] || 0));
});

test('nothing to go on: no ideas rather than random ones', () => {
  assert.deepEqual(giftIdeas({ signals: [], now: NOW }), []);
  assert.deepEqual(giftIdeas({ signals: [{ kind: 'shared', title: 'Appunti sparsi', at: daysAgo(1) }], now: NOW }), []);
});

test('an idea that only repeats one of their wishes is left out', () => {
  const signals = [
    { kind: 'wish', title: 'Una moka di design', at: daysAgo(20) },
    { kind: 'shared', title: 'Torrefazione specialty', at: daysAgo(5) },
    { kind: 'shared', title: 'La lampada Arco: storia di un design', at: daysAgo(12) },
  ];
  const ideas = giftIdeas({ signals, exclude: ['Una moka di design'], now: NOW });
  assert.ok(!ideas.some(i => /caffettiera di design|moka di design/i.test(i.title)), ideas.map(i => i.title).join(' | '));
  assert.equal(new Set(ideas.map(i => i.title)).size, ideas.length, 'no repeated titles');
});

test('a word out of context does not make a facet, and a discovery must be about it in its title', () => {
  // A real case: an article about a cat "tipico della sua razza" became a food idea.
  const cat = { id: 'cat', title: 'Il destino Jax, il gatto Bengala comprato per la sua bellezza e abbandonato a sei mesi perché troppo vivace', note: '• Ma dietro l’aspetto irresistibile di Jax si nascondeva un carattere vivace, tipico della sua razza' };
  assert.deepEqual(facetsOf(`${cat.title} ${cat.note}`), []);
  assert.ok(facetsOf('Una trattoria tipica a Bologna').includes('cuisine:tradizionale'));
  assert.ok(facetsOf('La cucina tipica della nonna').includes('cuisine:tradizionale'));
  const signals = [
    { kind: 'react', react: 'fame', emoji: '🤤', title: 'Osteria con cucina tradizionale', at: daysAgo(3) },
    { kind: 'shared', title: 'Trattoria storica in centro', at: daysAgo(9) },
  ];
  const sneaky = { id: 'x', title: 'Report trimestrale', note: '• La sera una cena in trattoria' };
  const ideas = giftIdeas({ signals, mine: [cat, sneaky], now: NOW });
  assert.ok(!ideas.some(i => i.item), ideas.map(i => i.title).join(' | '));
});
