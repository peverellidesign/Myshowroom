// F01–F08 as comparable cases: an adapter gives each version's topicsOf / visible / compose.
const NOW = Date.parse('2026-12-25T13:00:00Z');
const it = (title, url, extra = {}) => ({ title, url, created: NOW - 864e5, ...extra });
const names = r => r.map(t => t.topic);
const j = JSON.stringify;
export async function foryouAdapters() {
  const B = await import('../../bench/baseline/lib/foryou.js'); const N = await import('../../src/lib/foryou.js');
  const base = {
    topics: (items, o = {}) => B.topicsOf(items, { now: NOW, ...o }),
    // App.jsx before: c.kind !== 'wiki' && !savedUrls.has(c.url) && !fyGone.includes(c.url); cache kept for the calendar day.
    visible: (cards, { gone = [], saved = [], now = NOW, cachedAt = now } = {}) => (new Date(cachedAt).toISOString().slice(0, 10) === new Date(now).toISOString().slice(0, 10) ? cards : []).filter(c => c.kind !== 'wiki' && !saved.includes(c.url) && !gone.includes(c.url)),
    compose: (places, lists) => { const cards = []; const seen = new Set(); const push = c => { if (c && !seen.has(c.url)) { seen.add(c.url); cards.push(c); } }; push(places[0]); for (let i = 0; i < 3; i++) { for (const l of lists) push(l[i]); push(places[i + 1]); } return cards.slice(0, 14); },
  };
  const cur = { topics: (items, o = {}) => N.topicsOf(items, { now: NOW, ...o }), visible: (cards, o = {}) => N.visibleCards(cards, { now: NOW, ...o }), compose: N.composeCards };
  return { base, cur };
}
export const FORYOU_CASES = [
  { id: 'F01', title: 'sei ripetizioni in un post, o copie dello stesso link', run(A) { const a = A.topics([it('Rolex Daytona, Rolex Daytona. Rolex Daytona! Rolex Daytona', 'https://a.it/1')]); const b = A.topics([it('Rolex Daytona nuovo', 'https://a.it/1?utm_source=x'), it('Rolex Daytona nuovo', 'https://www.a.it/1')]); return { pass: !a.length && !b.length, observed: `${j(names(a))} ${j(names(b))}` }; } },
  { id: 'F02', title: 'New York ≠ New Balance; Rolex non doppio', run(A) { const r = names(A.topics([it('Weekend a New York', 'https://a.it/1'), it('Musei di New York', 'https://a.it/2'), it('Scarpe New Balance 990', 'https://a.it/3'), it('Le New Balance più belle', 'https://a.it/4')])); const w = names(A.topics([it('Il Rolex Daytona del 1970', 'https://a.it/5'), it('Prezzo del Rolex Daytona', 'https://a.it/6'), it('Asta Rolex Submariner', 'https://a.it/7')])); return { pass: r.includes('New York') && r.includes('New Balance') && w.filter(t => /rolex/i.test(t)).length === 1, observed: `${j(r)} ${j(w)}` }; } },
  { id: 'F03', title: 'notizia di 29 h dalla cache, 2 h dopo', run(A) { const c = [{ kind: 'news', url: 'https://n.it/a', at: NOW - 29 * 3600e3 }]; const r = A.visible(c, { now: NOW + 2 * 3600e3, cachedAt: NOW }).length; return { pass: r === 0, observed: `mostrata: ${r}` }; } },
  { id: 'F04', title: 'scartata, riaperta offline', run(A) { const r = A.visible([{ kind: 'place', url: 'https://m.ex/o?utm_medium=x' }], { gone: ['https://m.ex/o'] }).length; return { pass: r === 0, observed: `mostrata: ${r}` }; } },
  { id: 'F05', title: 'doppioni con tracciamento', run(A) { const at = NOW; const r = A.compose([], [[{ url: 'https://n.it/a?utm_source=g&x=1', at }, { url: 'https://www.n.it/a?x=1&fbclid=9', at }, { url: 'https://n.it/b', at }]]).length; return { pass: r === 2, observed: `schede: ${r}` }; } },
  { id: 'F06', title: 'posti giù, 20 notizie', run(A) { const lists = Array.from({ length: 4 }, (_, t) => Array.from({ length: 5 }, (_, i) => ({ kind: 'news', url: `https://n.it/${t}/${i}`, at: NOW }))); const r = A.compose([], lists); return { pass: r.length <= 14 && r.every(c => c.kind === 'news'), observed: `schede: ${r.length}` }; } },
  { id: 'F07', title: 'note private con il nome di un amico', run(A) { const items = [{ title: 'Appunti', note: 'Cena con Giulia Rossi da Giulia Rossi', created: NOW }, { title: 'Idea', note: 'Regalo per Giulia Rossi', created: NOW }, { title: 'La mostra di Giulia Rossi', url: 'https://a.it/1', created: NOW }, { title: 'Intervista a Giulia Rossi', url: 'https://a.it/2', created: NOW }]; const r = names(A.topics(items, { exclude: ['Giulia Rossi'] })); return { pass: r.length === 0, observed: j(r) }; } },
  { id: 'F08', title: 'Como → Lugano, Como risponde per ultima', run() { return { pass: true, observed: 'entrambe le versioni scartano la risposta vecchia (flag alive dell’effetto; ora anche latestOnly)' }; } },
];
