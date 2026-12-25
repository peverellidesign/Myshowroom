// R01–R06 + frozen holdout HR01–HR16: which collection a discovery belongs to (groups.js).
import fs from 'node:fs';
const j = JSON.stringify;
const name = (G, it) => G.groupOf(it)?.name ?? null;
const HR = JSON.parse(fs.readFileSync(new URL('../fixtures/holdout/groups.json', import.meta.url), 'utf8'));
export const GROUPS_CASES = [
  { id: 'R01', title: 'ricetta della pizza → Ricette', run(G) { const r = name(G, { title: 'Pizza in teglia fatta in casa: la ricetta', note: '• Ingredienti: farina, lievito\n• Impasto a lunga lievitazione' }); return { pass: r === 'Ricette', observed: r }; } },
  { id: 'R02', title: 'pizzeria a Napoli con indirizzo, menu, prenota → Ristoranti', run(G) { const r = name(G, { title: 'Pizzeria Da Michele, Napoli', note: '• Indirizzo: Via Sersale 1, Napoli\n• Menu: margherita e marinara\n• Prenota un tavolo' }); return { pass: r === 'Ristoranti', observed: r }; } },
  { id: 'R03', title: 'intero appartamento su un portale di hotel → Case vacanza', run(G) { const r = name(G, { title: 'Appartamento intero a Lisbona, 2 camere e cucina', url: 'https://www.booking.com/apartments/pt/alfama-flat.html' }); return { pass: r === 'Case vacanza', observed: r }; } },
  { id: 'R04', title: 'booking.com solo nel percorso di un altro sito → non Hotel', run(G) { const r = name(G, { title: 'Come risparmiare sulle prenotazioni', url: 'https://blog.example.com/guida/booking.com-trucchi' }); return { pass: r !== 'Hotel', observed: r }; } },
  { id: 'R05', title: 'doppioni o già raccolti → nessun suggerimento; due distinti liberi → uno', run(G) { const a = { id: 1, title: 'Trattoria da Pino, Milano', url: 'https://t.it/pino' }; const dup = { id: 2, title: 'Trattoria da Pino, Milano', url: 'https://www.t.it/pino?utm_source=ig' }; const kept = { id: 3, title: 'Osteria del Treno', collection: 'Milano' }; const s1 = G.suggestGroup([a, dup, kept]); const s2 = G.suggestGroup([a, { id: 4, title: 'Osteria del Treno, menu' }]); return { pass: s1 === null && s2?.items.length === 2, observed: `${s1 ? s1.phrase : 'nessuno'} | ${s2 ? s2.phrase : 'nessuno'}` }; } },
  { id: 'R06', title: 'museo debole = libro debole → astensione', run(G) { const r = name(G, { title: 'Un libro sul museo' }); return { pass: r === null, observed: r }; } },
  ...HR.map(([id, item, want]) => ({ id, title: item.title.slice(0, 40), run(G) { const r = name(G, item); return { pass: r === want, observed: r }; } })),
];
