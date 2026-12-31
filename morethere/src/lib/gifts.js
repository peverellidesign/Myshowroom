// morethere gift engine — our own rules, no AI.
//
// 1. Facets. Every signal about a friend (a place they asked advice for, a sticker on one of
//    your discoveries, what they save and share, their wishes, how they describe themselves)
//    is read for facets: places, cuisines, passions and the app's themes.
// 2. Profile. Each facet gets a weight: how strong the signal is (a trip they are planning
//    counts more than a link they saved), how recent it is, and how many different signals
//    point to it. A 👎 or 🤔 takes weight away.
// 3. Ideas. A catalogue of gift concepts, written by us, each tied to one facet or to two.
//    Two facets that rarely meet (a city they are going to and the cuisine they love, design
//    and coffee) make the ideas that surprise: they connect dots the friend never connected
//    out loud. An idea only counts when every facet it needs is really in the profile.
//    Your own discoveries are candidates too, when they meet two of their facets.
// 4. Choice. Ideas are scored, then picked one by one so that the list stays varied: an idea
//    that repeats a facet already chosen loses weight. Each idea keeps the evidence behind it,
//    so the app can say why in the friend's own terms.

const STOP = new Set(['della', 'delle', 'dello', 'degli', 'nella', 'nelle', 'nello', 'sulla', 'sulle', 'questa', 'questo', 'quella', 'quello', 'come', 'dove', 'anche', 'tutto', 'tutti', 'sono']);
const fold = s => ` ${String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;

// ---- Lexicons -------------------------------------------------------------------------------
const PLACES = [
  // Italy
  ['milano', 'Milano'], ['roma', 'Roma'], ['firenze', 'Firenze'], ['venezia', 'Venezia'], ['napoli', 'Napoli'], ['torino', 'Torino'],
  ['bologna', 'Bologna'], ['genova', 'Genova'], ['palermo', 'Palermo'], ['bari', 'Bari'], ['verona', 'Verona'], ['bergamo', 'Bergamo'],
  ['lecce', 'Lecce'], ['siena', 'Siena'], ['pisa', 'Pisa'], ['lucca', 'Lucca'], ['parma', 'Parma'], ['modena', 'Modena'], ['trieste', 'Trieste'],
  ['cagliari', 'Cagliari'], ['catania', 'Catania'], ['matera', 'Matera'], ['amalfi', 'Amalfi'], ['positano', 'Positano'], ['capri', 'Capri'],
  ['portofino', 'Portofino'], ['cinque terre', 'Cinque Terre'], ['sardegna', 'Sardegna'], ['sicilia', 'Sicilia'], ['puglia', 'Puglia'],
  ['toscana', 'Toscana'], ['liguria', 'Liguria'], ['langhe', 'Langhe'], ['dolomiti', 'Dolomiti'], ['lago di como', 'Lago di Como'],
  ['como', 'Como'], ['lago di garda', 'Lago di Garda'], ['salento', 'Salento'], ['costiera amalfitana', 'Costiera Amalfitana'],
  // World
  ['parigi', 'Parigi'], ['paris', 'Parigi'], ['londra', 'Londra'], ['london', 'Londra'], ['barcellona', 'Barcellona'], ['barcelona', 'Barcellona'],
  ['madrid', 'Madrid'], ['lisbona', 'Lisbona'], ['lisbon', 'Lisbona'], ['porto', 'Porto'], ['berlino', 'Berlino'], ['berlin', 'Berlino'],
  ['amsterdam', 'Amsterdam'], ['vienna', 'Vienna'], ['praga', 'Praga'], ['copenaghen', 'Copenaghen'], ['copenhagen', 'Copenaghen'],
  ['stoccolma', 'Stoccolma'], ['atene', 'Atene'], ['istanbul', 'Istanbul'], ['new york', 'New York'], ['nyc', 'New York'],
  ['tokyo', 'Tokyo'], ['kyoto', 'Kyoto'], ['osaka', 'Osaka'], ['giappone', 'Giappone'], ['japan', 'Giappone'], ['seoul', 'Seoul'],
  ['bangkok', 'Bangkok'], ['bali', 'Bali'], ['marrakech', 'Marrakech'], ['los angeles', 'Los Angeles'], ['san francisco', 'San Francisco'],
  ['dubai', 'Dubai'], ['islanda', 'Islanda'], ['norvegia', 'Norvegia'], ['grecia', 'Grecia'], ['spagna', 'Spagna'], ['francia', 'Francia'],
  ['portogallo', 'Portogallo'], ['messico', 'Messico'], ['provenza', 'Provenza'], ['mykonos', 'Mykonos'], ['santorini', 'Santorini'],
];
const CUISINES = {
  giapponese: [' sushi', ' ramen', ' giappones', ' omakase', ' izakaya', ' sake '],
  vino: [' vino', ' vini ', ' cantin', ' enotec', ' degustazion', ' wine', ' barolo', ' champagne', ' franciacorta', ' sommelier'],
  caffe: [' caffe', ' espresso', ' coffee', ' torrefazion', ' moka', ' specialty'],
  gelato: [' gelat'],
  pizza: [' pizza', ' pizzeri'],
  cocktail: [' cocktail', ' mixolog', ' negroni', ' spritz', ' speakeasy'],
  dolci: [' pasticceri', '~ dolci', '~ torta', ' croissant', ' brioche', ' cannol'],
  tradizionale: [' trattori', ' osteri', '~ tipic', '~ tradizional', '~ nonna'],
  pesce: ['~ pesce', ' crudo', ' ostric', ' frutti di mare', ' seafood'],
  birra: [' birra', ' birre ', ' birrifici', ' craft beer', ' ipa '],
  cioccolato: [' cioccolat', ' cacao'],
  pasta: [' pasta fresca', ' tortellin', ' tagliatell', ' carbonara', ' cacio e pepe'],
};
const ACTIVITIES = {
  corsa: [' corsa', ' running', ' maratona', ' mezza maratona', ' runner'],
  yoga: [' yoga', ' pilates', ' meditazion'],
  sci: ['~ sci ', ' sciare', ' skipass', '~ neve', ' snowboard'],
  surf: [' surf', ' kitesurf', ' windsurf'],
  trekking: [' trekking', ' escursion', ' rifugi', ' sentier', ' hiking', ' montagna'],
  bici: [' bici', ' ciclism', ' gravel', ' bike'],
  fotografia: [' fotograf', ' leica', ' fujifilm', ' rullino', ' analogic', ' polaroid'],
  cucinare: [' ricett', ' cucinare', '~ impasto', ' lievito madre', '~ coltell'],
  lettura: [' libro', ' libri', ' romanzo', '~ lettura', ' librer', '~ saggio', '~ autore', ' scrittric', ' scrittore'],
  musica: [' concert', ' musica', ' vinile', ' vinili', '~ festival', '~ album', ' jazz', ' dj '],
  cinema: [' cinema', '~ film', ' regista'],
  teatro: [' teatro', '~ opera ', ' balletto', '~ scala '],
  piante: [' piante', '~ pianta', ' giardin', '~ fiori', '~ orto '],
  benessere: [' terme', ' spa ', ' benessere', ' massagg', ' sauna'],
  ceramica: [' ceramic', ' tornio', ' argilla', ' terracott', ' azulejo', ' porcellan'],
};
const ACT_LABEL = { ceramica: 'la ceramica', corsa: 'la corsa', yoga: 'lo yoga', sci: 'lo sci', surf: 'il surf', trekking: 'la montagna', bici: 'la bici', fotografia: 'la fotografia', cucinare: 'cucinare', lettura: 'leggere', musica: 'la musica', cinema: 'il cinema', teatro: 'il teatro', piante: 'le piante', benessere: 'il benessere' };
const CUI_LABEL = { giapponese: 'la cucina giapponese', vino: 'il vino', caffe: 'il caffè', gelato: 'il gelato', pizza: 'la pizza', cocktail: 'i cocktail', dolci: 'i dolci', tradizionale: 'la cucina di tradizione', pesce: 'il pesce', birra: 'la birra', cioccolato: 'il cioccolato', pasta: 'la pasta fatta in casa' };
const THEME_LABEL = { economy: 'l’economia', tech: 'la tecnologia', sport: 'lo sport', design: 'il design', travel: 'i viaggi', food: 'il buon cibo', art: 'l’arte', fashion: 'la moda', world: 'l’attualità' };
// Crude theme words, so the engine stands on its own (the app's richer themes are merged in).
const THEMES = {
  design: [' design', ' architett', ' arred', ' interni', ' mobili', ' lampad'],
  travel: [' viaggi', ' hotel', ' volo ', ' weekend', ' itinerari', ' vacanz'],
  food: [' ristorant', ' cucina', ' chef', ' cena ', ' pranzo', ' mangiare'],
  art: [' mostra', ' museo', ' musei', ' galleri', ' artista', ' pittur', ' biennale'],
  sport: [' partita', ' stadio', ' calcio', ' tennis', ' basket', ' formula 1'],
  tech: [' tecnolog', ' gadget', ' app ', ' cuffie', ' smartphone'],
  fashion: [' moda', ' vintage', ' sneaker', ' borsa', ' abito'],
  economy: [' economi', ' finanz', ' borsa ', ' investiment', ' mercati '],
  world: [' politica', ' geopolitic', ' attualita', ' elezion'],
};

// A weak word ("tipico", "torta", "film") counts only when the same text clearly speaks of that
// world: "un carattere tipico della sua razza" is not food, "una trattoria tipica" is.
const CONTEXT = {
  cuisine: [' ristorant', ' trattori', ' osteri', ' cucina', ' piatt', ' ricett', ' mangi', ' cena', ' pranzo', ' menu', ' chef', ' assaggi', ' gust'],
  act: [' sport', ' allena', ' lezion', ' corso', ' biglietti', ' spettacol', ' sala ', ' stagione', ' montagna', ' pista', ' leggere', ' casa ', ' terrazz', ' balcon'],
};
const matches = (t, ws, ctx) => { const strong = ws.filter(w => w[0] !== '~'); const weak = ws.filter(w => w[0] === '~').map(w => w.slice(1)); return strong.some(w => t.includes(w)) || (weak.some(w => t.includes(w)) && ctx.some(c => t.includes(c))); };

/** Facets in a text: place:X, cuisine:x, act:x, theme:x. */
export function facetsOf(text, extraThemes = []) {
  const t = fold(text); const out = new Set();
  for (const [w, name] of PLACES) if (t.includes(` ${w} `)) out.add(`place:${name}`);
  if (out.has('place:Lago di Como')) out.delete('place:Como');
  for (const [k, ws] of Object.entries(CUISINES)) if (matches(t, ws, CONTEXT.cuisine)) out.add(`cuisine:${k}`);
  for (const [k, ws] of Object.entries(ACTIVITIES)) if (matches(t, ws, CONTEXT.act)) out.add(`act:${k}`);
  for (const [k, ws] of Object.entries(THEMES)) if (ws.some(w => t.includes(w))) out.add(`theme:${k}`);
  for (const th of extraThemes) out.add(`theme:${th}`);
  // Eating says "food"; a coffee, a cocktail or a beer alone does not.
  if ([...out].some(f => f.startsWith('cuisine:') && !['cuisine:caffe', 'cuisine:cocktail', 'cuisine:birra'].includes(f))) out.add('theme:food');
  return [...out];
}

export const facetLabel = f => { const [k, v] = f.split(':'); return k === 'place' ? v : k === 'cuisine' ? CUI_LABEL[v] : k === 'act' ? ACT_LABEL[v] : THEME_LABEL[v] || v; };

// ---- Signals → profile ------------------------------------------------------------------------
// kind: ask | react | shared | wish | profile. Strength and how long it lasts (days).
const STRENGTH = { ask: 4, wish: 3.5, react: 3, shared: 2, profile: 1.5 };
const REACT = { adoro: 1, andare: 1.1, provare: 1, fame: 0.9, mah: -0.4, no: -1.2 };
const HALF_LIFE = 150;

// «Non mi piace il sushi», «odio il calcio», «sono allergica ai crostacei»: the facets named in that clause are a dislike.
const DISLIKE = /\b(non (mi piace|mi piacciono|amo|mangio|bevo|sopporto|fa per me)|odio|detesto|allergic\w*|intolleran\w*|evito|niente|no al(la|le|lo|l)?)\b([^.;!?]*)/gi;
const dislikedIn = text => { const out = new Set(); for (const m of String(text || '').matchAll(DISLIKE)) facetsOf(m[0]).filter(f => !f.startsWith('theme:')).forEach(f => out.add(f)); return out; };
const canonKey = s => `${s.kind}|${s.react || ''}|${String(s.url || '').replace(/[?#].*$/, '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') || fold(s.title || s.place || s.text).trim()}`;

export function buildProfile(signals, now = Date.now()) {
  const w = {}; const ev = {}; const srcs = {}; const dest = {};
  // Only the friend's own signals: your saves (mine) say nothing about them. Copies of the same signal count once.
  const once = new Set();
  const own = (signals || []).filter(s => { if (!s || s.mine) return false; const k = canonKey(s); if (once.has(k)) return false; once.add(k); return true; });
  for (const s of own) {
    const days = s.at ? Math.max(0, (now - Date.parse(s.at)) / 864e5) : 30;
    let k = STRENGTH[s.kind] || 1;
    if (s.kind === 'react') k *= REACT[s.react] ?? 0;
    // A trip that is still ahead keeps all its strength; everything else fades with time.
    const fade = s.kind === 'ask' && days < 60 ? 1 : Math.pow(0.5, days / HALF_LIFE);
    const facets = new Set([...(s.facets || facetsOf(`${s.title || ''} ${s.text || ''}`, s.themes || [])), ...(s.place ? [`place:${canonPlace(s.place)}`] : [])]);
    // A dislike said in words weighs against those facets, strongly and for a long time.
    const disliked = dislikedIn(`${s.title || ''} ${s.text || ''}`);
    for (const f of disliked) { facets.delete(f); w[f] = (w[f] || 0) - 4 * Math.pow(0.5, days / (HALF_LIFE * 2)); (srcs[f] ||= new Set()); }
    // 👎 or 🤔 on one place is about that place: only a quarter of it reaches the cuisine or the theme.
    const instance = s.kind === 'react' && k < 0;
    // A place is a destination when they are going (ask), want to go (✈️), wish for it, or save it as travel.
    const going = s.kind === 'ask' || s.kind === 'wish' || (s.kind === 'react' && s.react === 'andare') || facets.has('theme:travel');
    for (const f of facets) {
      if (going && k > 0 && f.startsWith('place:')) dest[f] = true;
      w[f] = (w[f] || 0) + k * fade * (instance && !f.startsWith('place:') ? 0.25 : 1);
      if (k > 0) { (ev[f] ||= []).push({ ...s, weight: k * fade }); (srcs[f] ||= new Set()).add(`${s.kind}:${s.title || s.place}`); }
    }
  }
  // Convergence: a facet confirmed by different signals is worth more than one loud signal.
  for (const f of Object.keys(w)) { const n = srcs[f]?.size || 0; if (n > 1) w[f] *= 1 + 0.35 * Math.min(n - 1, 3); }
  const max = Math.max(1e-9, ...Object.values(w).filter(x => x > 0));
  const norm = Object.fromEntries(Object.entries(w).filter(([, x]) => x > 0).map(([f, x]) => [f, x / max]));
  for (const f of Object.keys(ev)) ev[f].sort((a, b) => b.weight - a.weight);
  return { w: norm, ev, raw: w, dest };
}
const canonPlace = p => { const t = fold(p); const hit = PLACES.find(([w]) => t.includes(` ${w} `)); return hit ? hit[1] : p.trim().replace(/^./, c => c.toUpperCase()); };

// ---- Catalogue -------------------------------------------------------------------------------
// A concept: the facets it needs (a pattern like 'place:*'), a base value, and its words.
// Two-facet concepts are where surprise lives; their base is higher, but both facets must be there.
const CUISINE_AT = { giapponese: 'Una cena omakase', vino: 'Una degustazione in cantina', caffe: 'Un tour delle torrefazioni', gelato: 'Il giro delle gelaterie storiche', pizza: 'Una serata nella pizzeria migliore', cocktail: 'Un cocktail bar nascosto', dolci: 'Il tour delle pasticcerie storiche', tradizionale: 'Una cena in un’osteria storica', pesce: 'Una cena di pesce sul mare', birra: 'La visita a un birrificio artigianale', cioccolato: 'Una cioccolateria storica', pasta: 'Un corso di pasta fresca' };
const CUISINE_SOLO = { giapponese: ['🍣', 'Un corso di sushi, a due'], vino: ['🍷', 'Una degustazione guidata con un sommelier'], caffe: ['☕', 'Un caffè specialty e una moka di design'], gelato: ['🍨', 'Una gelatiera per farlo in casa'], pizza: ['🍕', 'Una serata da pizzaiolo, con un maestro'], cocktail: ['🍸', 'Una masterclass di mixology'], dolci: ['🥐', 'Un corso di pasticceria'], tradizionale: ['🍝', 'Una cena in una trattoria storica'], pesce: ['🦪', 'Una cena di crudo'], birra: ['🍺', 'Una degustazione di birre artigianali'], cioccolato: ['🍫', 'Una degustazione di cioccolato'], pasta: ['🍝', 'Un mattarello e un corso di sfoglia'] };
const ACT_SOLO = { ceramica: ['🏺', 'Un corso di ceramica al tornio'], corsa: ['🏃', 'L’iscrizione a una corsa in una città da scoprire'], yoga: ['🧘', 'Un ritiro yoga di un weekend'], sci: ['⛷️', 'Una giornata sugli sci, skipass compreso'], surf: ['🏄', 'Una lezione di surf'], trekking: ['🏔️', 'Una notte in un rifugio in quota'], bici: ['🚲', 'Un giro guidato in bici tra le vigne'], fotografia: ['📷', 'Un workshop di fotografia di strada'], cucinare: ['🔪', 'Un coltello giapponese forgiato a mano'], lettura: ['📚', 'Una prima edizione di un libro che ama'], musica: ['🎶', 'Due biglietti per un concerto'], cinema: ['🎬', 'Una serata in un cinema d’essai'], teatro: ['🎭', 'Due biglietti per l’opera'], piante: ['🪴', 'Una pianta rara in un vaso fatto a mano'], benessere: ['♨️', 'Una giornata alle terme'] };
const THEME_SOLO = { economy: ['📈', 'Un abbonamento a un giornale di economia'], tech: ['🎧', 'Un accessorio tech che ancora non ha'], sport: ['🏟️', 'Biglietti per una partita'], design: ['🪑', 'Un oggetto di design per la casa'], travel: ['🧭', 'Un weekend fuori, destinazione a sorpresa'], food: ['🍽️', 'Una cena in un posto che non ha ancora provato'], art: ['🖼️', 'Biglietti per una mostra'], fashion: ['👜', 'Un accessorio nello stile che ama'], world: ['📰', 'Un abbonamento a una rivista di attualità'] };
// Where the idea without a place is the same experience as the one in a city (a dinner in a trattoria, a
// wine tasting…): only one of them is offered, the more precise. The others are different gifts (a sushi
// course is not an omakase dinner).
const SAME_EXPERIENCE = new Set(['tradizionale', 'pesce', 'vino', 'pasta', 'birra', 'cioccolato']);
const PLACE_WITH = { // place × passion
  'theme:art': ['🖼️', p => `Una mostra a ${p}, nei giorni in cui ci sarà`],
  'theme:design': ['🛋️', p => `Una notte in un hotel di design a ${p}`],
  'act:lettura': ['📖', p => `Un romanzo ambientato a ${p}`],
  'act:fotografia': ['📷', p => `Una passeggiata fotografica all’alba a ${p}`],
  'act:musica': ['🎶', p => `Un concerto a ${p}`],
  'act:trekking': ['🥾', p => `Un’escursione guidata intorno a ${p}`],
  'act:bici': ['🚲', p => `Un giro in bici a ${p}`],
  'act:benessere': ['♨️', p => `Una spa a ${p}`],
  'act:corsa': ['🏃', p => `Una corsa all’alba nei posti più belli di ${p}`],
  'theme:fashion': ['🛍️', p => `Un pomeriggio nelle botteghe e nel vintage di ${p}`],
  'theme:sport': ['🏟️', p => `Una partita a ${p}`],
  'act:ceramica': ['🏺', p => `Un laboratorio di ceramica a ${p}, con un pezzo da portare a casa`],
};
const PAIRS = [ // two passions that rarely meet in one gift
  ['theme:travel', 'act:fotografia', '📸', 'Una fotocamera istantanea per il prossimo viaggio'],
  ['theme:travel', 'act:lettura', '📓', 'Un taccuino di viaggio in pelle e un romanzo da portare'],
  ['theme:food', 'theme:design', '🍽️', 'Un servizio da tavola di un piccolo laboratorio artigiano'],
  ['cuisine:caffe', 'theme:design', '☕', 'Una caffettiera di design, di quelle da tenere in vista'],
  ['act:cucinare', 'cuisine:giapponese', '🔪', 'Un coltello giapponese forgiato a mano'],
  ['cuisine:vino', 'theme:design', '🍷', 'Calici soffiati a mano'],
  ['act:musica', 'theme:design', '🎧', 'Un giradischi e un vinile che ama'],
  ['theme:sport', 'theme:travel', '🏟️', 'Una partita in trasferta, viaggio compreso'],
  ['theme:tech', 'act:fotografia', '🖨️', 'Una piccola stampante per le foto del telefono'],
  ['theme:fashion', 'theme:travel', '🧳', 'Una borsa da weekend in pelle'],
  ['act:piante', 'theme:design', '🪴', 'Un vaso fatto a mano con una pianta rara'],
  ['theme:economy', 'act:lettura', '📘', 'Il saggio di economia più discusso dell’anno'],
  ['theme:art', 'act:lettura', '📕', 'Il catalogo di una grande mostra'],
  ['cuisine:vino', 'theme:travel', '🍇', 'Un weekend tra le vigne'],
  ['act:cucinare', 'theme:travel', '🧑‍🍳', 'Un corso di cucina nel prossimo viaggio'],
  ['act:benessere', 'theme:travel', '🛁', 'Un weekend in un hotel con spa'],
  ['cuisine:dolci', 'act:cucinare', '🥧', 'Un corso di pasticceria francese'],
  ['act:yoga', 'theme:travel', '🌅', 'Un ritiro yoga al mare'],
  ['act:musica', 'theme:travel', '🎟️', 'Un festival all’estero, biglietti e notte compresi'],
  ['theme:art', 'theme:design', '🏛️', 'Una visita guidata a una casa d’architetto'],
];

function concepts(profile) {
  const has = f => profile.w[f] || 0;
  const facets = Object.keys(profile.w);
  const places = facets.filter(f => f.startsWith('place:') && profile.dest[f]).sort((a, b) => has(b) - has(a)).slice(0, 3);
  const precise = { food: facets.some(f => f.startsWith('cuisine:')), travel: places.length > 0 };
  const out = [];
  const add = (key, needs, base, emoji, title, exp = key) => out.push({ key, needs, base, emoji, title, exp });
  for (const f of facets) {
    const [k, v] = f.split(':');
    if (k === 'cuisine' && CUISINE_SOLO[v]) add(f, [f], 1, ...CUISINE_SOLO[v], SAME_EXPERIENCE.has(v) ? `meal:${v}` : f);
    if (k === 'act' && ACT_SOLO[v]) add(f, [f], 1, ...ACT_SOLO[v]);
    if (k === 'theme' && THEME_SOLO[v] && !precise[v]) add(f, [f], 0.8, ...THEME_SOLO[v]);
  }
  for (const pf of places) {
    const p = pf.slice(6);
    add(pf, [pf], 0.9, '🗺️', `Un’esperienza a ${p}, da fare appena arriva`);
    for (const f of facets) {
      if (f.startsWith('cuisine:') && CUISINE_AT[f.slice(8)]) add(`${pf}|${f}`, [pf, f], 1.7, CUISINE_SOLO[f.slice(8)][0], `${CUISINE_AT[f.slice(8)]} a ${p}`, `meal:${f.slice(8)}`);
      if (PLACE_WITH[f]) add(`${pf}|${f}`, [pf, f], 1.6, PLACE_WITH[f][0], PLACE_WITH[f][1](p));
    }
  }
  for (const [a, b, e, t] of PAIRS) if (has(a) && has(b)) add(`${a}|${b}`, [a, b], 1.5, e, t);
  return out;
}

// Why, in the friend's terms: the strongest signal behind each facet, in words.
function because(s) {
  if (s.kind === 'ask') return s.place ? `ti ha chiesto consigli per ${canonPlace(s.place)}` : `ti ha chiesto «${s.title}»`;
  if (s.kind === 'react') return `${{ adoro: 'adora', andare: 'ci vuole andare:', fame: 'ne ha voglia:', provare: 'vuole provare' }[s.react] || 'ha guardato'} «${s.title}»`;
  if (s.kind === 'wish') return `desidera «${s.title}»`;
  if (s.kind === 'shared') return `ha salvato «${s.title}»`;
  return `si descrive così: ${s.text}`;
}
function reasonFor(profile, needs) {
  const used = new Set(); const parts = [];
  for (const f of needs) { const s = (profile.ev[f] || []).find(x => !used.has(x)); if (!s) continue; used.add(s); const b = because(s); if (!parts.includes(b)) parts.push(b); }
  return parts.join(' e ');
}

/**
 * Gift ideas for a friend.
 * signals: [{ kind, title, text, place, react, emoji, at, themes }]
 * mine: your discoveries [{ id, title, note, url, themes }] — candidates to give or to share.
 * exclude: keys (urls or titles, folded) of what they already have or wish for.
 */
export function giftIdeas({ signals, mine = [], exclude = [], now = Date.now(), limit = 8 }) {
  const profile = buildProfile(signals, now);
  const has = f => profile.w[f] || 0;
  const cands = [];
  for (const c of concepts(profile)) {
    const ws = c.needs.map(has);
    if (ws.some(x => x <= 0)) continue;
    // Both facets must be real (geometric mean); a pair coming from different signals is a discovery.
    const g = Math.pow(ws.reduce((a, b) => a * b, 1), 1 / ws.length);
    const evid = new Set(c.needs.flatMap(f => (profile.ev[f] || []).slice(0, 2).map(s => `${s.kind}:${s.title || s.place}`)));
    const surprise = c.needs.length > 1 && evid.size > 1;
    const score = c.base * g * (surprise ? 1.35 : 1) * (1 + 0.1 * Math.min(evid.size, 4));
    cands.push({ key: c.key, emoji: c.emoji, title: c.title, needs: c.needs, exp: c.exp, score, surprise, why: reasonFor(profile, c.needs) });
  }
  // Your discoveries that meet at least two of their facets (or one very strong one).
  const ex = new Set(exclude.map(x => fold(x).trim()));
  for (const it of mine) {
    if (ex.has(fold(it.url || it.title).trim()) || ex.has(fold(it.title).trim())) continue;
    // What the discovery is about is in its title: a facet only in the summary is not enough.
    const fromTitle = facetsOf(it.title, it.themes || []);
    if (!fromTitle.some(f => has(f) > 0)) continue;
    const all = [...new Set([...fromTitle, ...facetsOf(`${it.title} ${it.note || ''}`)])];
    const redundant = f => (f === 'theme:food' && all.some(x => x.startsWith('cuisine:'))) || (f === 'theme:travel' && all.some(x => x.startsWith('place:'))) || (f.startsWith('place:') && !profile.dest[f]);
    const fs = all.filter(f => has(f) > 0 && !redundant(f)).sort((a, b) => has(b) - has(a));
    if (!fs.length || (fs.length < 2 && has(fs[0]) < 0.7)) continue;
    const place = fs.find(f => f.startsWith('place:')); const other = fs.filter(f => !f.startsWith('place:'));
    const top = place ? [place, ...other.slice(0, 1)] : fs.slice(0, 2);
    const score = 1.2 * top.reduce((a, f) => a + has(f), 0) / top.length * (top.length > 1 ? 1.3 : 1);
    cands.push({ key: `item:${it.id}`, item: it, fromItem: true, title: it.title, needs: top, facets: all, score, surprise: top.length > 1, why: `Tra le tue scoperte: ${[...top.filter(f => !f.startsWith('place:')).map(facetLabel), ...(top.length === 1 && place ? [facetLabel(place)] : [])].join(' e ')}${place && top.length > 1 ? ` a ${facetLabel(place)}` : ''}, proprio quello che ama` });
  }
  // Varied choice: each pick makes the others that share its facets less likely.
  // Ideas and your own discoveries are varied separately: a concrete place you saved completes
  // an idea about the same city rather than repeating it. At most three of your discoveries.
  const words = t => new Set(fold(t).split(' ').filter(x => x.length > 3 && !STOP.has(x)));
  const wishedWords = exclude.map(words);
  const nearWish = t => { const w = words(t); return wishedWords.some(x => [...x].filter(y => w.has(y)).length >= 2); };
  const titles = new Set();
  // An idea that is just another way to say one of their wishes adds nothing: they asked already.
  const wishedFacets = exclude.map(x => new Set(facetsOf(x)));
  const sameAsWish = c => c.needs.length > 1 && wishedFacets.some(w => c.needs.every(f => w.has(f)));
  for (let i = cands.length - 1; i >= 0; i -= 1) if (!cands[i].item && (nearWish(cands[i].title) || sameAsWish(cands[i]))) cands.splice(i, 1);
  // The same experience never twice (G-E1): two ideas for it → the more precise; two of your discoveries
  // for it in the same place → the first; an idea and your discovery for it → one card, the idea with the
  // place you saved (and «Proponi»). Ideas that are objects (a moka, a knife) are not merged with places.
  const placeOf = c => c.needs.find(f => f.startsWith('place:')) || '';
  const mergeable = c => !c.fromItem && (placeOf(c) || String(c.exp || '').startsWith('meal:'));
  const covers = (idea, it) => idea.needs.every(f => it.facets.includes(f)) && (!placeOf(idea) || placeOf(it) === placeOf(idea));
  const sameExperience = (a, b) => {
    if (!a.fromItem && !b.fromItem) return a.exp === b.exp;
    if (a.fromItem && b.fromItem) return a.needs.length === b.needs.length && a.needs.every(f => b.needs.includes(f));
    const [idea, it] = a.fromItem ? [b, a] : [a, b];
    return mergeable(idea) && covers(idea, it);
  };
  const picked = []; const used = { idea: {}, item: {} }; let items = 0;
  const pool = cands.sort((a, b) => b.score - a.score);
  while (picked.length < limit && pool.length) {
    let best = -1; let bestS = -1;
    pool.forEach((c, i) => {
      const u = used[c.item ? 'item' : 'idea'];
      if (c.item && items >= 3) return;
      const pen = c.needs.reduce((a, f) => a * Math.pow(0.55, u[f] || 0), 1); const s = c.score * pen;
      if (s > bestS) { bestS = s; best = i; }
    });
    if (best < 0 || bestS < 0.12) break;
    const [c] = pool.splice(best, 1);
    if (titles.has(fold(c.title))) continue;
    const dup = picked.findIndex(p => sameExperience(p, c));
    if (dup >= 0) {
      const p = picked[dup];
      if (!p.fromItem !== !c.fromItem && !p.merged) {
        const [idea, it] = p.fromItem ? [c, p] : [p, c];
        picked[dup] = { ...idea, item: it.item, merged: true, score: p.score, why: `${idea.why}; tra le tue scoperte c’è «${it.title}»` };
        titles.add(fold(c.title));
        if (c.fromItem) items += 1;
      }
      continue;
    }
    titles.add(fold(c.title));
    const u = used[c.item ? 'item' : 'idea'];
    for (const f of c.needs) u[f] = (u[f] || 0) + 1;
    if (c.item) items += 1;
    picked.push({ ...c, score: Math.round(bestS * 100) / 100 });
  }
  return picked;
}
