// Italian places: a piece of news from Aosta is not about what you saved from Como, whatever words they share.
// Each region with its provinces and the names of its people (stems, matched from the start of a word).
import { fold } from './text.js';
const REGIONS = {
  aosta: 'aosta valdostan courmayeur cervinia', piemonte: 'piemont torin novar vercell alessandri cuneo astigian biell verbani verbano',
  lombardia: 'lombard milan bergam bresci como comasc comaschi lecco lecchese cremon lodigian mantov monza brianz pavia pavese sondri valtellin varese varesin aprica bormio livigno',
  trentino: 'trentin trento bolzan altoatesin', veneto: 'venet venezia venezian veron vicen padov trevis rovig bellun cortina', friuli: 'friul triest udine udines pordenon gorizi',
  liguria: 'ligur genova genoves savon imperies spezia spezzin sanremo portofino', emilia: 'emilia emilian romagn bologn moden parma parmigian reggian piacenz piacentin ferrara ferrares ravenn forli cesen rimini riminese',
  toscana: 'toscan firenze fiorentin pisa pisan livorn lucca lucches siena senese arezzo aretin grosset maremm pistoi pratese carrar', umbria: 'umbri perugi terni ternan assisi',
  marche: 'marchigian ancon pesar urbin macerat ascoli', lazio: 'lazio laziale roma roman frosinon viterb rieti reatin', abruzzo: 'abruzz aquila aquilan pescar teram chieti',
  molise: 'molis campobass isernia', campania: 'campania napoli napoletan partenope salern casert avellin beneven', puglia: 'puglia puglies bari barese foggia foggian brindisi brindisin lecce leccese salent tarant barletta andria',
  basilicata: 'basilicat lucan potentin matera materan', calabria: 'calabr cosenz catanzar croton vibo', sicilia: 'sicili palerm catania catanes messin siracus ragus trapan agrigent caltanissett enna ennese',
  sardegna: 'sardegna sardo sarda sardi cagliar sassar nuoro nuorese oristan olbia',
};
const BY = new Map(Object.entries(REGIONS).flatMap(([r, l]) => l.split(' ').map(x => [x, r])));
// Left out on purpose, because they are also ordinary words: Lodi, Fermo, Prato, Potenza, Latina, Imperia.
/** The regions a text speaks of: «Regione premia 32 attività storiche di Como» → { lombardia }. */
export function regionsIn(text) {
  const out = new Set();
  for (const w of fold(text).match(/\p{L}{4,}/gu) || []) if (!/^(romanz|romanti|trentott|trentun)/.test(w)) for (let n = 4; n <= w.length; n++) {
    const r = BY.get(w.slice(0, n)); if (!r) continue;
    // Short stems need nearly the whole word: «roma» and «romane», not «romanzo»; «como», not «comodo».
    if (w.length - n <= (n <= 4 ? 0 : 3)) { out.add(r); break; }
  }
  return out;
}
/** Both name a place in Italy, and never the same region. */
export function farApart(a, b) {
  const x = regionsIn(a); if (!x.size) return false; const y = regionsIn(b);
  return y.size > 0 && ![...x].some(r => y.has(r));
}
