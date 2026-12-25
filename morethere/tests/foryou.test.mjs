import test from 'node:test';
import assert from 'node:assert/strict';
import { topicsOf, subjectsOf } from '../src/lib/foryou.js';
import { parseNewsRss, wikiCards } from '../preview.mjs';

const now = Date.UTC(2026, 11, 25);
const it = (title, note = '', daysAgo = 1) => ({ title, note, created: now - daysAgo * 86400000 });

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

test('news RSS becomes clean cards without the source in the title', () => {
  const xml = '<rss><channel><item><title>Rolex, nuovo Daytona - Il Sole 24 ORE</title><link>https://news.google.com/rss/articles/abc</link><pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate><source url="https://www.ilsole24ore.com">Il Sole 24 ORE</source></item></channel></rss>';
  const [c] = parseNewsRss(xml);
  assert.equal(c.title, 'Rolex, nuovo Daytona');
  assert.equal(c.source, 'Il Sole 24 ORE');
  assert.equal(c.kind, 'news');
});

test('wikipedia "more like" skips the subject itself and lists', () => {
  const j = { query: { pages: { 1: { index: 1, title: 'Rolex', extract: 'Rolex è un\'azienda svizzera di orologi di lusso fondata nel 1905.' }, 2: { index: 2, title: 'Omega (azienda)', fullurl: 'https://it.wikipedia.org/wiki/Omega', extract: 'Omega è un produttore svizzero di orologi con sede a Bienne. Altro testo.', thumbnail: { source: 'https://upload.wikimedia.org/o.jpg' } }, 3: { index: 3, title: 'Lista di orologi', extract: 'Una lista lunga abbastanza da passare il filtro dei quaranta caratteri.' } } } };
  const cards = wikiCards(j, 'Rolex');
  assert.equal(cards.length, 1);
  assert.equal(cards[0].title, 'Omega (azienda)');
  assert.equal(cards[0].text, 'Omega è un produttore svizzero di orologi con sede a Bienne.');
  assert.equal(cards[0].image, 'https://upload.wikimedia.org/o.jpg');
});
