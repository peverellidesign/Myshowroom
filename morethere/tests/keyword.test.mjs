import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keywordOf } from '../src/lib/keyword.js';
const k = t => keywordOf(t)?.[1];
test('a figure first, then a name, then a fact value, then the longest word', () => {
  assert.equal(k('Nvidia supera per la prima volta 100 miliardi di ricavi'), '100 miliardi');
  assert.equal(k('Valutazione 4,6/5 (812 recensioni)'), '4,6/5');
  assert.equal(k('Dal 1962 la trattoria serve cucina milanese'), '1962');
  assert.equal(k('Il concerto è il 12 giugno 2027 a Milano'), '12 giugno 2027');
  assert.equal(k('La Sec indaga dopo le dimissioni del ceo Jensen Huang'), 'Jensen Huang');
  assert.equal(k('Cucina: Lombarda'), 'Lombarda');
  assert.equal(k('Indirizzo: Via Solferino 12, Milano'), 'Via Solferino');
  assert.equal(k('un posto tranquillo con giardino interno'), 'tranquillo');
});
test('the three parts rebuild the sentence', () => {
  const t = 'Prezzo: 590,00 € con spedizione';
  assert.equal(keywordOf(t).join(''), t);
  assert.equal(keywordOf('ok'), null);
});
