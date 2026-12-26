import test from 'node:test';
import assert from 'node:assert/strict';
import { topicsOf, subjectsOf } from '../src/lib/foryou.js';
import { gemCards, gemScore } from '../preview.mjs';

const now = Date.UTC(2026, 11, 25);
// Saved links (only public material counts for «Per te»: a link's title and its «In breve» lines).
let seq = 0; const it = (title, note = '', daysAgo = 1) => ({ title, note, url: `https://example.org/${++seq}`, created: now - daysAgo * 86400000 });

test('the subjects you keep saving come first, generic words never', () => {
  const items = [
    it('Rolex Daytona, il cronografo più amato', '• Il Rolex Daytona nasce nel 1963'),
    it('Rolex Submariner in acciaio'),
    it('Sport watches #rolex #jaegerlecoultre', '• Daytona and JLC in one frame'),
    it('Trattoria da Mario a Milano', '• Cucina: Lombarda'),
    it('Nvidia supera le attese', '• Nvidia annuncia nuovi chip', 3),
    it('Nvidia e la Sec', '', 2),
    it('Video su Instagram', '', 1),
  ];
  const t = topicsOf(items, { now }).map(x => x.topic.toLowerCase());
  assert.equal(t[0], 'rolex');
  assert.ok(t.includes('nvidia'));
  assert.ok(!t.some(x => /instagram|video|cucina/.test(x)));
});

test('no discoveries, no subjects', () => {
  assert.deepEqual(topicsOf([], { now }), []);
  assert.deepEqual(topicsOf([it('ok')], { now }), []);
});

test('a word that only opens a sentence, or a name saved once, is not a subject', () => {
  const t = topicsOf([it('Rolex Daytona'), it('Rolex Submariner'), it('Sport watches #rolex'), it('Hotel Lutetia Parigi'), it('Sport e salute')], { now }).map(x => x.topic);
  assert.deepEqual(t, ['Rolex']);
});

test('names inside a sentence and hashtags are subjects', () => {
  const s = [...subjectsOf('Una serata con Jensen Huang a San Francisco #watchfam').values()];
  assert.ok(s.includes('Jensen Huang'));
  assert.ok(s.includes('San Francisco'));
  assert.ok(s.includes('watchfam'));
});

test('typical places, not chains or landmarks: an osteria beats a famous restaurant and a chain', () => {
  const el = (name, tags = {}, d = 0) => ({ lat: 45.81 + d, lon: 9.08, tags: { amenity: 'restaurant', name, ...tags } });
  const cards = gemCards([
    el("McDonald's", { brand: "McDonald's", cuisine: 'burger' }),
    el('Ristorante Famoso', { wikidata: 'Q1', tourism: 'attraction', cuisine: 'italian' }),
    el('Osteria del Gallo', { cuisine: 'regional', website: 'https://osteriadelgallo.it', 'addr:street': 'Via Vitani', 'addr:housenumber': '16' }),
    el('Crotto dei Platani', { cuisine: 'lombard' }),
    el('Pizzeria Bella', { cuisine: 'pizza' }),
  ], 'Como', { lat: 45.81, lon: 9.08 });
  assert.deepEqual(cards.map(c => c.title), ['Osteria del Gallo', 'Crotto dei Platani']);
  assert.equal(cards[0].url, 'https://osteriadelgallo.it');
  assert.equal(cards[0].text, 'Osteria · cucina del territorio · Via Vitani 16');
  assert.match(cards[1].url, /google\.com\/maps\/search/);
  assert.ok(gemScore({ name: 'X', brand: 'Y' }) < 0);
});
