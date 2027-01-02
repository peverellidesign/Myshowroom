// Link previews: GET /api/preview?url=... (signed-in users only).
//
// The page is fetched on the server because browsers block cross-origin reads.
// Safeguards against misuse as a proxy (SSRF):
//   * only http/https on the default ports, no credentials in the URL;
//   * every hostname is resolved and *all* its addresses must be public;
//     the connection is pinned to the address we checked (no DNS rebinding);
//   * redirects are re-checked hop by hop (max 3);
//   * 5 s timeout, 1.5 MB read limit, HTML only;
//   * per-user rate limit; results cached for an hour.

import { composeCards } from './src/lib/foryou.js';
import { newsIndex, newsWhole, robotsAllow, readable, headlineOf, sameNews, sameTelling, dayInUrl, hostOf } from './news.mjs';
import { judgeTown, townsFromNominatim, townsFromPhoton } from './src/lib/towns.js';
import { judge } from './src/lib/spots.js';
import { stripPromo, isBlockText, titleFromUrl, fold as foldText } from './src/lib/text.js';
import dns from 'node:dns/promises';
import net from 'node:net';
import http from 'node:http';
import https from 'node:https';

const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
const ALLOW_PRIVATE = process.env.PREVIEW_ALLOW_PRIVATE === '1'; // tests only
const MAX_BYTES = 1536 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = /^image\/(jpeg|png|webp|gif|avif)\b/i;
const TIMEOUT_MS = 5000;
// Who we are, on every request to someone else's server: a name and a page that explains it.
// Public APIs (OpenStreetMap, Wikipedia/Wikimedia, Photon) ask for exactly this.
export const ABOUT_URL = 'https://morethere-production.up.railway.app/support.html#siti';
export const BOT_UA = `morethere/1.0 (+${ABOUT_URL})`;

const tokenCache = new Map(); // token -> { userId, exp }
const resultCache = new Map(); // url -> { value, exp }
const hits = new Map(); // userId -> timestamps

function ipv4ToInt(ip) { return ip.split('.').reduce((a, b) => (a << 8) + Number(b), 0) >>> 0; }
function inV4(ip, cidr) {
  const [base, bits] = cidr.split('/');
  const mask = bits === '0' ? 0 : (~0 << (32 - Number(bits))) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}
const V4_BLOCK = ['0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '172.16.0.0/12',
  '192.0.0.0/24', '192.0.2.0/24', '192.168.0.0/16', '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/4', '240.0.0.0/4'];

export function isPublicAddress(ip) {
  if (net.isIPv4(ip)) return !V4_BLOCK.some(c => inV4(ip, c));
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPublicAddress(mapped[1]);
    if (v === '::' || v === '::1') return false;
    if (/^f[cd]/.test(v) || /^fe[89ab]/.test(v) || /^ff/.test(v) || v.startsWith('64:ff9b:') || v.startsWith('2001:db8')) return false;
    return true;
  }
  return false;
}

async function resolvePublic(hostname, lookup = dns.lookup) {
  const addrs = await lookup(hostname, { all: true, verbatim: true });
  if (!addrs.length) throw new Error('unresolvable');
  if (!ALLOW_PRIVATE && !addrs.every(a => isPublicAddress(a.address))) throw new Error('blocked_address');
  return addrs[0];
}

/** Every hop, the first and each redirect: scheme, credentials and port, then the address it resolves to, before any connection. */
export async function guardHop(url, lookup = dns.lookup) { checkUrl(url); return resolvePublic(url.hostname, lookup); }
function fetchOnce(url, kind = 'html') {
  return new Promise(async (resolve, reject) => {
    let target;
    try { target = await guardHop(url); } catch (e) { return reject(e); }
    const lib = url.protocol === 'https:' ? https : http;
    const req = lib.request(url, {
      method: 'GET',
      timeout: TIMEOUT_MS,
      // Pin the connection to the address we checked. Node may ask for the list form.
      lookup: (_h, o, cb) => (o?.all ? cb(null, [{ address: target.address, family: target.family }]) : cb(null, target.address, target.family)),
      headers: {
        'User-Agent': `Mozilla/5.0 (compatible; morethere-preview/1.0; +${ABOUT_URL})`,
        Accept: kind === 'image' ? 'image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.9' : kind === 'json' ? 'application/json' : 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', // the standard browser list: some sites (Euronews) refuse a narrower one
        'Accept-Language': 'it,en;q=0.8',
      },
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve({ redirect: new URL(res.headers.location, url) });
      }
      const type = String(res.headers['content-type'] || '');
      const okType = kind === 'image' ? IMAGE_TYPES.test(type) : kind === 'json' ? /json/i.test(type) : kind === 'txt' ? /^text\/plain/i.test(type) : /text\/html|application\/xhtml/i.test(type);
      if (res.statusCode !== 200 || !okType) { res.resume(); return reject(Object.assign(new Error(`not_${kind}`), { status: res.statusCode })); }
      const limit = kind === 'image' ? MAX_IMAGE_BYTES : MAX_BYTES;
      if (Number(res.headers['content-length'] || 0) > limit && kind === 'image') { res.destroy(); return reject(new Error('too_large')); }
      const chunks = []; let size = 0; let truncated = false;
      res.on('data', c => { size += c.length; if (size > limit) { truncated = true; res.destroy(); } else chunks.push(c); });
      res.on('close', () => (kind === 'image' && truncated ? reject(new Error('too_large')) : resolve({ body: Buffer.concat(chunks), type })));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}

function checkUrl(u) {
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('bad_scheme');
  if (u.username || u.password) throw new Error('credentials');
  if (u.port && !['80', '443'].includes(u.port) && !ALLOW_PRIVATE) throw new Error('bad_port');
}

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', ndash: '–', mdash: '—', hellip: '…',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', euro: '€', copy: '©', deg: '°', middot: '·', bull: '•',
  agrave: 'à', aacute: 'á', egrave: 'è', eacute: 'é', igrave: 'ì', iacute: 'í', ograve: 'ò', oacute: 'ó', ugrave: 'ù', uacute: 'ú',
  ccedil: 'ç', ntilde: 'ñ', auml: 'ä', ouml: 'ö', uuml: 'ü', szlig: 'ß',
};
// Entities are decoded twice: some sites encode them twice ("&amp;nbsp;").
const decode = s => decodeOnce(decodeOnce(s));
const decodeOnce = s => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&([a-z]+);/gi, (m, n) => { const v = ENTITIES[n.toLowerCase()]; return v === undefined ? m : n[0] === n[0].toUpperCase() && n.length > 4 ? v.toUpperCase() : v; })
  .replace(/\s+/g, ' ').trim();

function meta(html, keys) {
  for (const key of keys) {
    const re = new RegExp(`<meta\\b[^>]*(?:property|name)\\s*=\\s*["']${key}["'][^>]*>`, 'i');
    const tag = html.match(re)?.[0];
    const content = tag?.match(/content\s*=\s*("([^"]*)"|'([^']*)')/i);
    if (content) return decode(content[2] ?? content[3] ?? '');
  }
  return '';
}

export function parsePreview(html) {
  // The whole <head>: some builders (Wix, Shopify) put hundreds of KB of
  // scripts before the og: tags.
  const end = html.search(/<\/head>/i);
  const head = end > 0 ? html.slice(0, end) : html;
  const title = meta(head, ['og:title', 'twitter:title']) || decode(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
  const description = meta(head, ['og:description', 'twitter:description', 'description']);
  const site = meta(head, ['og:site_name', 'application-name']);
  const image = meta(head, ['og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src'])
    || decode(head.match(/<link\b[^>]*rel\s*=\s*["']image_src["'][^>]*>/i)?.[0]?.match(/href\s*=\s*("([^"]*)"|'([^']*)')/i)?.slice(2).find(Boolean) || '');
  return { title: title.slice(0, 300), description: description.slice(0, 600), site: site.slice(0, 80), image };
}

// Sites that serve automated visitors an empty page but publish oEmbed,
// the official way to describe a link (title, author, thumbnail).
const OEMBED = [
  [/^(www\.|m\.|music\.)?youtube\.com$|^youtu\.be$/, 'https://www.youtube.com/oembed?format=json&url='],
  [/^(www\.)?vimeo\.com$/, 'https://vimeo.com/api/oembed.json?url='],
  [/^open\.spotify\.com$/, 'https://open.spotify.com/oembed?url='],
  [/^(www\.)?soundcloud\.com$/, 'https://soundcloud.com/oembed?format=json&url='],
  [/^(www\.)?flickr\.com$|^flic\.kr$/, 'https://www.flickr.com/services/oembed/?format=json&url='],
  [/^(www\.)?tiktok\.com$/, 'https://www.tiktok.com/oembed?url='],
];

async function getJson(raw) {
  let url = new URL(raw);
  for (let hop = 0; hop <= 3; hop++) {
    checkUrl(url);
    const r = await fetchOnce(url, 'json');
    if (r.redirect) { url = r.redirect; continue; }
    return JSON.parse(new TextDecoder('utf-8').decode(r.body));
  }
  throw new Error('too_many_redirects');
}

async function fromOembed(endpoint, pageUrl) {
  const d = await getJson(endpoint);
  const clean = v => (typeof v === 'string' ? decode(v) : '');
  return {
    title: clean(d.title).slice(0, 300),
    description: (clean(d.description) || (d.author_name ? `${clean(d.author_name)}` : '')).slice(0, 600),
    site: clean(d.provider_name).slice(0, 80),
    image: typeof d.thumbnail_url === 'string' ? d.thumbnail_url : '',
    url: pageUrl,
  };
}

function absolute(src, base) {
  if (!src) return '';
  try { const u = new URL(src, base); return ['http:', 'https:'].includes(u.protocol) && u.href.length <= 2048 ? u.href : ''; } catch { return ''; }
}

async function previewUncached(raw, hop = fetchOnce) {
  let url = new URL(raw);
  const provider = OEMBED.find(([host]) => host.test(url.hostname));
  if (provider) {
    try {
      const v = await fromOembed(provider[1] + encodeURIComponent(url.href), url.href);
      if (v.title || v.image) return { ...v, image: absolute(v.image, url) };
    } catch { /* fall back to the page itself */ }
  }
  for (let n = 0; n <= 3; n++) {
    checkUrl(url);
    const r = await hop(url);
    if (r.redirect) { url = r.redirect; continue; }
    const charset = r.type.match(/charset=([\w-]+)/i)?.[1] || 'utf-8';
    let text;
    try { text = new TextDecoder(charset).decode(r.body); } catch { text = new TextDecoder('utf-8').decode(r.body); }
    const parsed = parsePreview(text);
    let value = { ...parsed, image: absolute(parsed.image, url), url: url.href };
    // Missing title or image: try the oEmbed description the page links to.
    if (!value.title || !value.image) {
      const tag = text.slice(0, 1_000_000).match(/<link\b[^>]*type\s*=\s*["']application\/json\+oembed["'][^>]*>/i)?.[0];
      const href = tag?.match(/href\s*=\s*("([^"]*)"|'([^']*)')/i);
      const endpoint = absolute(href ? decode(href[2] ?? href[3] ?? '') : '', url);
      if (endpoint) {
        try {
          const o = await fromOembed(endpoint, url.href);
          value = { ...value, title: value.title || o.title, description: value.description || o.description, site: value.site || o.site, image: value.image || absolute(o.image, url) };
        } catch { /* keep what we have */ }
      }
    }
    return value;
  }
  throw new Error('too_many_redirects');
}

// Social posts describe themselves badly: Facebook puts view and reaction
// counts, the whole post and the author in one title; Instagram writes
// 'Name on Instagram: "…"'. Turn that into a short title, the post as the
// description, and who posted it.
const SOCIAL = [[/(^|\.)facebook\.com$|^fb\.watch$|^fb\.me$/, 'Facebook'], [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)threads\.(net|com)$/, 'Threads']];
const STATS = /^(visualizzazioni|reazioni|commenti|condivisioni|mi piace|views|reactions|comments|shares|likes|plays|riproduzioni)\b/i;
/** For tests: the same page reading with a stand-in for the network (each hop still goes through guardHop there). */
export const previewWith = (raw, hop) => previewUncached(raw, hop);
export function shortTitle(text, max = 80) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  // The first sentence; an emoji (🇮🇹, ✨) often ends one in social captions.
  const sentence = t.match(/^(.{20,}?(?:[.!?…]|\p{Extended_Pictographic}|\p{Regional_Indicator}{2}))\s/u)?.[1];
  if (sentence && sentence.length <= max) return sentence;
  const cut = t.slice(0, max - 1);
  return (cut.lastIndexOf(' ') > 40 ? cut.slice(0, cut.lastIndexOf(' ')) : cut).replace(/[\s,;:.\-–—|]+$/, '') + '…';
}
export function tidyPreview(v, pageUrl) {
  const host = new URL(pageUrl).hostname.replace(/^(www|m|web|l)\./, '');
  const network = SOCIAL.find(([re]) => re.test(host))?.[1] || '';
  let title = (v.title || '').trim(); let description = (v.description || '').trim(); let author = '';
  if (network) {
    const parts = title.split(/\s+\|\s+/).filter(Boolean);
    while (parts.length > 1 && STATS.test(parts[0])) parts.shift();
    if (parts.length > 1) author = parts.pop();
    title = parts.join(' | ');
    const ig = title.match(/^(.+?) (?:on|su) (?:Instagram|Threads)\s*[:·]\s*["“]([\s\S]*?)["”]?\s*$/);
    if (ig) { author = author || ig[1]; title = ig[2]; }
    if (/^(facebook|instagram|threads|log in|accedi|login)\b/i.test(title) || STATS.test(title)) title = '';
    if (author && /^(facebook|instagram|threads)$/i.test(author)) author = '';
  }
  // TikTok, YouTube and the like answer bots with their own generic page ("TikTok - Make Your Day"):
  // that title is not the post's, so the app keeps its own label ("Video su TikTok").
  if (/(^|\.)(tiktok\.com|youtube\.com|youtu\.be|pinterest\.[a-z.]+|x\.com|twitter\.com|linkedin\.com)$/.test(host)
    && /^(tiktok( - make your day)?|youtube|pinterest|x|twitter|linkedin|log in|sign up|accedi|iscriviti)\b[^a-z]*$/i.test(title)) title = '';
  if (/^tiktok - make your day$/i.test(description)) description = '';
  description = stripPromo(description);
  if (title.length > 90) { if (description.length < title.length) description = title; title = shortTitle(title); }
  return { ...v, title, description, site: network || v.site, author: author.slice(0, 80) };
}

// A page that answers with an anti-bot wall: what is public about it instead. Its headline from the open news
// list (the same link, or the same site and the words of the link), and how other newsrooms titled the same
// story. Nothing of the wall is kept.
const slugWords = url => foldText(titleFromUrl(url)).split(/\s+/).filter(w => w.length >= 3);
const shareOf = (a, b) => { const B = new Set(foldText(b).split(/[^a-z0-9]+/)); const A = a.filter(Boolean); return A.length ? A.filter(w => B.has(w)).length / A.length : 0; };
export async function publicCoverage(raw) {
  const news = newsIndex(); const none = { headline: '', source: '', at: 0, others: [] };
  if (!news) return none;
  const host = hostOf(raw); const words = slugWords(raw).slice(0, 10);
  const own = news.at(raw) || (words.length >= 3 ? news.story({ title: titleFromUrl(raw) }, { max: 40 }).filter(c => hostOf(c.url) === host && shareOf(words, c.title) >= 0.6)[0] : null);
  if (!own) return none;
  const others = []; for (const c of news.story({ title: own.title }, { self: own.url })) { const source = hostOf(c.url); if (source !== host && !others.some(o => o.source === source || sameNews(o.title, c.title, 0.7))) others.push({ title: c.title, source }); if (others.length === 3) break; }
  return { headline: own.title, source: host, at: own.at, others };
}

export async function fetchPreview(raw) {
  const key = new URL(raw).href;
  const cached = resultCache.get(key);
  if (cached && cached.exp > Date.now()) return cached.value;
  const found = await previewUncached(raw);
  let value = tidyPreview(found, found.url || raw);
  if (isBlockText(value.title) || isBlockText(value.description)) {
    const cov = await publicCoverage(found.url || raw).catch(() => ({ headline: '' }));
    value = { ...value, title: cov.headline || titleFromUrl(found.url || raw), description: '', blocked: true };
  }
  if (resultCache.size > 500) resultCache.delete(resultCache.keys().next().value);
  resultCache.set(key, { value, exp: Date.now() + 3600_000 });
  return value;
}

export async function fetchImage(raw) {
  let url = new URL(raw);
  for (let hop = 0; hop <= 3; hop++) {
    checkUrl(url);
    const r = await fetchOnce(url, 'image');
    if (r.redirect) { url = r.redirect; continue; }
    return r;
  }
  throw new Error('too_many_redirects');
}

async function userFromToken(token) {
  const c = tokenCache.get(token);
  if (c && c.exp > Date.now()) return c.userId;
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  const user = await res.json();
  if (tokenCache.size > 1000) tokenCache.clear();
  tokenCache.set(token, { userId: user.id, exp: Date.now() + 300_000 });
  return user.id;
}

function rateLimited(userId) {
  const now = Date.now();
  const list = (hits.get(userId) || []).filter(t => t > now - 600_000);
  list.push(now);
  hits.set(userId, list);
  return list.length > 60;
}

const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

// Node http handler (also mounted in the Vite dev server).
export async function handlePreview(req, res) {
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const userId = token && await userFromToken(token);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    if (rateLimited(userId)) return json(res, 429, { error: 'rate_limited' });
    const target = new URL(req.url, 'http://x').searchParams.get('url') || '';
    if (!/^https?:\/\//i.test(target) || target.length > 2048) return json(res, 400, { error: 'bad_url' });
    return json(res, 200, await fetchPreview(target));
  } catch {
    return json(res, 200, { title: '', description: '', site: '' });
  }
}

// GET /api/preview-image?url=... — the page's cover image, fetched with the same
// safeguards, so the browser can store it as a private photo of the item.
const commonsCache = new Map();
export async function handlePreviewImage(req, res) {
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const userId = token && await userFromToken(token);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    if (rateLimited(userId)) return json(res, 429, { error: 'rate_limited' });
    const target = new URL(req.url, 'http://x').searchParams.get('url') || '';
    if (!/^https?:\/\//i.test(target) || target.length > 2048) return json(res, 400, { error: 'bad_url' });
    // Commons pictures for places are the same for everyone: kept here a day, so Wikimedia sees each once.
    const commons = /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//.test(target);
    const kept = commons && commonsCache.get(target);
    const img = kept && kept.exp > Date.now() ? kept.img : await fetchImage(target);
    if (commons && !kept) { if (commonsCache.size > 300) commonsCache.delete(commonsCache.keys().next().value); commonsCache.set(target, { img, exp: Date.now() + 86_400_000 }); }
    res.writeHead(200, {
      'Content-Type': img.type.split(';')[0],
      'Content-Length': img.body.length,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    });
    return res.end(img.body);
  } catch {
    return json(res, 422, { error: 'image_unavailable' });
  }
}

// ---- "Sono qui": GET /api/where?lat=..&lon=.. -> { place, area, country } ----
// The phone's position, read once with the person's consent, becomes a city
// name. Coordinates are rounded to ~1 km before leaving our server, the map
// service sees our server (not the person), and nothing is stored here.
const GEOCODER = process.env.GEOCODER_URL || 'https://nominatim.openstreetmap.org/reverse';
const whereCache = new Map();
const whereHits = new Map();
function whereLimited(userId) {
  const now = Date.now();
  const list = (whereHits.get(userId) || []).filter(t => t > now - 600_000);
  list.push(now);
  whereHits.set(userId, list);
  return list.length > 20;
}
// The public geocoder allows one request per second for the whole app: everyone waits in one line. What a person is
// looking at now (`soon`) goes before the places being put on a map; a line too long is refused, never sent in a burst.
let lastGeocode = 0; const geoLine = []; let geoWorking = false; const GEO_GAP = Number(process.env.GEOCODER_GAP_MS) || 1100;
export function geocoderTurn(soon = true) {
  if (geoLine.length >= (soon ? 60 : 40)) return Promise.reject(new Error('geocoder_busy'));
  return new Promise(go => {
    const k = soon ? geoLine.findIndex(x => !x.soon) : -1; if (k >= 0) geoLine.splice(k, 0, { go, soon }); else geoLine.push({ go, soon });
    if (geoWorking) return; geoWorking = true;
    (async () => { while (geoLine.length) { const wait = lastGeocode + GEO_GAP - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait)); lastGeocode = Date.now(); geoLine.shift().go(); } geoWorking = false; })();
  });
}
export async function placeFrom(lat, lon) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = whereCache.get(key);
  if (hit) return hit;
  await geocoderTurn();
  const q = `?format=jsonv2&zoom=10&accept-language=it&lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}`;
  const res = await fetch(GEOCODER + q, { headers: { 'User-Agent': BOT_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error('geocoder');
  const data = await res.json();
  const a = data.address || {};
  const place = a.city || a.town || a.village || a.municipality || a.hamlet || a.suburb || a.county || data.name || '';
  const out = { place: String(place).slice(0, 80), area: String(a.state || a.region || '').slice(0, 80), country: String(a.country || '').slice(0, 80) };
  if (whereCache.size > 2000) whereCache.clear();
  whereCache.set(key, out);
  return out;
}
export async function handleWhere(req, res) {
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const userId = token && await userFromToken(token);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    if (whereLimited(userId)) return json(res, 429, { error: 'rate_limited' });
    const sp = new URL(req.url, 'http://x').searchParams;
    const lat = Number(sp.get('lat')), lon = Number(sp.get('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return json(res, 400, { error: 'bad_position' });
    const out = await placeFrom(lat, lon);
    return json(res, out.place ? 200 : 404, out.place ? out : { error: 'no_place' });
  } catch {
    return json(res, 502, { error: 'geocoder_unavailable' });
  }
}

// ---- Mappa degli amici: GET /api/place?q=Firenze -> { lat, lon } ----------
// Only a city name goes out (the one friends already see), never a person's
// position. The answer is the city's centre, public information, cached here.
const SEARCHER = process.env.GEOCODER_SEARCH_URL || 'https://nominatim.openstreetmap.org/search';
const placeCache = new Map();
const placeHits = new Map();
export async function coordsOf(name) {
  const key = String(name || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 80);
  if (!key) return null;
  if (placeCache.has(key)) return placeCache.get(key);
  await geocoderTurn();
  const q = `?format=jsonv2&limit=1&accept-language=it&q=${encodeURIComponent(key)}`;
  const res = await fetch(SEARCHER + q, { headers: { 'User-Agent': BOT_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error('geocoder');
  const hit = (await res.json())[0];
  const out = hit ? { lat: Math.round(Number(hit.lat) * 100) / 100, lon: Math.round(Number(hit.lon) * 100) / 100 } : null;
  if (out && (!Number.isFinite(out.lat) || !Number.isFinite(out.lon))) return null;
  if (placeCache.size > 5000) placeCache.clear();
  placeCache.set(key, out);
  return out;
}
export async function handlePlace(req, res) {
  try {
    const userId = await userFromRequest(req);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    const now = Date.now();
    const list = (placeHits.get(userId) || []).filter(t => t > now - 600_000); list.push(now); placeHits.set(userId, list);
    if (list.length > 120) return json(res, 429, { error: 'rate_limited' });
    const q = new URL(req.url, 'http://x').searchParams.get('q') || '';
    if (!q.trim() || q.length > 80) return json(res, 400, { error: 'bad_place' });
    const out = await coordsOf(q);
    return json(res, out ? 200 : 404, out || { error: 'no_place' });
  } catch {
    return json(res, 502, { error: 'geocoder_unavailable' });
  }
}

// ---- The street map: GET /api/spot?name=Trattoria Masuelli&city=Milano -> sure | maybe | none ----
// Where a saved place is. Only its public name and the city go out, from our server, one at a time; the answer is
// public information (OpenStreetMap, ODbL) and is kept here so that nobody asks for it twice.
const spotCache = new Map(); const spotHits = new Map(); const spotBusy = new Map();
export async function findSpot(name, city) {
  const n = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 60); const key = `${n.toLowerCase()}|${String(city).trim().toLowerCase()}`;
  const hit = spotCache.get(key); if (hit && (hit.out.state !== 'none' || Date.now() - hit.at < 7 * 864e5)) return hit.out;
  if (spotBusy.has(key)) return spotBusy.get(key);
  const work = (async () => {
    const c = await coordsOf(city); if (!c) return { state: 'none' };
    const ask = async q => {
      await geocoderTurn(false);
      const box = [c.lon - .35, c.lat + .27, c.lon + .35, c.lat - .27].map(x => x.toFixed(2)).join(',');
      const res = await fetch(`${SEARCHER}?format=jsonv2&limit=6&addressdetails=1&accept-language=it&bounded=1&viewbox=${box}&q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': BOT_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error('geocoder'); return judge(n, await res.json());
    };
    let out = await ask(n);
    // «Tempio Kinkaku-ji» is written there without «Tempio»: once more, without the first word.
    const rest = n.split(' ').slice(1).join(' '); if (out.state === 'none' && rest.length > 4) out = await ask(rest);
    if (spotCache.size > 20000) spotCache.clear(); spotCache.set(key, { at: Date.now(), out }); return out;
  })().finally(() => spotBusy.delete(key));
  spotBusy.set(key, work); return work;
}
export async function handleSpot(req, res) {
  try {
    const userId = await userFromRequest(req);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    const now = Date.now(); const list = (spotHits.get(userId) || []).filter(t => t > now - 600_000); list.push(now); spotHits.set(userId, list);
    if (list.length > 80) return json(res, 429, { error: 'rate_limited' });
    const sp = new URL(req.url, 'http://x').searchParams; const name = (sp.get('name') || '').trim(), city = (sp.get('city') || '').trim();
    if (name.length < 3 || name.length > 60 || city.length < 2 || city.length > 80) return json(res, 400, { error: 'bad_place' });
    return json(res, 200, await findSpot(name, city));
  } catch (e) {
    return json(res, e?.message === 'geocoder_busy' ? 503 : 502, { error: 'geocoder_unavailable' });
  }
}

// ---- @ in chat: GET /api/places?q=Firuz Milano -> [{ name, address, kind }] ----
// What you type after @ becomes a search for real places (OpenStreetMap). Only the
// words you typed go out, from our server; nothing about you, nothing stored here.
const KINDS = { restaurant: 'Ristorante', cafe: 'Caffè', bar: 'Bar', pub: 'Pub', fast_food: 'Street food', ice_cream: 'Gelateria', bakery: 'Panetteria', pastry: 'Pasticceria', hotel: 'Hotel', hostel: 'Ostello', guest_house: 'B&B', museum: 'Museo', gallery: 'Galleria', attraction: 'Da vedere', viewpoint: 'Panorama', park: 'Parco', beach: 'Spiaggia', theatre: 'Teatro', cinema: 'Cinema', nightclub: 'Locale', wine: 'Enoteca', marketplace: 'Mercato', books: 'Libreria', clothes: 'Negozio', place_of_worship: 'Chiesa', castle: 'Castello', monument: 'Monumento', city: 'Città', town: 'Città', village: 'Paese' };
const placesCache = new Map();
const placesHits = new Map();
// Nominatim's rules forbid search-as-you-type, so the @ search uses Photon (komoot), an OpenStreetMap
// search built for it. Fair use: at least 3 letters, a pause in typing on the phone, answers cached here.
const PHOTON = process.env.PHOTON_URL || 'https://photon.komoot.io/api/';
const PHOTON_KINDS = { amenity: 1, tourism: 1, shop: 1, leisure: 1, historic: 1, craft: 1 };
export function photonPlaces(geo) {
  return (geo?.features || []).map(f => {
    const a = f.properties || {};
    const street = [a.street, a.housenumber].filter(Boolean).join(' ');
    const address = [street, a.city || a.town || a.village || a.district].filter(Boolean).join(', ') || [a.state, a.country].filter(Boolean).join(', ');
    const [lon, lat] = f.geometry?.coordinates || []; const at = Number.isFinite(lat) && Number.isFinite(lon) ? { lat: +lat.toFixed(5), lng: +lon.toFixed(5) } : {};
    return { name: String(a.name || '').trim().slice(0, 80), address: address.slice(0, 120), kind: PHOTON_KINDS[a.osm_key] ? KINDS[a.osm_value] || '' : '', ...at };
  }).filter((p, i, all) => p.name && all.findIndex(o => o.name === p.name && o.address === p.address) === i);
}
// With a city (public, never where you are) only what is in and around it.
export async function searchPlaces(text, city = '') {
  const key = String(text || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 80);
  if (key.length < 3) return [];
  const c = city ? await coordsOf(city) : null; const near = c ? `&lat=${c.lat}&lon=${c.lon}&bbox=${[c.lon - .35, c.lat - .27, c.lon + .35, c.lat + .27].map(x => x.toFixed(2)).join(',')}` : '';
  const memo = key + near; if (placesCache.has(memo)) return placesCache.get(memo);
  const res = await fetch(`${PHOTON}?limit=6${near}&q=${encodeURIComponent(key)}`, { headers: { 'User-Agent': BOT_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error('geocoder');
  const out = photonPlaces(await res.json());
  if (placesCache.size > 3000) placesCache.clear();
  placesCache.set(memo, out);
  return out;
}
// ---- Any town: GET /api/towns?q=Monticello -> { towns: [{ name, area, cc, kind, lat, lng }] } ----
// While you type, Photon (built for it). When you ask for one town (`sure`), or Photon does not answer, Nominatim, one
// question at a time and first in Italy. Only the name of the town goes out; the answer is kept for everybody.
const townsCache = new Map();
export async function findTowns(text, sure = false) {
  const q = String(text || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (q.length < (sure ? 2 : 3)) return [];
  const key = `${sure ? '!' : ''}${q.toLowerCase()}`; if (townsCache.has(key)) return townsCache.get(key);
  const get = async url => { const r = await fetch(url, { headers: { 'User-Agent': BOT_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(7000) }); if (!r.ok) throw new Error('geocoder'); return r.json(); };
  const named = async extra => { await geocoderTurn(false); return townsFromNominatim(await get(`${SEARCHER}?format=jsonv2&limit=12&addressdetails=1&accept-language=it&featureType=settlement${extra}&q=${encodeURIComponent(q)}`)); };
  let out;
  if (sure) { out = await named('&countrycodes=it'); if (judgeTown(q, out).state !== 'sure') out = [...out, ...await named('')]; }
  else out = townsFromPhoton(await get(`${PHOTON}?limit=12&lat=43.5&lon=11.5&zoom=6&location_bias_scale=0.4&osm_tag=place:city&osm_tag=place:town&osm_tag=place:village&osm_tag=place:hamlet&q=${encodeURIComponent(q)}`));
  if (townsCache.size > 20000) townsCache.clear(); townsCache.set(key, out); return out;
}
export async function handleTowns(req, res) {
  try {
    const userId = await userFromRequest(req);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    const now = Date.now(); const list = (placesHits.get(userId) || []).filter(t => t > now - 600_000); list.push(now); placesHits.set(userId, list);
    if (list.length > 90) return json(res, 429, { error: 'rate_limited' });
    const sp = new URL(req.url, 'http://x').searchParams; const q = (sp.get('q') || '').trim();
    if (q.length < 2 || q.length > 60) return json(res, 400, { error: 'bad_query' });
    return json(res, 200, { towns: await findTowns(q, sp.get('sure') === '1') });
  } catch (e) { return json(res, e?.message === 'geocoder_busy' ? 503 : 502, { error: 'geocoder_unavailable' }); }
}

export async function handlePlaces(req, res) {
  try {
    const userId = await userFromRequest(req);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    const now = Date.now();
    const list = (placesHits.get(userId) || []).filter(t => t > now - 600_000); list.push(now); placesHits.set(userId, list);
    if (list.length > 90) return json(res, 429, { error: 'rate_limited' });
    const sp = new URL(req.url, 'http://x').searchParams; const q = sp.get('q') || '', city = (sp.get('city') || '').trim();
    if (q.trim().length < 3 || q.length > 80 || city.length > 80) return json(res, 400, { error: 'bad_query' });
    return json(res, 200, { places: await searchPlaces(q, city) });
  } catch {
    return json(res, 502, { error: 'geocoder_unavailable' });
  }
}

// ---- Scelti per te: GET /api/suggest?city=Istanbul&kinds=cafe,museum -> { places } ----
// The kinds of places you like (worked out on your phone from your own discoveries:
// no AI) become a search for real places in the city you're going to (OpenStreetMap).
// Only the city name and the kinds go out; ranked here with simple rules of ours.
export const SUGGEST_KINDS = {
  restaurant: { osm: ['[amenity=restaurant]'], phrase: 'restaurant', label: 'Ristorante' },
  cafe: { osm: ['[amenity=cafe]'], phrase: 'cafe', label: 'Caffè' },
  bar: { osm: ['[amenity~"^(bar|pub)$"]'], phrase: 'bar', label: 'Bar' },
  sweets: { osm: ['[amenity=ice_cream]', '[shop~"^(pastry|confectionery)$"]'], phrase: 'pastry shop', label: 'Dolci' },
  museum: { osm: ['[tourism~"^(museum|gallery)$"]'], phrase: 'museum', label: 'Museo' },
  view: { osm: ['[tourism=viewpoint]'], phrase: 'viewpoint', label: 'Panorama' },
  nature: { osm: ['[leisure~"^(park|garden)$"]'], phrase: 'park', label: 'Parco' },
  books: { osm: ['[shop=books]'], phrase: 'bookshop', label: 'Libreria' },
  market: { osm: ['[amenity=marketplace]'], phrase: 'market', label: 'Mercato' },
  sights: { osm: ['[tourism=attraction]', '[historic~"^(castle|monument|palace|fort|archaeological_site)$"]'], phrase: 'attraction', label: 'Da vedere' },
  design: { osm: ['[shop~"^(interior_decoration|furniture|art|second_hand)$"]'], phrase: 'design shop', label: 'Design' },
  hotel: { osm: ['[tourism=hotel]'], phrase: 'hotel', label: 'Hotel' },
};
// Specific tastes read from your discoveries (sushi, vino, vegano…): an OSM place that matches one ranks higher.
export const SUGGEST_CUES = {
  sushi: t => /sushi|japanese/.test(t.cuisine || ''), ramen: t => /ramen|noodle|japanese/.test(t.cuisine || ''),
  pizza: t => /pizza/.test(t.cuisine || ''), pasta: t => /italian|pasta/.test(t.cuisine || ''),
  burger: t => /burger/.test(t.cuisine || ''), seafood: t => /seafood|fish/.test(t.cuisine || ''),
  vegan: t => /yes|only/.test(t['diet:vegan'] || '') || /vegan/.test(t.cuisine || ''), vegetarian: t => /yes|only/.test(t['diet:vegetarian'] || '') || /vegetarian/.test(t.cuisine || ''),
  coffee: t => /coffee/.test(t.cuisine || '') || /specialty|roast/i.test(t.name || ''), brunch: t => /brunch|breakfast/.test(t.cuisine || ''),
  wine: t => /wine/.test(t.drink || '') || t['drink:wine'] === 'yes' || /wine|enoteca|vino/i.test(t.name || ''), cocktail: t => /cocktail/.test(t.cuisine || '') || t['drink:cocktail'] === 'yes' || /cocktail/i.test(t.name || ''),
  beer: t => t.microbrewery === 'yes' || t['drink:craft_beer'] === 'yes' || /brew|birr/i.test(t.name || ''), icecream: t => t.amenity === 'ice_cream' || /ice_cream/.test(t.cuisine || ''),
  rooftop: t => /roof/i.test(t.name || '') || t.roof === 'yes', art: t => t.tourism === 'gallery' || /art/.test(t.museum || ''),
  history: t => !!t.historic || /history/.test(t.museum || ''), vintage: t => t.shop === 'second_hand' || /vintage/i.test(t.name || ''),
};
// A place that is closed, a chain or a placeholder is not a discovery.
const closedTag = t => Object.keys(t).some(k => /^(disused|abandoned|demolished|was|razed):/.test(k)) || /^(closed|off)$/i.test(t.opening_hours || '');
const OVERPASS = process.env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter';
const suggestCache = new Map();
const suggestHits = new Map();
const distM = (a, b) => { const R = 6371000, t = Math.PI / 180; const x = (b.lon - a.lon) * t * Math.cos((a.lat + b.lat) / 2 * t), y = (b.lat - a.lat) * t; return Math.hypot(x, y) * R; };
// How good a place looks from its own public data, for everyone alike: cared for (site, hours, photo), close to the
// centre; a chain counts less. Being on Wikidata/Wikipedia helps a little, no longer enough to beat a place that fits
// what you love (that part is scored on the phone, src/lib/places.js).
export const baseRank = (tags, d, radius) => (tags.wikidata ? 1.5 : 0) + (tags.wikipedia ? 0.5 : 0) + (tags.website || tags['contact:website'] ? 1 : 0) + (tags.opening_hours ? 0.3 : 0) + (tags['name:en'] ? 0.2 : 0) + (tags.image || tags.wikimedia_commons ? 0.3 : 0) + (tags.description ? 0.2 : 0)
  + (tags.brand || tags['brand:wikidata'] ? -3 : 0) + 1.2 * Math.max(0, 1 - d / radius);
export const cuesOf = tags => Object.keys(SUGGEST_CUES).filter(c => SUGGEST_CUES[c](tags));
// A picture for a place, only from Wikimedia Commons (free licences): the place's own OpenStreetMap tag,
// or its Wikidata entry (P18), looked up for a whole city in one request. Never copied from other sites.
export const commonsPhoto = file => { const f = String(file || '').replace(/^(File|Image|File):/i, '').trim(); return f && /\.(jpe?g|png|webp)$/i.test(f) ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f.replace(/ /g, '_'))}?width=720` : ''; };
export const photoOfTags = t => {
  if (/^File:/i.test(t.wikimedia_commons || '')) return commonsPhoto(t.wikimedia_commons);
  const img = String(t.image || '');
  if (/^File:/i.test(img)) return commonsPhoto(img);
  const m = img.match(/^https:\/\/(?:commons\.wikimedia\.org\/wiki\/File:|upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/)([^/?#]+)/i);
  return m ? commonsPhoto(decodeURIComponent(m[1])) : '';
};
async function wikidataPhotos(ids) {
  const out = {}; const list = [...new Set(ids)].filter(x => /^Q\d+$/.test(x)).slice(0, 50);
  if (!list.length) return out;
  const res = await fetch(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=${list.join('|')}`, { headers: { 'User-Agent': BOT_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) return out;
  const ents = (await res.json()).entities || {};
  for (const [id, e] of Object.entries(ents)) { const f = e?.claims?.P18?.[0]?.mainsnak?.datavalue?.value; if (f) out[id] = commonsPhoto(f); }
  return out;
}
// A place without its own picture: free photos on Wikimedia Commons taken right there. One whose file
// name carries the place's name (within 80 m) wins; otherwise the closest one, only if within 25 m.
const placePhotoCache = new Map();
const foldName = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nameWords = name => foldName(name).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !/^(restaurante|ristorante|restaurant|cafe|caffe|bar|taberna|tasca|trattoria|osteria|pizzeria)$/.test(w));
// Openverse: Creative Commons pictures from Flickr and many open archives, only licences that allow any use.
// A result counts only if its title carries the place's name.
export function chooseOpenverse(name, results) {
  const words = nameWords(name); if (!words.length) return '';
  const hit = (results || []).find(r => r.thumbnail && /^https:\/\//.test(r.thumbnail) && words.some(w => foldName(r.title).includes(w)));
  return hit ? hit.thumbnail : '';
}
async function openversePhoto(name, city) {
  const q = `${name} ${city}`.trim();
  const res = await fetch(`${process.env.OPENVERSE_URL || 'https://api.openverse.org/v1/images/'}?license_type=commercial&page_size=10&q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': BOT_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) return '';
  return chooseOpenverse(name, (await res.json())?.results);
}
export function choosePlacePhoto(name, hits) {
  const words = foldName(name).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !/^(restaurante|ristorante|restaurant|cafe|caffe|bar|taberna|tasca|trattoria|osteria|pizzeria)$/.test(w));
  const files = (hits || []).filter(h => /\.(jpe?g|png|webp)$/i.test(h.title || '')).sort((a, b) => a.dist - b.dist);
  const named = files.find(h => h.dist <= 80 && words.some(w => foldName(h.title).includes(w)));
  const near = files.find(h => h.dist <= 25);
  const pick = named || near;
  return pick ? commonsPhoto(pick.title) : '';
}
export async function placePhoto(name, lat, lon, city = '') {
  const key = `${foldName(name)}@${lat.toFixed(4)},${lon.toFixed(4)}`;
  const hit = placePhotoCache.get(key);
  if (hit && hit.exp > Date.now()) return hit.url;
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&list=geosearch&gsnamespace=6&gsradius=80&gslimit=30&format=json&gscoord=${lat.toFixed(5)}|${lon.toFixed(5)}`, { headers: { 'User-Agent': BOT_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
  const geo = res.ok ? await res.json().catch(() => null) : null;
  let url = choosePlacePhoto(name, geo?.query?.geosearch);
  if (!url) url = await openversePhoto(name, city).catch(() => '');
  if (placePhotoCache.size > 5000) placePhotoCache.clear();
  // Found, or a clean «nothing here»: a week. A busy or failing service: try again in an hour.
  placePhotoCache.set(key, { url, exp: Date.now() + (url || res.ok ? 7 * 86_400_000 : 3600_000) });
  return url;
}
const photoHits = new Map();
export async function handlePlacePhoto(req, res) {
  try {
    const userId = await userFromRequest(req);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    const now = Date.now();
    const list = (photoHits.get(userId) || []).filter(t => t > now - 600_000); list.push(now); photoHits.set(userId, list);
    if (list.length > 60) return json(res, 429, { error: 'rate_limited' });
    const q = new URL(req.url, 'http://x').searchParams;
    const name = (q.get('name') || '').slice(0, 80); const lat = Number(q.get('lat')); const lon = Number(q.get('lon'));
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return json(res, 400, { error: 'bad_query' });
    const city = (q.get('city') || '').slice(0, 60);
    const url = await placePhoto(name, lat, lon, city);
    return json(res, 200, { photo: url || null });
  } catch {
    return json(res, 502, { error: 'unavailable' });
  }
}
const addressOf = t => [[t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), t['addr:district'] || t['addr:suburb']].filter(Boolean).join(', ');
export const POOL_PER_KIND = 6; // best by public data
export const POOL_PER_CUE = 2; // plus the best few for each narrower taste, so rare tastes are covered
export const POOL_MAX_PER_KIND = 10;
export const SUGGEST_RADIUS = 6000;
async function overpassFor(center, kinds, radius) {
  const parts = kinds.map((k, i) => `(${SUGGEST_KINDS[k].osm.map(f => `nwr${f}["name"](around:${radius},${center.lat},${center.lon});`).join('')})->.k${i};.k${i} out center tags 120;`).join('');
  const res = await fetch(OVERPASS, { method: 'POST', headers: { 'User-Agent': BOT_UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(`[out:json][timeout:25];${parts}`), signal: AbortSignal.timeout(26000) });
  if (!res.ok) throw new Error('overpass');
  const els = (await res.json()).elements || [];
  const kindOf = t => kinds.find(k => SUGGEST_KINDS[k].osm.some(f => { const m = f.match(/^\[(\w+)(=|~)"?([^"\]]+)"?\]$/); return m && t[m[1]] && (m[2] === '=' ? t[m[1]] === m[3] : new RegExp(m[3]).test(t[m[1]])); }));
  return els.map(e => { const t = e.tags || {}; const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon; const kind = kindOf(t); if (!kind || !t.name || lat == null) return null;
    if (closedTag(t)) return null;
    return { name: String(t['name:it'] || t['name:en'] || t.name).slice(0, 80), kind, address: addressOf(t).slice(0, 120), lat, lon, photo: photoOfTags(t), wikidata: /^Q\d+$/.test(t.wikidata || '') ? t.wikidata : '', cues: cuesOf(t), base: +baseRank(t, distM(center, { lat, lon }), radius).toFixed(2) }; }).filter(Boolean);
}
async function nominatimFor(city, kinds) {
  const out = [];
  for (const k of kinds) {
    await geocoderTurn();
    const q = `?format=jsonv2&limit=8&extratags=1&addressdetails=1&accept-language=it&q=${encodeURIComponent(`${SUGGEST_KINDS[k].phrase} in ${city}`)}`;
    const res = await fetch(SEARCHER + q, { headers: { 'User-Agent': BOT_UA, Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) continue;
    for (const h of await res.json()) { const t = h.extratags || {}; const a = h.address || {}; const name = String(h.name || '').trim(); if (!name || closedTag(t)) continue;
      out.push({ name: name.slice(0, 80), kind: k, address: [[a.road, a.house_number].filter(Boolean).join(' '), a.suburb].filter(Boolean).join(', ').slice(0, 120), lat: Number(h.lat), lon: Number(h.lon), cues: cuesOf(t), base: (t.wikidata ? 1.5 : 0) + (t.website ? 1 : 0) }); }
  }
  return out;
}
/**
 * A limited, varied set of public candidates for a city, the same for everyone: per kind the best few by public
 * data plus the best two for each narrower taste. Duplicates (same name within 90 m) and places outside the
 * radius, also from the fallback geocoder, are dropped. The phone personalises from here.
 */
export function composePool(found, center, { perKind = POOL_PER_KIND, perCue = POOL_PER_CUE, maxPerKind = POOL_MAX_PER_KIND, radius = SUGGEST_RADIUS } = {}) {
  const inside = found.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon) && (!center || distM(center, p) <= radius));
  const uniq = [];
  for (const p of inside.sort((a, b) => b.base - a.base || (a.name < b.name ? -1 : 1))) if (!uniq.some(q => q.name.toLowerCase() === p.name.toLowerCase() && distM(q, p) < 90)) uniq.push(p);
  const out = [];
  for (const k of Object.keys(SUGGEST_KINDS)) {
    const list = uniq.filter(p => p.kind === k); const take = list.slice(0, perKind);
    for (const c of Object.keys(SUGGEST_CUES)) list.filter(p => p.cues.includes(c) && !take.includes(p)).slice(0, perCue).forEach(p => take.length < maxPerKind && take.push(p));
    out.push(...take);
  }
  return out;
}
export async function cityCandidates(city) {
  const key = city.trim().toLowerCase();
  const hit = suggestCache.get(key);
  if (hit && hit.at > Date.now() - 86_400_000) return hit.places;
  const center = await coordsOf(city);
  if (!center) return [];
  const kinds = Object.keys(SUGGEST_KINDS);
  let found = [];
  try { found = await overpassFor(center, kinds, SUGGEST_RADIUS); } catch { found = []; }
  if (found.length < 4) { try { found = found.concat(await nominatimFor(city, ['restaurant', 'cafe', 'sights'])); } catch { /* keep what we have */ } }
  const pool = composePool(found, center);
  const need = pool.filter(p => !p.photo && p.wikidata).map(p => p.wikidata);
  const wd = need.length ? await wikidataPhotos(need).catch(() => ({})) : {};
  const places = pool.map(p => ({ name: p.name, kind: p.kind, label: SUGGEST_KINDS[p.kind].label, address: p.address, lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), cues: p.cues, base: p.base, ...((p.photo || wd[p.wikidata]) ? { photo: p.photo || wd[p.wikidata] } : {}) }));
  if (suggestCache.size > 500) suggestCache.clear();
  suggestCache.set(key, { at: Date.now(), places });
  return places;
}
/** GET /api/suggest?city=… → { places, center? } Only the city is read: kinds or tastes sent by older apps are ignored. */
export async function handleSuggest(req, res) {
  try {
    const userId = await userFromRequest(req);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    const now = Date.now();
    const list = (suggestHits.get(userId) || []).filter(t => t > now - 600_000); list.push(now); suggestHits.set(userId, list);
    if (list.length > 30) return json(res, 429, { error: 'rate_limited' });
    const city = (new URL(req.url, 'http://x').searchParams.get('city') || '').trim();
    if (city.length < 2 || city.length > 80) return json(res, 400, { error: 'bad_query' });
    return json(res, 200, { places: await cityCandidates(city) });
  } catch {
    return json(res, 502, { error: 'places_unavailable' });
  }
}

// ---- shared with digest.mjs -------------------------------------------------
export async function userFromRequest(req) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return token ? userFromToken(token) : null;
}

// A page's HTML for summaries. Same safety rules as previews: public
// addresses only, size and time limits, redirects re-checked.
export async function pageHtml(raw) {
  let url = new URL(raw);
  for (let n = 0; n <= 3; n++) {
    checkUrl(url);
    const r = await fetchOnce(url);
    if (r.redirect) { url = r.redirect; continue; }
    const charset = r.type.match(/charset=([\w-]+)/i)?.[1] || 'utf-8';
    try { return { html: new TextDecoder(charset).decode(r.body), url: url.href }; } catch { return { html: new TextDecoder('utf-8').decode(r.body), url: url.href }; }
  }
  throw new Error('too_many_redirects');
}

// The readable text of an HTML page: no scripts, styles, menus or markup.
export function htmlText(html, max = 20000) {
  const body = html.replace(/^[\s\S]*?<body\b[^>]*>/i, '');
  return body
    .replace(/<(script|style|noscript|svg|template|iframe|nav|footer|header|form|aside|button|select|figure|figcaption)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(p|span|div)\b[^>]*class\s*=\s*["'][^"']*(caption|didascalia|credit|photo-credit)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|br|section|article|tr|td|blockquote)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .split('\n').map(l => decode(l)).filter(l => l.length > 1).join('\n')
    .slice(0, max);
}
export { decode as decodeEntities, meta as metaContent };

// ---- "Contesto": GET /api/context?topic=Nvidia -> { topic, text, source, url } ----
// The opening sentence of the Italian Wikipedia article about a subject, as
// background for "Perché ti interessa". Only the subject's name leaves our
// server (to Wikipedia); answers are cached for a day.
const contextCache = new Map();
export async function topicContext(topic) {
  const key = topic.toLowerCase();
  const hit = contextCache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value;
  let value = null;
  try {
    const j = await getJson(`https://it.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic.replace(/\s+/g, '_'))}`);
    if (j?.type === 'standard' && j.extract) {
      const clean = j.extract.replace(/\s*\[[^\]]*\]/g, '').replace(/\s*\([^)]*\)/g, '').replace(/\s+([,.;:])/g, '$1').replace(/\s+/g, ' ').trim();
      const first = clean.match(/^(.{20,}?[.!?])(\s|$)/)?.[1] || '';
      // The field it works in ("attiva nel settore dei semiconduttori") and its short description.
      const sector = clean.match(/(?:attiv[aoei]|operante|specializzat[aoei]|leader|che opera)\s+(?:principalmente\s+)?(?:nel|nei|nell'|nella|negli|nelle)\s+(?:settore|campo|mercato|ambito)\s+(?:dei|delle|della|del|degli|dell')\s*([^,.;]{3,50})/i)?.[1]
        || clean.match(/(?:settore|campo|ambito)\s+(?:dei|delle|della|del|degli|dell')\s*([^,.;]{3,50})/i)?.[1] || '';
      // Without a stated sector, the description often says it: "azienda … di intelligenza artificiale".
      const desc = (j.description || '').trim();
      const field = sector.replace(/\s+(con sede|con|che|e con)\b.*$/i, '').trim()
        || (/^(club|squadra|società sportiva)/i.test(desc) ? 'sport' : (desc.match(/^(?:azienda|società|impresa|gruppo|marchio|startup|casa)[^,]*?\bdi\s+([^,;]{3,50})$/i)?.[1] || ''));
      if (first && first.length <= 260) value = { topic: j.title || topic, text: first, description: desc.slice(0, 80), sector: field, source: 'Wikipedia', url: j.content_urls?.mobile?.page || j.content_urls?.desktop?.page || '' };
    }
  } catch { /* no context */ }
  if (contextCache.size > 1000) contextCache.clear();
  contextCache.set(key, { value, exp: Date.now() + 86_400_000 });
  return value;
}
export async function handleContext(req, res) {
  try {
    const userId = await userFromRequest(req);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    if (rateLimited(userId)) return json(res, 429, { error: 'rate_limited' });
    const topic = (new URL(req.url, 'http://x').searchParams.get('topic') || '').trim();
    if (!/^[\p{L}\p{N}][\p{L}\p{N} .'’&-]{1,58}$/u.test(topic)) return json(res, 400, { error: 'bad_topic' });
    const value = await topicContext(topic);
    return value ? json(res, 200, value) : json(res, 404, { error: 'no_context' });
  } catch {
    return json(res, 502, { error: 'unavailable' });
  }
}

// ---- «Per te»: GET /api/foryou?t=Rolex|Nvidia&city=Como&cues=wine -> { cards } ------
// Only what is new today: the latest Italian news about the subjects you save most
// (news.mjs: the open GDELT list, searched in our own memory), and, in the city where you are or are going,
// a few typical places to eat that are not tourist traps (OpenStreetMap, our own rules).
// No AI, no encyclopedias. Only subject and city names leave our server.
const forYouCache = new Map();
// Typical, not mainstream: names and cuisines of the place (osteria, trattoria, cucina
// regionale), no chains, no landmarks famous enough to have their own encyclopedia page.
const TYPICAL_NAME = /\b(osteria|hostaria|trattoria|locanda|taverna|bacaro|enoteca|cantina|crotto|agriturismo|bottega|vineria|antica|vecchia|da [A-ZÀ-Ý][a-zà-ÿ]+|meyhane|lokanta|izakaya|bistrot|bouchon|tasca|taberna|mesón|fonda|bodega)\b/i;
const TYPICAL_CUISINE = /regional|local|traditional|italian_regional|lombard|piedmont|ligur|tuscan|roman|venet|emilian|sicil|apulian|sardin|neapolitan|friul|trentin|turkish|ottoman|basque|catalan|provencal|lyonnais|kaiseki|izakaya/i;
export function gemScore(t) {
  if (t.brand || t['brand:wikidata'] || t.franchise) return -99;
  if (/^(fast_food|food_court)$/.test(t.amenity || '')) return -99;
  if (/burger|kebab|fast|chicken|donut|bubble_tea/i.test(t.cuisine || '')) return -99;
  return (TYPICAL_NAME.test(t.name || '') ? 3 : 0) + (TYPICAL_CUISINE.test(t.cuisine || '') ? 2.5 : 0)
    + (t.website || t['contact:website'] ? 0.6 : 0) + (t.opening_hours ? 0.4 : 0) + (t.phone || t['contact:phone'] ? 0.2 : 0)
    - (t.wikidata || t.wikipedia ? 2.5 : 0) - (t.tourism ? 1.5 : 0) - (t['name:en'] && t['name:en'] !== t.name ? 0.8 : 0)
    - (/^(pizza|italian)$/.test(t.cuisine || '') && !TYPICAL_NAME.test(t.name || '') ? 0.5 : 0);
}
const CUISINE_IT = { regional: 'cucina del territorio', local: 'cucina del territorio', italian: 'cucina italiana', pizza: 'pizzeria', seafood: 'pesce', fish: 'pesce', japanese: 'cucina giapponese', turkish: 'cucina turca', french: 'cucina francese', spanish: 'cucina spagnola', greek: 'cucina greca', vegetarian: 'vegetariano', vegan: 'vegano' };
const cuisineIt = c => { const first = String(c || '').split(/[;,]/)[0].trim().toLowerCase(); if (!first) return ''; if (CUISINE_IT[first]) return CUISINE_IT[first]; const r = first.match(/^(lombard|piedmontese|ligurian|tuscan|roman|venetian|emilian|sicilian|apulian|sardinian|neapolitan)/); return r ? `cucina ${{ lombard: 'lombarda', piedmontese: 'piemontese', ligurian: 'ligure', tuscan: 'toscana', roman: 'romana', venetian: 'veneta', emilian: 'emiliana', sicilian: 'siciliana', apulian: 'pugliese', sardinian: 'sarda', neapolitan: 'napoletana' }[r[1]]}` : ''; };
const kindIt = n => (n.match(/\b(osteria|hostaria|trattoria|locanda|taverna|bacaro|enoteca|cantina|crotto|agriturismo|vineria|bistrot)\b/i)?.[1] || '').replace(/^./, c => c.toUpperCase());
export function gemCards(elements, city, center, max = 3) {
  const seen = new Set();
  return (elements || []).map(e => { const t = e.tags || {}; const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon; if (!t.name || lat == null || closedTag(t)) return null; return { t, lat, lon, s: gemScore(t) - (center ? Math.min(1.5, distM(center, { lat, lon }) / 3000) : 0) }; })
    .filter(x => x && x.s > 1.5).sort((a, b) => b.s - a.s)
    .filter(x => { const k = x.t.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, max)
    .map(({ t, lat, lon }) => { const site = t.website || t['contact:website'] || ''; const addr = addressOf(t);
      return { kind: 'place', title: String(t.name).slice(0, 80), url: /^https?:\/\//.test(site) ? site : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${t.name} ${addr} ${city}`)}`,
        text: [kindIt(t.name) || 'Ristorante', cuisineIt(t.cuisine), addr].filter(Boolean).join(' · ').slice(0, 160), city, lat, lon, source: 'OpenStreetMap' }; });
}
async function gemsIn(city) {
  const key = `gems|${city.toLowerCase()}`;
  const hit = forYouCache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value;
  let value = [];
  try {
    const center = await coordsOf(city);
    if (center) {
      const q = `[out:json][timeout:20];nwr[amenity=restaurant]["name"](around:4000,${center.lat},${center.lon});out center tags 300;`;
      const res = await fetch(OVERPASS, { method: 'POST', headers: { 'User-Agent': BOT_UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(22000) });
      if (res.ok) value = gemCards((await res.json()).elements, city.split(',')[0].trim(), center, 4);
    }
  } catch { value = []; }
  forYouCache.set(key, { value, exp: Date.now() + 24 * 3600_000 });
  return value;
}
// ---- News: only links that open ----------------------------------------------------------------
// Before a newspaper's link is shown we open it once, like a reader with our name on the door: robots.txt first,
// at most one page a second per site, the answer kept for a day. What does not open for everyone is not shown.
const shut = new Map(); const isShut = url => { const s = shut.get(hostOf(url)); return !!s && s.n >= 3 && s.exp > Date.now(); };
const robotsCache = new Map(); const opened = new Map(); const siteTurn = new Map();
async function robotsOf(origin) {
  const hit = robotsCache.get(origin); if (hit && hit.exp > Date.now()) return hit.txt;
  let txt = null; // null: no answer, stay out
  try {
    let url = new URL('/robots.txt', origin);
    for (let n = 0; n <= 3 && txt === null; n++) { const r = await fetchOnce(url, 'txt'); if (r.redirect) { url = r.redirect; continue; } txt = r.body.toString('utf8').slice(0, 200_000); }
  } catch (e) { if (e.status === 200 || (e.status >= 400 && e.status < 500 && e.status !== 429)) txt = ''; } // no such file: no rules
  if (robotsCache.size > 2000) robotsCache.clear();
  robotsCache.set(origin, { txt, exp: Date.now() + (txt === null ? 1800_000 : DAY_MS) });
  return txt;
}
const DAY_MS = 24 * 3600_000;
async function politeTurn(host) { const at = Math.max(Date.now(), (siteTurn.get(host) || 0) + 1000); siteTurn.set(host, at); if (siteTurn.size > 2000) siteTurn.clear(); const wait = at - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait)); }
/** A page read with the site's own rules: robots.txt first, one page a second per site. Throws «robots» when it says no. */
export async function politeHtml(raw) {
  let url = new URL(raw); let html = '';
  for (let n = 0; n <= 3 && !html; n++) {
    checkUrl(url);
    const rules = await robotsOf(url.origin); if (rules === null || !robotsAllow(rules, url.pathname + url.search)) throw new Error('robots');
    await politeTurn(url.hostname);
    const r = await fetchOnce(url);
    if (r.redirect) { url = r.redirect; continue; }
    const charset = r.type.match(/charset=([\w-]+)/i)?.[1] || 'utf-8';
    try { html = new TextDecoder(charset).decode(r.body); } catch { html = new TextDecoder('utf-8').decode(r.body); }
  }
  return { html, url };
}
/** The card of an article anyone can open: { title, url, source, at }, or null. */
export async function openArticle(c) {
  const door = hostOf(c.url);
  const hit = opened.get(c.url); if (hit && hit.exp > Date.now()) return hit.value;
  let value = null, sure = true, refused = false;
  try {
    const { html, url } = await politeHtml(c.url);
    const page = html && url.pathname.length >= 6 && url.protocol === 'https:' ? readable(html, { title: c.title, meta }) : { ok: false };
    if (page.ok) {
      // The day the article came out: what the page says; else the day in its link.
      const inUrl = dayInUrl(url.href); const at = page.at ? Math.min(page.day && page.at <= c.at && c.at - page.at < DAY_MS ? c.at : page.at, c.at) : inUrl && c.at - inUrl < 2 * DAY_MS ? c.at : inUrl;
      const host = hostOf(url.href); const site = decode(page.site || '').trim();
      if (at) value = { title: (headlineOf(decode(page.title), host) || c.title).slice(0, 200), url: url.href, source: site && site.length <= 32 && !/[|:]/.test(site) ? site : host, at };
    }
  } catch (e) { sure = refused = e.message === 'robots' || (e.status >= 400 && e.status < 500 && e.status !== 404 && e.status !== 410); if (!sure) sure = e.status === 404 || e.status === 410; }
  // A site that turns us away three times in a row is left alone for the rest of the day.
  if (value) shut.delete(door); else if (refused) shut.set(door, { n: (shut.get(door)?.n || 0) + 1, exp: Date.now() + DAY_MS });
  if (shut.size > 2000) shut.clear(); if (opened.size > 4000) opened.clear();
  opened.set(c.url, { value, exp: Date.now() + (value ? DAY_MS : sure ? 6 * 3600_000 : 600_000) });
  return value;
}
// The first `want` candidates that open and pass `keep`, a few pages at a time and never more than `tries`;
// one piece of news once, whoever tells it.
async function openFirst(list, want, keep = () => true, tries = 9, same = sameTelling) {
  const out = []; let queue = [...list]; let left = tries;
  while (queue.length && out.length < want && left > 0) {
    queue = queue.filter(c => !isShut(c.url));
    const batch = []; const later = [];
    for (const c of queue) (batch.length < Math.min(left, want - out.length) && !batch.some(o => same(o, c)) ? batch : later).push(c);
    left -= batch.length;
    (await Promise.all(batch.map(openArticle))).forEach((card, i) => { if (card && keep(card) && !out.some(o => o.card.url === card.url || sameNews(o.card.title, card.title))) out.push({ card, from: batch[i] }); });
    queue = later.filter(c => !out.some(o => same(o.from, c)));
  }
  return out.slice(0, want).map(o => o.card);
}

// Today's news, newest first. The cache is per Rome calendar day and lasts an hour, so the carousel follows the
// day as it goes and starts again after midnight (the phone keeps only its own day).
const romeDay = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date(t));
// `story`: what follows an article you saved (the same story only); else a subject you keep saving.
// `once`: a name saved a single time, whose news must share another word with that save.
// `theme`: one of your themes, the closest to your saves first, then the best of the day (NewsIndex.best); `want` of them.
export async function newsToday({ topic, words, story, once, theme, want = 3 }) {
  const news = newsIndex(); if (!news) return [];
  const day = romeDay(Date.now()); const key = `news|${day}|${story ? 's' : once ? 'x' : theme ? `th${want}` : 't'}|${topic}|${words.join(' ')}`.toLowerCase();
  const hit = forYouCache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value;
  const since = Date.now() - 26 * 3600_000; const today = l => l.filter(c => romeDay(c.at) === day);
  const found = story ? news.story({ title: words.join(' ') }, { since }).filter(c => !c.same)
    : theme ? [...today(news.theme(topic, { words, since })).slice(0, 3), ...news.best(topic, { words, since, max: 40 }).filter(c => c.hits >= 2 && !c.far)] : news.subject(topic, { words, since, strict: once });
  const list = today(found).filter((c, i, l) => l.findIndex(x => x.url === c.url) === i); if (story) list.sort((a, b) => b.at - a.at);
  const value = (await openFirst(list, theme ? want : story || once ? 2 : 3, c => romeDay(c.at) === day, theme ? want * 2 + 2 : once ? 4 : 6, theme ? (a, b) => news.sameEvent(a.title, b.title) : undefined)).map(c => ({ kind: 'news', ...c, topic, rank: story ? 0 : theme ? 2 : 1 }));
  forYouCache.set(key, { value, exp: Date.now() + 3600_000 });
  return value;
}
// What follows your discoveries first; then your themes share the places left. The same piece of news once.
const ENOUGH = 18;
export async function carouselNews(topics) {
  const lists = await Promise.all(topics.filter(t => !t.theme).map(newsToday));
  const themes = topics.filter(t => t.theme); const left = ENOUGH - lists.flat().length;
  if (themes.length && left > 0) { const want = Math.min(6, Math.max(2, Math.ceil(left / themes.length))); lists.push(...await Promise.all(themes.map(t => newsToday({ ...t, want })))); }
  const kept = []; return lists.map(l => l.filter(c => !kept.some(k => sameNews(k.title, c.title)) && kept.push(c)));
}
// «Aggiornamenti»: what came out after an article, about the same story, newest first, only links that open.
// Kept 30 minutes; `fresh=1` (the refresh button) looks again at most once a minute per story.
async function latestNews({ title, lead, since, fresh }) {
  const news = newsIndex(); const key = `upd|${title}|${lead}|${since}`.toLowerCase();
  const hit = forYouCache.get(key);
  if (hit && (fresh ? Date.now() - hit.at < 60_000 : hit.exp > Date.now())) return hit.value;
  // The closest articles of the same story, then the newest of those; the same news told by others is no update.
  const list = news.story({ title, lead }, { since }).filter(c => !c.same).sort((a, b) => b.at - a.at);
  const value = (await openFirst(list, 3, c => c.at >= since)).sort((a, b) => b.at - a.at);
  forYouCache.set(key, { value, at: Date.now(), exp: Date.now() + (newsWhole() ? 30 : 1) * 60_000 });
  return value;
}
const plainWords = (raw, max) => String(raw || '').split('|').map(w => w.trim()).filter(w => /^[\p{L}\p{N}]{2,24}$/u.test(w)).slice(0, max);
export async function handleUpdates(req, res) {
  try {
    const userId = await userFromRequest(req);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    if (rateLimited(userId)) return json(res, 429, { error: 'rate_limited' });
    if (!newsIndex()) return json(res, 503, { error: 'starting' });
    const sp = new URL(req.url, 'http://x').searchParams;
    // The words of the article's headline and of its public summary, one by one: never a note, a link or who asks.
    const title = plainWords(sp.get('q'), 24); const lead = plainWords(sp.get('d'), 24);
    if (title.length < 2) return json(res, 400, { error: 'bad_query' });
    if (forYouCache.size > 800) forYouCache.clear();
    if (sp.get('exact') === '1') { const c = newsIndex().headline(title.join(' ')); return json(res, 200, { card: c ? await openArticle(c) : null }); }
    const day = /^\d{4}-\d\d-\d\d$/.test(sp.get('since') || '') ? Date.parse(sp.get('since')) || 0 : 0;
    return json(res, 200, { cards: await latestNews({ title: title.join(' '), lead: lead.join(' '), since: Math.min(day, Date.now()), fresh: sp.get('fresh') === '1' }), at: Date.now() });
  } catch {
    return json(res, 502, { error: 'unavailable' });
  }
}
export async function handleForYou(req, res) {
  try {
    const userId = await userFromRequest(req);
    if (!userId) return json(res, 401, { error: 'unauthorized' });
    if (rateLimited(userId)) return json(res, 429, { error: 'rate_limited' });
    const sp = new URL(req.url, 'http://x').searchParams;
    // «Rolex~orologi,acciaio» (a subject and what the saved articles say about it), «Ciro Grillo~s,Ciro,Grillo,appello» (a story), «Lisbona~x,ristoranti» (one save only), «Design~t,lampade,interni» (a theme).
    const topics = (sp.get('t') || '').split('|').map(t => { const [name, more = ''] = t.split('~'); const ws = more.split(','); const story = ws[0] === 's', once = ws[0] === 'x', theme = ws[0] === 't'; return { topic: name.trim().replace(/^#/, ''), story, once, theme, words: plainWords((story || once || theme ? ws.slice(1) : ws).join('|'), 24) }; })
      .filter(t => /^[\p{L}\p{N}][\p{L}\p{N} .'’&-]{1,40}$/u.test(t.topic) && (!t.story || t.words.length >= 2) && (!t.once || t.words.length)).slice(0, 16);
    const city = (sp.get('city') || '').trim();
    const okCity = city.length >= 2 && city.length <= 80 && /^[\p{L}\p{N} ,.'’-]+$/u.test(city);
    if (!topics.length && !okCity) return json(res, 400, { error: 'bad_query' });
    if (forYouCache.size > 800) forYouCache.clear();
    const [places, lists] = await Promise.all([okCity ? gemsIn(city) : Promise.resolve([]), carouselNews(topics)]);
    // A place first when you are somewhere, then news, one subject after another (src/lib/foryou.js).
    return json(res, 200, { cards: composeCards(places, lists) });
  } catch {
    return json(res, 502, { error: 'unavailable' });
  }
}
