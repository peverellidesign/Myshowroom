// What the server reads of a saved page for its drawings: once, with the site's rules, and only for who is signed in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';

const seen = []; let rules = 'User-agent: *\nDisallow: /privato';
const site = createServer((req, res) => { seen.push([req.url, req.headers['user-agent']]);
  if (req.url === '/auth/v1/user') return /buono/.test(req.headers.authorization || '') ? res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"id":"u1"}') : res.writeHead(401).end();
  if (req.url === '/robots.txt') return res.writeHead(200, { 'Content-Type': 'text/plain' }).end(rules);
  if (req.url.startsWith('/chiuso')) return res.writeHead(403).end();
  res.writeHead(200, { 'Content-Type': 'text/html' }).end(`<html><head><title>Un articolo</title><script type="application/ld+json">{"@type":"NewsArticle","datePublished":"2026-12-21T09:00:00+01:00","wordCount":800}</script></head></html>`); });
await new Promise(r => site.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${site.address().port}`;
Object.assign(process.env, { PREVIEW_ALLOW_PRIVATE: '1', SUPABASE_URL: base, SUPABASE_ANON_KEY: 'x', VITE_SUPABASE_URL: base, VITE_SUPABASE_ANON_KEY: 'x' });
const { handleFacts } = await import('../facts.mjs'); test.after(() => site.close());
const ask = (url, token = 'buono') => new Promise((ok, no) => { const req = Object.assign(Readable.from([]), { method: 'GET', url: `/api/facts?url=${encodeURIComponent(url)}`, headers: token ? { authorization: `Bearer ${token}` } : {} }); const res = { writeHead(s) { this.s = s; return this; }, setHeader() {}, end(b) { ok({ s: this.s, b: b ? JSON.parse(b) : null }); } }; handleFacts(req, res).catch(no); });
const visits = path => seen.filter(([u]) => u.startsWith(path)).length;

test('a page is opened once, saying who we are, for two phones at the same time and for the rest of the day', async () => {
  const [a, b] = await Promise.all([ask(`${base}/articolo`), ask(`${base}/articolo#commenti`)]); assert.deepEqual([a.s, a.b.minutes, a.b.words, b.b.words], [200, 4, 800, 800]); await ask(`${base}/articolo`); assert.equal(visits('/articolo'), 1); assert.match(seen.find(([u]) => u === '/articolo')[1], /morethere(-preview)?\/1\.0.*support\.html#siti/);
});
test('a page the site keeps from robots is never opened; a refusal is not tried again', async () => {
  const { b } = await ask(`${base}/privato/2026/12/20/x`); assert.deepEqual([Object.keys(b), new Date(b.published).toISOString().slice(0, 7)], [['published'], '2026-12'], 'only the day written in the link'); assert.equal(visits('/privato'), 0);
  assert.deepEqual((await ask(`${base}/chiuso`)).b, {}); await ask(`${base}/chiuso`); assert.equal(visits('/chiuso'), 1);
});
test('not signed in, not a link, a social post: no visit', async () => {
  const n = seen.filter(([u]) => !u.startsWith('/auth')).length; assert.equal((await ask(`${base}/altro`, '')).s, 401); assert.equal((await ask(`${base}/altro`, 'falso')).s, 401); assert.equal((await ask('javascript:alert(1)')).s, 400); assert.deepEqual((await ask('https://www.instagram.com/reel/C0abcdefghi/')).b, {}); assert.equal(seen.filter(([u]) => !u.startsWith('/auth')).length, n);
});
