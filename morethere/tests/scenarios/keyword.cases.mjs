import fs from 'node:fs';
const K = [
  ['K01', 'Il titolo sale del +12,5% in un giorno', '+12,5%'], ['K02', 'Prezzo finale 1.250,50 € per il set', '1.250,50 €'],
  ['K03', 'Released on March 3, 2025 worldwide', 'March 3, 2025'], ['K04', '#design2026 — espone Patricia Urquiola', 'Patricia Urquiola'],
  ['K05', '176 likes, 12 comments', null], ['K06', 'Qualità del materiale: rovere'.normalize('NFD'), 'rovere'],
];
const HK = JSON.parse(fs.readFileSync(new URL('../fixtures/holdout/keyword.json', import.meta.url), 'utf8'));
export const KEYWORD_CASES = [...K, ...HK].map(([id, text, want]) => ({ id, title: text.slice(0, 40), run(M) {
  const r = M.keywordOf(text); const got = r ? r[1] : null; const intact = !r || r.join('') === text;
  return { pass: got === want && intact, observed: JSON.stringify(got) };
} }));
