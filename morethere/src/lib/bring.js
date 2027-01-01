// «Porta qui i tuoi salvati»: what you kept on Instagram, TikTok, Google Maps or in the browser, from the file those
// services give you. Read on this phone: only the links you choose are saved. Only what you saved is looked at, never
// what you watched, searched or liked. Tested in tests/collect.test.mjs.
import { canonicalUrl } from './foryou.js';

const SAVED = /saved|salvat|favou?rite|preferit|bookmark|segnalibr|reading.?list|collection/i; const NOT = /history|cronologia|search|ricerc|like|hashtag|sound|effect|suon|follow|login|watch/i;
const WANTED = /(saved|salvat|favou?rit|preferit|bookmark|segnalibr|pocket|raindrop|playlist|user_data|part_\d+).*\.(json|html?|csv|txt)$/i;
const decode = s => String(s || '').replace(/<[^>]*>/g, '').replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10) || 32)).replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' })[e]).replace(/\s+/g, ' ').trim();
// Instagram writes accents as if they were Latin-1.
const mend = s => { const t = String(s || ''); if (!/[\u00c2-\u00f4][\u0080-\u00bf]/.test(t) || /[^\u0000-\u00ff]/.test(t)) return t; try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(t, c => c.charCodeAt(0))); } catch { return t; } };
const web = u => { try { const x = new URL(String(u).trim()); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') && !x.username ? x.href : ''; } catch { return ''; } };
const when = v => { if (v == null || v === '') return null; const n = Number(v); const t = Number.isFinite(n) ? (n > 1e14 ? n / 1000 : n > 1e11 ? n : n * 1000) : Date.parse(String(v).replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d)/, '$1T$2')); return t > 9e11 && t < Date.now() + 864e5 ? t : null; };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const base = name => String(name || '').split('/').pop().replace(/\.[a-z]+$/i, '').replace(/[_]+/g, ' ').trim();
export const isMap = u => /^https?:\/\/((www\.)?google\.[a-z.]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps|maps\.apple\.com)/i.test(u);

function fromJson(data) {
  const out = []; const push = e => { const url = web(e.url); if (url) out.push({ title: '', note: '', folder: '', ...e, url }); };
  // A map of places: Google's «Saved Places.json».
  if (data?.type === 'FeatureCollection') { for (const f of data.features || []) { const p = f.properties || {}; push({ url: p.google_maps_url || p['Google Maps URL'], title: p.location?.name || p.name || p.Title || '', note: p.location?.address || '', at: when(p.date || p.Published) }); } return out; }
  const walk = (n, folder = '') => {
    if (Array.isArray(n)) { let f = folder; for (const x of n) { // Instagram's collections: a line with the name, then what is in it
      const name = x?.string_map_data && Object.values(x.string_map_data).find(v => v?.value && !v.href)?.value; const has = x?.string_map_data && Object.values(x.string_map_data).some(v => v?.href); if (name && !has) { f = mend(name); continue; } walk(x, f); } return; }
    if (!n || typeof n !== 'object') return;
    if (n.string_map_data || n.string_list_data) { const l = Object.values(n.string_map_data || n.string_list_data); const h = l.find(v => web(v?.href)); if (h) push({ url: h.href, by: mend(n.title && !/^collection$/i.test(n.title) ? n.title : h.value || ''), folder, at: when(l.find(v => v?.timestamp)?.timestamp) }); return; }
    const key = Object.keys(n).find(k => /^(href|link|url|uri|video ?link)$/i.test(k) && web(n[k])); const pick = re => { const k = Object.keys(n).find(x => re.test(x) && ['string', 'number'].includes(typeof n[x])); return k ? n[k] : ''; };
    if (key) { push({ url: n[key], title: mend(pick(/^(title|name|titolo|nome)$/i)), note: mend(pick(/^(note|comment|excerpt|description)$/i)), folder: mend(pick(/^(folder|collection|cartella)$/i)) || folder, at: when(pick(/^(date|timestamp|time_added|created|created_at|added)$/i)) }); return; }
    for (const [k, v] of Object.entries(n)) if (!NOT.test(k)) walk(v, folder);
  };
  // If some part says «saved» or «favourite», only that one is read.
  const parts = []; const find = (n, d = 0) => { if (!n || typeof n !== 'object' || Array.isArray(n) || d > 4) return; for (const [k, v] of Object.entries(n)) { if (NOT.test(k) && !SAVED.test(k)) continue; if (SAVED.test(k) && !NOT.test(k.replace(SAVED, ''))) parts.push(v); else find(v, d + 1); } }; find(data);
  if (parts.length) parts.forEach(p => walk(p)); else if (Array.isArray(data) || data?.items || data?.list) walk(data); return out;
}
function fromHtml(text) {
  const out = []; const stack = []; let by = ''; let open = ''; const re = /<h3[^>]*>([\s\S]*?)<\/h3>|<h2[^>]*>([\s\S]*?)<\/h2>|<dl[\s>]|<\/dl>|<a\s([^>]*)>([\s\S]*?)<\/a>/gi; let m;
  while ((m = re.exec(text))) {
    if (m[1] != null) open = decode(m[1]); else if (m[2] != null) by = decode(m[2]); else if (/^<dl/i.test(m[0])) { stack.push(open); open = ''; } else if (/^<\/dl/i.test(m[0])) stack.pop();
    else { const url = web(decode(m[3].match(/href="([^"]*)"/i)?.[1])); if (!url) continue; const t = decode(m[4]); const folder = [...stack].reverse().find(Boolean) || ''; out.push({ url, title: web(t) ? '' : t, note: '', by: web(t) ? by : '', folder: /^(bookmarks? bar|bookmarks? toolbar|barra dei (preferiti|segnalibri)|preferiti|other bookmarks|altri (preferiti|segnalibri)|favorites?|segnalibri|mobile bookmarks|bookmarks menu)$/i.test(folder) ? '' : folder, at: when(m[3].match(/(?:add_date|time_added)="(\d+)"/i)?.[1]) }); }
  }
  return out;
}
export function readCsv(text) {
  const rows = [[]]; let cell = ''; let q = false; const t = String(text).replace(/^\ufeff/, ''); const sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < t.length; i += 1) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i += 1; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === sep) { rows.at(-1).push(cell); cell = ''; } else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; rows.push([]); } else cell += c; }
  rows.at(-1).push(cell); return rows.filter(r => r.some(x => x.trim()));
}
function fromCsv(text, name) {
  const rows = readCsv(text); if (!rows.length) return []; const NAMES = { url: /^(url|link|href|item_content_url|indirizzo web)$/i, title: /^(title|titolo|titre|titel|t[ií]tulo|name|nome)$/i, note: /^(note|nota|notes|excerpt|comment|commento)$/i, folder: /^(folder|cartella|collection|raccolta)$/i, at: /^(time_added|created|created_at|date|data)$/i, video: /^(video id|id video)$/i };
  const h = rows.findIndex(r => r.some(c => NAMES.url.test(c.trim()) || NAMES.video.test(c.trim()))); const col = {}; if (h >= 0) for (const [k, re] of Object.entries(NAMES)) { const n = rows[h].findIndex(c => re.test(c.trim())); if (n >= 0) col[k] = n; } else { const n = (rows[0] || []).findIndex(c => web(c)); if (n < 0) return []; col.url = n; }
  const list = rows.slice(h + 1).map(r => { const g = k => (col[k] == null ? '' : (r[col[k]] || '').trim()); return { url: web(g('url')) || (g('video') ? web(`https://www.youtube.com/watch?v=${encodeURIComponent(g('video'))}`) : ''), title: web(g('title')) ? '' : g('title'), note: g('note'), folder: g('folder'), at: when(g('at')) }; }).filter(x => x.url);
  // A list of Google Maps or a playlist is a file of its own: its name is the name of the collection.
  const own = list.length && (col.video != null || list.filter(x => isMap(x.url)).length > list.length / 2); return own ? list.map(x => ({ ...x, folder: x.folder || base(name).replace(/[ -]*(videos?|video)$/i, '') })) : list;
}
/** The links in some text, one by one, each once. */
export const linksIn = text => [...new Set((String(text || '').match(/https?:\/\/[^\s<>"'«»]+/g) || []).map(u => web(u.replace(/[),.;:!?]+$/, ''))).filter(Boolean))];

/** What was kept, in one file. @returns [{ url, title, note, by, folder, at }] */
export function readSaved(name, text) {
  const t = String(text || ''); const s = t.trimStart(); if (/\.json$/i.test(name) || /^[[{]/.test(s)) { try { return fromJson(JSON.parse(s.replace(/^\ufeff/, ''))); } catch { /* not really json */ } }
  if (/\.html?$/i.test(name) || /^<(!doctype|html)/i.test(s)) return fromHtml(t); if (/\.csv$/i.test(name)) return fromCsv(t, name); return linksIn(t).map(url => ({ url, title: '', note: '', folder: '' }));
}
/** The files worth reading inside a .zip, taken out one at a time: a whole Instagram archive can be huge. */
export async function unzip(blob, want = n => WANTED.test(n), max = 60) {
  const buf = async (a, b) => new DataView(await blob.slice(a, b).arrayBuffer()); const tail = Math.max(0, blob.size - 65558 - 20); const d = await buf(tail, blob.size); let e = d.byteLength - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e -= 1; if (e < 0) throw new Error('not_zip');
  let n = d.getUint16(e + 10, true); let size = d.getUint32(e + 12, true); let off = d.getUint32(e + 16, true);
  if (off === 0xffffffff || n === 0xffff) { const l = e - 20; if (l >= 0 && d.getUint32(l, true) === 0x07064b50) { const at = Number(d.getBigUint64(l + 8, true)); const z = await buf(at, at + 56); n = Number(z.getBigUint64(32, true)); size = Number(z.getBigUint64(40, true)); off = Number(z.getBigUint64(48, true)); } }
  const c = await buf(off, off + size); const out = []; let p = 0; const dec = new TextDecoder();
  for (let k = 0; k < n && p + 46 <= c.byteLength && out.length < max; k += 1) {
    const method = c.getUint16(p + 10, true); let packed = c.getUint32(p + 20, true); const full = c.getUint32(p + 24, true); const nl = c.getUint16(p + 28, true), xl = c.getUint16(p + 30, true), cl = c.getUint16(p + 32, true); let at = c.getUint32(p + 42, true); const name = dec.decode(new Uint8Array(c.buffer, c.byteOffset + p + 46, nl));
    if (at === 0xffffffff || packed === 0xffffffff) { let x = p + 46 + nl; const end = x + xl; while (x + 4 <= end) { const id = c.getUint16(x, true), sz = c.getUint16(x + 2, true); if (id === 1) { let q = x + 4; if (full === 0xffffffff) q += 8; if (packed === 0xffffffff) { packed = Number(c.getBigUint64(q, true)); q += 8; } if (at === 0xffffffff) at = Number(c.getBigUint64(q, true)); break; } x += 4 + sz; } }
    p += 46 + nl + xl + cl; if (!want(name) || packed > 4e7 || full > 8e7) continue;
    const lh = await buf(at, at + 30); const from = at + 30 + lh.getUint16(26, true) + lh.getUint16(28, true); const raw = blob.slice(from, from + packed); if (method !== 0 && method !== 8) continue;
    out.push({ name, text: await (method === 0 ? raw : new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw')))).text() });
  }
  return out;
}
const SOURCE = [[/(^|\.)instagram\.com$/, 'Da Instagram'], [/(^|\.)tiktok(v)?\.com$/, 'Da TikTok'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'Da YouTube'], [/(^|\.)pinterest\.[a-z.]+$/, 'Da Pinterest']];
const sourceName = e => (isMap(e.url) ? 'Da Google Maps' : SOURCE.find(([re]) => re.test(host(e.url)))?.[1] || 'Dal browser');

/** What to bring in: no doubles, nothing you already have, by collection, the fullest first. `has(url)`: already yours. */
export function bringPlan(entries, has = () => false, max = 2000) {
  const seen = new Set(); let already = 0; const m = new Map();
  for (const e of entries) { const k = canonicalUrl(e.url); if (seen.has(k)) continue; seen.add(k); if (has(e.url)) { already += 1; continue; } const name = (e.folder || sourceName(e)).slice(0, 60); if (!m.has(name.toLowerCase())) m.set(name.toLowerCase(), { name, list: [] }); m.get(name.toLowerCase()).list.push(e); }
  const folders = [...m.values()].sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name)); let left = max; for (const f of folders) { f.list = f.list.slice(0, left); left -= f.list.length; } const keep = folders.filter(f => f.list.length); return { folders: keep, already, total: keep.reduce((n, f) => n + f.list.length, 0) };
}
/** Read whatever files the person chose, zip included. */
export async function readFiles(files) { const out = []; for (const f of files) { if (/\.zip$/i.test(f.name) || f.type === 'application/zip') { for (const x of await unzip(f)) out.push(...readSaved(x.name, x.text)); } else if (f.size < 8e7) out.push(...readSaved(f.name, await f.text())); } return out; }
