// Minimal production server for the built app (dist/): static files,
// SPA fallback, long caching for hashed assets, and security headers.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { brotliCompressSync, gzipSync, constants as zlib } from 'node:zlib';
import { handleFacts } from './facts.mjs';
import { handlePreview, handlePreviewImage, handleWhere, handleContext, handlePlace, handlePlaces, handleTowns, handleSuggest, handlePlacePhoto, handleSpot, handleForYou, handleUpdates, BOT_UA } from './preview.mjs';
import { startNews } from './news.mjs';
import { placeLinkPage } from './links.mjs';
import { handlePush } from './push.mjs';
import { handleDigest, handleDigestStatus } from './digest.mjs';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'dist');
const port = Number(process.env.PORT) || 8080;
const supabase = (process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const wss = supabase.replace(/^https:/, 'wss:');

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};
// The opening animation has a small inline script: allowed by its fingerprint, nothing else inline runs.
let inline = [];
try { inline = [...readFileSync(join(root, 'index.html'), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`); } catch { /* not built yet */ }
const headers = {
  'Content-Security-Policy': [
    "default-src 'self'",
    `connect-src 'self' ${supabase} ${wss} https://tiles.openfreemap.org`.trim(), // the streets of the map
    `script-src 'self' ${inline.join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    `img-src 'self' data: blob: ${supabase}`.trim(),
    `media-src 'self' data: blob: ${supabase}`.trim(), // voice notes and videos in the chats
    "manifest-src 'self'", "worker-src 'self'",
    "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(self)',
};

// Files are read and compressed once, then served from memory (the build is immutable).
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.svg', '.json', '.webmanifest', '.txt']);
const memo = new Map(); // file -> { raw, br, gz }
async function load(file) {
  let entry = memo.get(file);
  if (!entry) {
    const raw = await readFile(file);
    entry = { raw };
    if (COMPRESSIBLE.has(extname(file)) && raw.length > 1024) {
      entry.br = brotliCompressSync(raw, { params: { [zlib.BROTLI_PARAM_QUALITY]: 11, [zlib.BROTLI_PARAM_SIZE_HINT]: raw.length } });
      entry.gz = gzipSync(raw, { level: 9 });
    }
    memo.set(file, entry);
  }
  return entry;
}

async function send(req, res, file, cache) {
  const { raw, br, gz } = await load(file);
  const accept = String(req.headers['accept-encoding'] || '');
  const [body, encoding] = br && /\bbr\b/.test(accept) ? [br, 'br'] : gz && /\bgzip\b/.test(accept) ? [gz, 'gzip'] : [raw, null];
  res.writeHead(200, {
    ...headers,
    'Content-Type': types[extname(file)] || 'application/octet-stream',
    'Cache-Control': cache,
    'Content-Length': body.length,
    ...(br || gz ? { Vary: 'Accept-Encoding' } : {}),
    ...(encoding ? { 'Content-Encoding': encoding } : {}),
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
    // The iPhone app calls from its own address (capacitor://localhost). Every call still needs the user's token.
    if (path.startsWith('/api/') && req.headers.origin === 'capacitor://localhost') {
      res.setHeader('Access-Control-Allow-Origin', 'capacitor://localhost'); res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' }); return res.end(); }
    }
    if (path === '/api/preview' && req.method === 'GET') return await handlePreview(req, res);
    if (path === '/api/preview-image' && req.method === 'GET') return await handlePreviewImage(req, res);
    if (path === '/api/where' && req.method === 'GET') return await handleWhere(req, res);
    if (path === '/api/place' && req.method === 'GET') return await handlePlace(req, res);
    if (path === '/api/spot' && req.method === 'GET') return await handleSpot(req, res);
    if (path === '/api/places' && req.method === 'GET') return await handlePlaces(req, res);
    if (path === '/api/towns' && req.method === 'GET') return await handleTowns(req, res);
    if (path === '/api/suggest' && req.method === 'GET') return await handleSuggest(req, res);
    if (path === '/api/placephoto' && req.method === 'GET') return await handlePlacePhoto(req, res);
    if (path === '/api/foryou' && req.method === 'GET') return await handleForYou(req, res);
    if (path === '/api/updates' && req.method === 'GET') return await handleUpdates(req, res);
    if (path === '/api/facts' && req.method === 'GET') return await handleFacts(req, res);
    if (path === '/api/context' && req.method === 'GET') return await handleContext(req, res);
    if (path === '/api/digest' && req.method === 'POST') return await handleDigest(req, res);
    if (path === '/api/digest' && req.method === 'GET') return handleDigestStatus(req, res);
    if (path === '/api/push') return await handlePush(req, res);
    if (path === '/share-target' && req.method === 'POST') { req.resume(); res.writeHead(303, { Location: '/?share=1' }); return res.end(); }
    const file = normalize(join(root, path));
    if (file.startsWith(root) && path !== '/' && (await stat(file).catch(() => null))?.isFile()) {
      const cache = path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : path === '/sw.js' ? 'no-cache' : 'public, max-age=300';
      return await send(req, res, file, cache);
    }
    // A friend's places in a town: the same app, with the words the chats show under the link.
    const link = path.match(/^\/p\/([A-Za-z0-9_-]{24,64})\/?$/)?.[1];
    if (link && (req.method === 'GET' || req.method === 'HEAD')) {
      const html = Buffer.from(await placeLinkPage(readFileSync(join(root, 'index.html'), 'utf8'), link));
      res.writeHead(200, { ...headers, 'Content-Type': types['.html'], 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Content-Length': html.length }); return res.end(req.method === 'HEAD' ? undefined : html);
    }
    return await send(req, res, join(root, 'index.html'), 'no-cache');
  } catch {
    res.writeHead(500); res.end();
  }
}).listen(port, () => { console.log(`morethere listening on ${port}`); if (process.env.NEWS_LIST !== 'off') startNews({ userAgent: BOT_UA }); });
