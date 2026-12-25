// «Per te»: the subjects you keep saving, read from your discoveries without AI.
// A subject is a proper name (brand, person, place) or a hashtag that comes back
// across several saves; recent saves weigh more. Returns the strongest few.
const STOP = new Set(('il lo la i gli le un uno una di a da in con su per tra fra e o ma che chi non più come dove quando cosa questo questa quello quella mio tuo suo nostro loro the a an of and or to in on for with at by from is are was this that these those my your our new best top how why what who when where your nel nella nei negli delle dei degli della dello alla allo alle agli sul sulla sui come ecco tutto tutti oggi ieri domani ' +
  'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre january february march april may june july august september october november december ' +
  'lunedì martedì mercoledì giovedì venerdì sabato domenica monday tuesday wednesday thursday friday saturday sunday ' +
  'instagram tiktok youtube facebook google pinterest reddit twitter linkedin whatsapp spotify amazon wikipedia apple maps www com it http https video foto reel post story stories likes comments commenti temi cucina indirizzo prezzo voto orari sito home pagina').split(/\s+/));
// Ordinary nouns that open titles: never a subject on their own.
const COMMON = new Set(('sport watch watches video foto photo ricetta ricette recipe hotel albergo casa home viaggio viaggi travel design moda fashion arte art musica music cibo food news notizie guida guide idee idea ideas regalo regali gift gifts libro libri book books film serie show mostra evento eventi concerto ristorante bar caffè cafe pizza vino wine birra beer orologio orologi auto car moto bici bike scarpe shoes borsa bag tecnologia tech scienza salute health fitness yoga mercato mercati economia finanza politica storia cultura natura mare montagna città city weekend vacanza vacanze offerta offerte nuovo nuova nuovi nuove primo prima migliori migliore best top tutto tutti cosa come perché quando dove ecco questo questa').split(/\s+/));
const NAME_RE = /(?:^|[\s(«"“'’-])((?:[A-ZÀ-Ý][\p{L}\p{N}&'’.-]{1,24})(?:\s+(?:di|de|del|della|da|von|van|&)?\s*[A-ZÀ-Ý][\p{L}\p{N}&'’.-]{1,24}){0,2})/gu;
const TAG_RE = /#([\p{L}\p{N}_]{3,30})/gu;
const clean = s => s.replace(/[.'’-]+$/g, '').trim();
const key = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function subjectsOf(text) {
  const out = new Map();
  const t = String(text || '');
  for (const sentence of t.split(/(?<=[.!?\n•])\s+/)) {
    for (const m of sentence.matchAll(NAME_RE)) {
      const name = clean(m[1]);
      const words = name.split(/\s+/);
      // A lone capitalised word opening a sentence is just grammar («Sport watches»), unless it is an acronym.
      const atStart = sentence.slice(0, m.index + m[0].indexOf(m[1])).trim() === '';
      if (atStart && words.length === 1 && COMMON.has(key(name))) continue;
      // The first word of a sentence is capitalised anyway: keep it only if it is a name elsewhere too (handled by counting).
      if (words.every(w => STOP.has(key(w)))) continue;
      const trimmed = words.filter((w, i) => !(i === 0 && STOP.has(key(w)))).join(' ');
      if (trimmed.length < 3 || /^\d/.test(trimmed)) continue;
      out.set(key(trimmed), trimmed);
      // «Rolex Daytona», «Rolex Submariner»: the brand alone is a subject too.
      const head = trimmed.split(/\s+/);
      if (head.length > 1 && head[0].length >= 4 && !STOP.has(key(head[0]))) out.set(key(head[0]), head[0]);
    }
  }
  for (const m of t.matchAll(TAG_RE)) { const k = key(m[1]); if (!STOP.has(k) && !/^\d+$/.test(k)) out.set(k, m[1]); }
  return out;
}

export function topicsOf(items, { now = Date.now(), max = 4 } = {}) {
  const score = new Map(); const label = new Map(); const count = new Map();
  for (const i of items || []) {
    const age = Math.max(0, (now - (i.created || now)) / 86400000);
    const w = 1 / (1 + age / 30); // a month-old save counts half
    const seen = subjectsOf(`${i.title || ''}\n${String(i.note || '').split('\n').filter(l => l.startsWith('• ')).slice(0, 3).join('\n')}`);
    for (const [k, v] of seen) {
      score.set(k, (score.get(k) || 0) + w);
      count.set(k, (count.get(k) || 0) + 1);
      if (!label.has(k) || /[A-Z]/.test(v[0])) label.set(k, v);
    }
  }
  // A longer name that contains a shorter one ("Rolex Daytona" vs "Rolex"): the stronger one stays.
  return [...score.entries()]
    .filter(([k]) => (count.get(k) || 0) >= 2) // one save is a coincidence, two are an interest
    .sort((a, b) => b[1] - a[1] || (count.get(b[0]) - count.get(a[0])))
    .filter(([k], idx, arr) => !arr.slice(0, idx).some(([p]) => p.includes(k) || k.includes(p)))
    .slice(0, max)
    .map(([k]) => ({ topic: label.get(k), n: count.get(k) }));
}
