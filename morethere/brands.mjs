// New products for «Per te», only from the brands themselves: the news feed of their press room or the «new
// arrivals» feed of their own shop, both published to be read by programs. No price sites, no reviews, no ads,
// nothing paid. We read each feed a few times a day with our own name, robots.txt first; a brand without an open
// feed, or that turns us away, is simply not here. No AI: a title is a launch when it says so.
import { robotsAllow } from './news.mjs';

const DAY = 864e5;
// `themes`: the labels of src/lib/interests.js a brand belongs to. `shop`: a feed of products, not of announcements.
export const BRANDS = [
  { name: 'Apple', url: 'https://www.apple.com/it/newsroom/rss-feed.rss', themes: ['Tecnologia'] },
  { name: 'Samsung', url: 'https://news.samsung.com/it/feed', themes: ['Tecnologia'] },
  { name: 'Google Pixel', url: 'https://blog.google/products-and-platforms/devices/pixel/rss/', themes: ['Tecnologia'], lang: 'en' },
  { name: 'PlayStation', url: 'https://blog.playstation.com/feed/', themes: ['Tecnologia'], lang: 'en' },
  { name: 'Xbox', url: 'https://news.xbox.com/en-us/feed/', themes: ['Tecnologia'], lang: 'en' },
  { name: 'Nintendo', url: 'https://www.nintendo.com/it-it/news.xml', themes: ['Tecnologia'] },
  { name: 'Fairphone', url: 'https://www.fairphone.com/feed', themes: ['Tecnologia'], lang: 'en' },
  { name: 'Oura', url: 'https://ouraring.com/blog/feed/', themes: ['Tecnologia', 'Sport'], lang: 'en' },
  { name: 'Sennheiser', url: 'https://newsroom.sennheiser.com/feed', themes: ['Tecnologia'], lang: 'en' },
  { name: 'Keychron', url: 'https://www.keychron.com/collections/new-arrivals.atom', themes: ['Tecnologia'], shop: true, lang: 'en' },
  { name: 'adidas', url: 'https://news.adidas.com/rss', themes: ['Moda', 'Sport'], lang: 'en' },
  { name: 'New Balance', url: 'https://newbalance.newsmarket.com/rss', themes: ['Moda', 'Sport'], lang: 'en' },
  { name: 'On', url: 'https://press.on-running.com/feed', themes: ['Moda', 'Sport'], lang: 'en' },
  { name: 'Levi’s', url: 'https://www.levistrauss.com/feed/', themes: ['Moda'], lang: 'en' },
  { name: 'Superga', url: 'https://www.superga.com/collections/new-arrivals.atom', themes: ['Moda'], shop: true },
  { name: 'K-Way', url: 'https://www.k-way.com/collections/new-arrivals.atom', themes: ['Moda'], shop: true },
  { name: 'Napapijri', url: 'https://www.napapijri.com/en-gb/collections/new-in.atom', themes: ['Moda'], shop: true, lang: 'en' },
  { name: 'Aspesi', url: 'https://aspesi.com/collections/nuova-collezione.atom', themes: ['Moda'], shop: true },
  { name: 'Velasca', url: 'https://www.velasca.com/collections/new-arrivals.atom', themes: ['Moda'], shop: true },
  { name: 'Rains', url: 'https://it.rains.com/collections/new-arrivals.atom', themes: ['Moda'], shop: true },
  { name: 'Baracuta', url: 'https://www.baracuta.com/collections/new-arrivals.atom', themes: ['Moda'], shop: true },
  { name: 'Colorful Standard', url: 'https://colorfulstandard.com/collections/new-arrivals.atom', themes: ['Moda'], shop: true, lang: 'en' },
  { name: 'Retrosuperfuture', url: 'https://retrosuperfuture.com/collections/new-arrivals.atom', themes: ['Moda'], shop: true },
  { name: 'D1 Milano', url: 'https://d1milano.com/collections/new-arrivals.atom', themes: ['Moda'], shop: true },
  { name: 'Alessi', url: 'https://alessi.com/collections/new-in.atom', themes: ['Design'], shop: true },
  { name: 'Magis', url: 'https://www.magisdesign.com/feed/', themes: ['Design'], lang: 'en' },
  { name: 'Zafferano', url: 'https://www.zafferanoitalia.com/collections/novita.atom', themes: ['Design'], shop: true },
  { name: '24Bottles', url: 'https://24bottles.com/collections/new-in.atom', themes: ['Design'], shop: true },
  { name: 'Fellow', url: 'https://fellowproducts.com/collections/new-arrivals.atom', themes: ['Cibo', 'Design'], shop: true, lang: 'en' },
  { name: 'Piquadro', url: 'https://www.piquadro.com/collections/new-arrivals.atom', themes: ['Viaggi', 'Moda'], shop: true },
  { name: 'Crash Baggage', url: 'https://crashbaggage.com/collections/novita.atom', themes: ['Viaggi'], shop: true },
  { name: 'Db', url: 'https://dbjourney.com/en-no/collections/new-arrivals.atom', themes: ['Viaggi'], shop: true, lang: 'en', only: /bag|pack|roller|luggage|duffel|sling|tote|case/i },
  { name: 'Hilton', url: 'https://stories.hilton.com/feed', themes: ['Viaggi'], lang: 'en' },
  { name: 'Accor', url: 'https://press.accor.com/feed/', themes: ['Viaggi'], lang: 'en' },
];

// What makes an announcement a launch, and what brands announce that is nothing to discover (results, awards, people…).
const LAUNCH = /\b(introduc(?:es|ing)|unveils?|launch(?:es|ing)?|debuts?|reveals?|now available|pre-?orders?|new collection|collaboration|limited edition|opens|opening|welcomes|adds|presenta(?:no)?|presenterà|lancia(?:no)?|svela(?:no)?|debutta(?:no)?|arriva(?:no)?|disponibil[ei]|nuov[aoei]|new)\b/i;
const NOT_LAUNCH = /\b(awards?|awarded|recogni\w+|esg|sustainab\w+|appoint\w*|names?|executives?|ceo|earnings|revenues?|quarter\w*|financ\w+|results|investors?|partner(?:s|ship)?|signs?|signing|agreements?|leadership|career|athletes?|manager|report\w*|research|survey|data|scores?|climate|lawsuit|statement|policy|workforce|governance|premio|premiat\w+|bilancio|trimestr\w+|nomin[ae]\w*|presidente|vertici|startup|c-lab|enterprise|insider|beta|expansion|expands|development|portfolio|loyalty|jobs?|hiring|campus|ambassador|team|kit|squad|championship|cup|how|why|what|nuovo anno|new year|tips|guide|recap|year in review|best of|weekly|members|privacy|update released|deals?|sale|funds?|foundation|million|billion|history|donat\w+|charity|founders|report|coffret|sconti|offert[ae])\b/i;
const KIDS = /\b(kids?|girls?|boys?|infant|baby|toddler|bambin[aoei]|neonat[aoi])\b/i;
const GIFT = /\b(gift card|carta regalo|buono regalo|sample|campione|spare|ricambi?)\b/i;

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', trade: '™', reg: '®', eacute: 'é', egrave: 'è', agrave: 'à', ograve: 'ò', ugrave: 'ù', igrave: 'ì' };
const text = s => once(once(s)); // feeds often encode twice
const once = s => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]*>/g, ' ').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Math.min(+d, 0x10ffff))).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m).replace(/\s+/g, ' ').trim();
const attr = (tag, name) => text((tag || '').match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i'))?.[1]);
const inside = (x, name) => x.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))?.[1] || '';
/** RSS or Atom → [{ title, url, at, image }]; what has no title, no https link or no date is left out. */
export function parseFeed(xml) {
  const out = [];
  for (const m of String(xml || '').matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    const x = m[2]; const links = x.match(/<link\b[^>]*>/gi) || [];
    const url = text(inside(x, 'link')) || attr(links.find(l => /rel=["']alternate/i.test(l)) || links.find(l => !/rel=/i.test(l)), 'href');
    const at = Date.parse(text(inside(x, 'pubDate') || inside(x, 'published') || inside(x, 'updated') || inside(x, 'dc:date')));
    const pic = (x.match(/<media:(?:content|thumbnail)\b[^>]*>/gi) || []).find(t => !/medium=["']video/i.test(t)) || (x.match(/<enclosure\b[^>]*type=["']image[^>]*>/i) || [])[0];
    const image = attr(pic, 'url') || attr(links.find(l => /type=["']image/i.test(l)), 'href') || attr((x.match(/<img\b[^>]*>/i) || [])[0], 'src');
    const title = text(inside(x, 'title'));
    if (title && /^https:\/\//.test(url) && Number.isFinite(at)) out.push({ title, url, at, image: /^https:\/\//.test(image) ? image : '' });
  }
  return out;
}
const calm = s => (/[a-zà-ù]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s.(/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()));
/** A shop's name for a product, without its colour and size: «MOIRE - Bags - Pouch Bag - Unisex - Beige» → «Moire, Pouch Bag». */
export function productName(title) {
  const p = title.split(/\s+[-–|]\s+/).map(s => s.trim()).filter(Boolean);
  return (p.length >= 4 ? `${calm(p[0])}, ${calm(p[2])}` : calm(p[0] || title)).slice(0, 120);
}
/** The launches of a feed, the newest first: one per product, never the colours of the same one. */
export function launchesOf(brand, entries, now = Date.now()) {
  const fresh = entries.filter(e => e.at <= now + 3600e3);
  // A shop that puts ten products online on one day is moving its catalogue, not launching them.
  const perDay = new Map(); const day = e => new Date(e.at).toISOString().slice(0, 10); if (brand.shop) fresh.forEach(e => perDay.set(day(e), (perDay.get(day(e)) || 0) + 1));
  const seen = new Set();
  return fresh.filter(e => (brand.shop ? !KIDS.test(e.title) && (!brand.only || brand.only.test(e.title)) && !GIFT.test(e.title) && perDay.get(day(e)) < 10 : LAUNCH.test(e.title) && !NOT_LAUNCH.test(e.title)))
    .sort((a, b) => b.at - a.at).map(e => ({ ...e, title: brand.shop ? productName(e.title) : e.title.slice(0, 200) }))
    .filter(e => { const k = e.title.toLowerCase().split(/[\s,]+/).slice(0, brand.shop ? 2 : 6).join(' '); return e.title.length >= 4 && !seen.has(k) && seen.add(k); });
}

const shelf = new Map(); // brand name -> launches
export const useBrands = map => { shelf.clear(); for (const [k, v] of Object.entries(map || {})) shelf.set(k, v); };
const plain = s => String(s || '').toLowerCase().replace(/’s\b/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/**
 * What is new for these subjects ({ topic, theme }): brands you save by name first, then those of your themes;
 * two products a brand, `perTheme` a theme, out in the last `days` days, with the day always shown.
 */
export function productsFor(topics, { now = Date.now(), days = 21, perTheme = 4, max = 10 } = {}) {
  const out = []; const count = new Map(); const urls = new Set();
  const names = new Set((topics || []).filter(t => !t.theme).map(t => plain(t.topic)));
  const add = (b, topic, top) => {
    const list = (shelf.get(b.name) || []).filter(e => now - e.at < days * DAY).slice(0, 2);
    return list.filter(e => (count.get(b.name) || 0) < 2 && !urls.has(e.url) && urls.add(e.url) && count.set(b.name, (count.get(b.name) || 0) + 1))
      .map(e => ({ kind: 'product', brand: b.name, topic, title: e.title, url: e.url, image: e.image, at: e.at, lang: b.lang || 'it', ...(top ? { named: true } : {}) }));
  };
  for (const b of BRANDS) if (names.has(plain(b.name))) out.push(...add(b, (topics.find(t => !t.theme && plain(t.topic) === plain(b.name)) || {}).topic, true));
  for (const t of (topics || []).filter(x => x.theme)) {
    const lanes = BRANDS.filter(b => b.themes.includes(t.topic)).map(b => add(b, t.topic)).filter(l => l.length).sort((a, b) => b[0].at - a[0].at);
    out.push(...[...lanes.map(l => l[0]), ...lanes.flatMap(l => l.slice(1))].slice(0, perTheme));
  }
  return out.slice(0, max);
}

let going = false;
/** Reads every feed now and then every three hours, a few at a time; a brand that says no three times waits a day. */
export function startBrands({ userAgent, every = 3 * 3600e3, log = console.log, get = fetch } = {}) {
  if (going) return undefined; going = true; const no = new Map(); const rules = new Map();
  const ask = url => get(url, { redirect: 'manual', headers: { 'User-Agent': userAgent, Accept: 'application/rss+xml,application/atom+xml,application/xml,text/xml,text/plain;q=0.9' }, signal: AbortSignal.timeout(20_000) });
  // robots.txt of the site: no such file means no rules; no answer means stay out.
  const allowed = async u => {
    const hit = rules.get(u.origin); if (hit && Date.now() - hit.at < DAY) return robotsAllow(hit.txt, u.pathname + u.search);
    let r = await ask(`${u.origin}/robots.txt`); if (r.status >= 300 && r.status < 400) { await r.body?.cancel(); r = await ask(new URL(r.headers.get('location') || '/', u.origin).href); }
    const txt = r.ok ? (await r.text()).slice(0, 200_000) : null; if (!r.ok) { await r.body?.cancel(); if (r.status !== 404 && r.status !== 410) throw new Error('robots'); }
    rules.set(u.origin, { txt: txt || '', at: Date.now() }); return robotsAllow(txt || '', u.pathname + u.search);
  };
  const read = async first => {
    let u = new URL(first);
    for (let n = 0; n <= 3; n++) {
      if (u.protocol !== 'https:' || !(await allowed(u))) throw new Error('not allowed');
      const r = await ask(u.href); if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { await r.body?.cancel(); u = new URL(r.headers.get('location'), u); continue; }
      if (!r.ok) { await r.body?.cancel(); throw new Error(`status ${r.status}`); }
      return (await r.text()).slice(0, 4e6);
    }
    throw new Error('redirects');
  };
  const one = async b => {
    const s = no.get(b.name); if (s && s.n >= 3 && Date.now() - s.at < DAY) return;
    try { shelf.set(b.name, launchesOf(b, parseFeed(await read(b.url))).slice(0, 12)); no.delete(b.name); }
    catch (e) { no.set(b.name, { n: (s?.n || 0) + 1, at: Date.now(), why: e.message }); }
  };
  const round = async () => { const q = [...BRANDS]; await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) await one(q.shift()); })); log(`brands: ${shelf.size} of ${BRANDS.length} read${no.size ? `, not ${[...no].map(([n, x]) => `${n} (${x.why})`).join(', ')}` : ''}`); };
  setInterval(() => round().catch(() => {}), every).unref();
  return round();
}
