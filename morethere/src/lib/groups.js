// "Raccoglili in una raccolta": what kind of thing a discovery is (a hotel,
// a restaurant, a recipe…), by our own word lists — no AI.
//
// Finer than the themes in interests.js: two hotels and two restaurants are
// both "travel and food", but they go in two different collections.

const fold = s => ` ${String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’&]/g, ' ').replace(/[^a-z0-9.]+/g, ' ')} `;

// name: the collection; one/many: how to say it in a sentence ("2 hotel").
// words: stems in title, note or link; hosts: sites that only hold that kind.
export const GROUPS = [
  { name: 'Hotel', one: 'hotel', many: 'hotel', words: [' hotel', ' relais', ' resort', ' b b ', ' bnb', ' bed and breakfast', ' agriturismo', ' locanda', ' albergo', ' alberghi', ' boutique hotel', ' suite', ' ostello', ' glamping'], hosts: ['booking.com', 'hotels.com', 'expedia.', 'trivago.', 'mrandmrssmith.com', 'designhotels.com', 'slh.com', 'relaischateaux.com'] },
  { name: 'Case vacanza', one: 'casa vacanza', many: 'case vacanza', words: [' casa vacanz', ' case vacanz', ' villa in affitto', ' appartamento vacanz', ' appartament', ' apartment', ' intero alloggio', ' alloggio intero', ' bilocale', ' trilocale', ' monolocale', ' cucina privata', ' casa intera', ' intera casa', ' loft ', ' intero ', ' intera '], hosts: ['airbnb.', 'vrbo.com', 'plumguide.com'] },
  { name: 'Ristoranti', one: 'ristorante', many: 'ristoranti', words: [' ristorant', ' trattoria', ' osteria', ' pizzeria', ' bistrot', ' bistro ', ' sushi', ' enoteca', ' braceria', ' stellato', ' michelin', ' tavola', ' menu ', ' prenota', ' un tavolo', ' tavolo per', ' degustazione'], hosts: ['thefork.', 'tripadvisor.', 'gamberorosso.it', 'guide.michelin.com', 'opentable.'] },
  { name: 'Bar e caffè', one: 'bar', many: 'bar', words: [' cocktail', ' caffetteria', ' pasticceria', ' gelateria', ' cocktail bar', ' wine bar', ' aperitiv', ' rooftop', ' speakeasy'] },
  { name: 'Ricette', one: 'ricetta', many: 'ricette', words: [' ricett', ' recipe', ' ingredienti', ' come preparare', ' come si fa', ' impasto', ' al forno'], hosts: ['giallozafferano.it', 'cucchiaio.it', 'cookist.', 'nytcooking', 'cooking.nytimes.com', 'allrecipes.com'] },
  { name: 'Musei e mostre', one: 'mostra', many: 'musei e mostre', words: [' museo', ' musei', ' mostra', ' mostre', ' galleria', ' esposizione', ' biennale', ' fondazione', ' pinacoteca'] },
  { name: 'Spiagge', one: 'spiaggia', many: 'spiagge', words: [' spiaggia', ' spiagge', ' beach', ' caletta', ' cala ', ' lido '] },
  { name: 'Libri', one: 'libro', many: 'libri', words: [' libro', ' libri', ' romanzo', ' saggio', ' scrittore', ' scrittrice', ' book '], hosts: ['goodreads.com', 'feltrinelli', 'ibs.it', 'mondadoristore.it', 'adelphi.it', 'einaudi.it'] },
  { name: 'Film e serie', one: 'film', many: 'film e serie', words: [' film', ' serie tv', ' trailer', ' regista', ' stagione ', ' netflix', ' cinema'], hosts: ['imdb.com', 'letterboxd.com', 'mymovies.it', 'netflix.com', 'primevideo.com'] },
  { name: 'Musica', one: 'brano', many: 'brani', words: [' album', ' canzone', ' brano', ' concerto', ' playlist', ' vinile', ' live at'], hosts: ['spotify.com', 'music.apple.com', 'soundcloud.com', 'bandcamp.com'] },
  { name: 'Arredamento', one: 'pezzo d’arredo', many: 'pezzi d’arredo', words: [' divan', ' poltron', ' lampad', ' sedia', ' sedie', ' tavolo', ' mobili', ' arred', ' tappet', ' libreria', ' cassettiera'], hosts: ['cassina.com', 'flexform.it', 'vitra.com', 'ikea.com', 'hay.dk', 'b-b.it'] },
  { name: 'Abbigliamento', one: 'capo', many: 'capi', words: [' giacca', ' cappotto', ' camicia', ' maglion', ' pantalon', ' scarpe', ' sneaker', ' mocassin', ' borsa ', ' abito', ' vestito', ' jeans', ' felpa'], hosts: ['zalando.', 'mytheresa.com', 'farfetch.com', 'ssense.com', 'yoox.com', 'zara.com', 'cos.com'] },
  { name: 'Allenamento', one: 'allenamento', many: 'allenamenti', words: [' allenament', ' workout', ' esercizi', ' palestra', ' yoga', ' pilates', ' corsa ', ' running'] },
];

const hostOf = u => { try { return new URL(u).hostname.replace(/^(www|m)\./, ''); } catch { return ''; } };
const pathOf = u => { try { return decodeURIComponent(new URL(u).pathname); } catch { return ''; } };

// A site counts only as the link's own host (booking.com, www.booking.com, m.booking.com), never inside a path.
const onHost = (host, h) => (h.endsWith('.') ? host.startsWith(h) || host.includes(`.${h}`) : host === h || host.endsWith(`.${h}`));

/**
 * Every group with its evidence: words in title, note and link path (1 each), the link's site (+2, a strong hint
 * but not a verdict: a whole apartment on a hotel portal is a holiday home). Sorted, best first; ties by name.
 */
export function groupScores(item) {
  const host = item.url ? hostOf(item.url) : '';
  const t = fold(`${item.title} ${item.note || ''} ${item.url ? pathOf(item.url) : ''}`);
  return GROUPS.map(g => { const words = g.words.filter(w => t.includes(w)); const site = !!host && !!g.hosts?.some(h => onHost(host, h)); return { g, score: words.length + (site ? 2 : 0), words, site }; })
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score || (a.g.name < b.g.name ? -1 : 1));
}

/** The group a discovery belongs to, or null when nothing fits or two groups are equally likely (it abstains). */
export function groupOf(item) {
  const [a, b] = groupScores(item);
  if (!a) return null;
  if (b && b.score === a.score) return null;
  return a.g;
}

/** A name for a handful of discoveries picked together: the group most of them
 *  share, else the theme label most of them share, else ''. */
export function nameFor(list, themeLabelOf = () => '') {
  if (!list.length) return '';
  const tally = new Map();
  for (const i of list) { const g = groupOf(i); if (g) tally.set(g.name, (tally.get(g.name) || 0) + 1); }
  const [top] = [...tally.entries()].sort((a, b) => b[1] - a[1]);
  if (top && top[1] * 2 >= list.length) return top[0];
  const themes = new Map();
  for (const i of list) { const l = themeLabelOf(i); if (l) themes.set(l, (themes.get(l) || 0) + 1); }
  const [tt] = [...themes.entries()].sort((a, b) => b[1] - a[1]);
  return tt && tt[1] * 2 >= list.length ? tt[0] : '';
}

/**
 * The one suggestion worth showing: two or more discoveries of the same kind
 * still loose ("Idee" or no collection), whose kind has no collection holding
 * them yet. The biggest group wins.
 * @returns {{ name, phrase, items }} or null
 */
export function suggestGroup(items, { loose = i => !i.collection || i.collection === 'Idee', dismissed = [] } = {}) {
  const by = new Map(); const seen = new Set();
  const copyKey = i => (i.url ? String(i.url).replace(/[?#].*$/, '').replace(/^https?:\/\/(www\.|m\.)?/, '').replace(/\/$/, '').toLowerCase() : '') || fold(i.title).trim();
  for (const i of items) {
    if (!loose(i)) continue;
    // Copies (same link without tracking, or same title) count once.
    const k = copyKey(i); const kt = 't:' + fold(i.title).trim(); if (seen.has(k) || seen.has(kt)) continue; seen.add(k); seen.add(kt);
    const g = groupOf(i);
    if (!g || dismissed.includes(g.name)) continue;
    if (!by.has(g.name)) by.set(g.name, { g, items: [] });
    by.get(g.name).items.push(i);
  }
  const best = [...by.values()].filter(x => x.items.length >= 2).sort((a, b) => b.items.length - a.items.length)[0];
  if (!best) return null;
  const n = best.items.length;
  return { name: best.g.name, phrase: `${n} ${n === 1 ? best.g.one : best.g.many}`, items: best.items };
}
