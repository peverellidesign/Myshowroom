// What can be measured on a page you saved: how long it takes, when it came out, what it costs now.
// GET /api/facts?url=… -> { minutes?, words?, kind?, published?, price?, currency?, topics? }. Only what the page states or what can be
// counted on it: nothing is estimated from elsewhere. The page is opened with the site's own rules (robots.txt, one a second),
// at most once a day for everybody; the page you have just saved is already here. Social networks are never opened for this.
import { politeHtml, metaContent, decodeEntities, userFromRequest } from './preview.mjs';
import { jsonLd, articleBody } from './digest.mjs';
import { dayInUrl, newsIndex } from './news.mjs';
import { isBlockText } from './src/lib/text.js';
import { topicsOf, proseOf } from './topics.mjs';

const DAY = 864e5; const WORDS_A_MINUTE = 200; // an adult reading Italian on a screen, rounded
const list = v => (Array.isArray(v) ? v : v == null ? [] : [v]);
const typeOf = n => list(n?.['@type']).map(String).join(' ');
const count = t => (String(t).match(/[\p{L}\p{N}]+(?:[’'][\p{L}\p{N}]+)*/gu) || []).length;
/** «PT1H20M», «P0DT0H4M12S» -> seconds. */
export const secondsOf = v => { const m = String(v || '').match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)(?:\.\d+)?S)?)?$/i); return m ? Number(m[1] || 0) * 86400 + Number(m[2] || 0) * 3600 + Number(m[3] || 0) * 60 + Number(m[4] || 0) : 0; };
/** «1.299,00», «1299.00», 1299 -> 1299. */
export const amountOf = v => { const t = String(v ?? '').replace(/[^\d.,]/g, ''); if (!t) return 0; const dec = t.match(/[.,](\d{1,2})$/); return Number(dec ? `${t.slice(0, -dec[0].length).replace(/[.,]/g, '')}.${dec[1]}` : t.replace(/[.,]/g, '')) || 0; };
// A link with only the month («/2026/11/») does not say the day.
const linkDay = u => (/\/20\d\d[/_-]?\d\d[/_-]?\d\d(?!\d)|\/\d\d_[a-z]+_\d\d\//.test(u) ? dayInUrl(u) : 0);
const moment = (v, now) => { const t = typeof v === 'number' ? v : Date.parse(String(v || '').trim()); return t > Date.UTC(1995, 0, 1) && t <= now + 36e5 ? t : 0; };

export function factsOf(html, { url = '', now = Date.now() } = {}) {
  const nodes = jsonLd(html).flatMap(n => [n, ...list(n.mainEntity).filter(x => x && typeof x === 'object')]); const pick = re => nodes.find(n => re.test(typeOf(n)));
  const recipe = pick(/Recipe/), product = pick(/Product|Vehicle|\bCar\b/), article = pick(/NewsArticle|Article|BlogPosting|Report/), video = pick(/VideoObject/); const og = metaContent(html, ['og:type']); const out = {};

  // What it costs: one thing for sale, one price. A list of products has none.
  const offer = list(product?.offers)[0]; const sale = offer?.price ?? offer?.lowPrice ?? offer?.priceSpecification?.price ?? metaContent(html, ['product:price:amount', 'og:price:amount']);
  const price = amountOf(sale); if (price && nodes.filter(n => /Product/.test(typeOf(n))).length < 3) { out.price = price; out.currency = String(offer?.priceCurrency || offer?.priceSpecification?.priceCurrency || metaContent(html, ['product:price:currency', 'og:price:currency']) || 'EUR').toUpperCase().slice(0, 3); }

  if (recipe) { const s = secondsOf(recipe.totalTime) || secondsOf(recipe.prepTime) + secondsOf(recipe.cookTime); if (s >= 60 && s <= 2 * 86400) { out.kind = 'cook'; out.minutes = Math.round(s / 60); } return out; }
  if (product || out.price) return out;

  const watch = !article && (video || /^video/i.test(og));
  if (watch) { const s = secondsOf(video?.duration) || Number(metaContent(html, ['video:duration', 'og:video:duration'])) || 0; if (s >= 10 && s <= 6 * 3600) { out.kind = 'watch'; out.minutes = Math.max(1, Math.round(s / 60)); if (s < 60) out.seconds = Math.round(s); } }
  else if (article || /article/i.test(og) || metaContent(html, ['article:published_time'])) {
    // The publisher's own count, the text it publishes for search engines, or the paragraphs anyone can read; a locked article is never measured by its first lines.
    const closed = /isAccessibleForFree["']?\s*:\s*["']?false/i.test(html) || /(locked|metered|premium|paid|subscriber)/i.test(metaContent(html, ['article:content_tier', 'content_tier']));
    const plain = t => decodeEntities(String(t || '').replace(/<(style|script|sup)\b[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ')); const body = closed ? '' : articleBody(html); const lines = [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m => plain(m[1])); const said = lines.join(' ');
    const words = [amountOf(article?.wordCount), count(decodeEntities(String(article?.articleBody || '').replace(/<[^>]+>/g, ' '))), count(said) >= 200 ? count(said) : 0].find(n => n >= 120 && n <= 40000); // under 200 counted words it may be just the opening
    // Who and what it is about, from the same paragraphs; where the page has none, from the text it publishes for search engines.
    const prose = closed ? '' : [proseOf(lines), proseOf(String(article?.articleBody || '').split(/\n+/).map(plain))].sort((a, b) => b.length - a.length)[0];
    const topics = topicsOf(prose, { title: metaContent(html, ['og:title']) || article?.headline || '', site: `${metaContent(html, ['og:site_name'])} ${url ? new URL(url).hostname.replace(/^www\./, '') : ''}` }); if (topics.length) out.topics = topics;
    if (words) { out.kind = 'read'; out.words = words; out.minutes = Math.max(1, Math.round(words / WORDS_A_MINUTE)); }
  } else { const day = url && moment(linkDay(url), now); return day ? { ...out, published: day } : out; }

  const wiki = /wikipedia\.org|wikivoyage\.org/.test(url) || list(article?.author).some(a => /contribut|wikimedia/i.test(a?.name || a || ''));
  const at = wiki ? 0 : moment(article?.datePublished || video?.uploadDate || metaContent(html, ['article:published_time', 'datePublished']), now) || (url && moment(linkDay(url), now)) || 0;
  if (at) out.published = at;
  return out;
}

const kept = new Map(); // url -> { value, exp }: the same for everyone
const key = u => { const x = new URL(u); x.hash = ''; return x.href; };
const keep = (u, value, ms) => { if (kept.size > 4000) kept.delete(kept.keys().next().value); kept.set(key(u), { value, exp: Date.now() + ms }); return value; };
/** The page has just been read for another reason (you saved it): measured without opening it again. */
export function rememberFacts(u, html) { try { if (html && !isBlockText((html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '')) keep(u, factsOf(html, { url: u }), DAY); } catch { /* not a page */ } }

const SOCIAL = /(^|\.)(facebook|instagram|tiktok|threads|x|twitter|linkedin|pinterest|snapchat|reddit)\.(com|net|it)$|(^|\.)(fb\.watch|fb\.me|pin\.it|t\.co|maps\.app\.goo\.gl)$|(^|\.)google\.[a-z.]+$/i;
const json = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
const hits = new Map(); const limited = id => { const now = Date.now(); const l = (hits.get(id) || []).filter(t => t > now - 600_000); l.push(now); hits.set(id, l); if (hits.size > 5000) hits.clear(); return l.length > 60; };
const asked = new Map(); // two phones asking for the same page at once: one visit

export async function handleFacts(req, res) {
  const user = await userFromRequest(req).catch(() => null); if (!user) return json(res, 401, { error: 'unauthorized' });
  if (limited(user)) return json(res, 429, { error: 'rate_limited' });
  const u = new URL(req.url, 'http://x').searchParams.get('url') || ''; let host;
  try { host = new URL(u).hostname; if (!/^https?:\/\//i.test(u) || u.length > 2048) throw new Error(); } catch { return json(res, 400, { error: 'bad_url' }); }
  if (SOCIAL.test(host)) return json(res, 200, {});
  const hit = kept.get(key(u)); if (hit && hit.exp > Date.now()) return json(res, 200, hit.value);
  const k = key(u); if (!asked.has(k)) asked.set(k, (async () => {
    try { const p = await politeHtml(u); const wall = isBlockText((p.html.match(/<title[^>]*>([^<]*)/i) || [])[1] || ''); return keep(u, wall ? (linkDay(u) ? { published: linkDay(u) } : {}) : factsOf(p.html, { url: p.url.href }), DAY); }
    catch { const at = moment(newsIndex()?.at(u)?.at || linkDay(u), Date.now()); return keep(u, at ? { published: at } : {}, 6 * 36e5); } finally { asked.delete(k); } })());
  return json(res, 200, await asked.get(k));
}
