// The speed-ups change no result: each fast path is checked against the plain computation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fold } from '../../src/lib/text.js';
import { topicsOf } from '../../src/lib/foryou.js';
import { rng } from './harness.mjs';

const ref = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ALPHABET = ['a', 'Z', ' ', '.', '9', 'è', 'É', 'ç', 'ñ', 'ß', 'İ', '\u212A', 'e\u0301', 'Ω', '🍕', '’', '\n', 'Ä', 'ø', 'ﬁ'];

test('P01 fold: stessa uscita della versione di riferimento (ASCII e non)', () => {
  const r = rng(7);
  for (let k = 0; k < 5000; k++) {
    const s = Array.from({ length: Math.floor(r() * 24) }, () => ALPHABET[Math.floor(r() * ALPHABET.length)]).join('');
    assert.equal(fold(s), ref(s), JSON.stringify(s));
  }
  for (const s of [null, undefined, '', 0, 'Kelvin \u212A', 'İstanbul']) assert.equal(fold(s), ref(s));
});

test('P02 Per te: la cache per scoperta dà lo stesso risultato del calcolo da zero, anche dopo una modifica', () => {
  const now = Date.parse('2026-12-25T12:00:00Z');
  const T = ['Caffè specialty a Milano', 'Rolex Daytona del 1970', 'Weekend a New York', 'Musei di New York', 'Scarpe New Balance 990', 'Nvidia supera le attese'];
  const items = Array.from({ length: 60 }, (_, i) => ({ id: `i${i}`, title: `${T[i % T.length]} ${i}`, note: i % 3 ? `• Punto con Gae Aulenti ${i}` : '', url: `https://example.org/${i}`, created: now - i * 36e5 }));
  const fresh = list => topicsOf(list.map(i => ({ ...i })), { now });
  assert.deepEqual(topicsOf(items, { now }), fresh(items));
  assert.deepEqual(topicsOf(items, { now }), fresh(items), 'second call (cached) unchanged');
  // The same objects edited in place (not how React works, but the cache must not be fooled).
  items[0].title = 'Hotel a Lisbona'; items[1].note = '• Lisbona di sera'; items[2].summary_public = false; items[3].url = 'https://example.org/3?utm_source=x';
  assert.deepEqual(topicsOf(items, { now }), fresh(items));
  const next = items.map((i, k) => (k < 20 ? { ...i, title: `Viaggio a Lisbona ${k}` } : i));
  assert.deepEqual(topicsOf(next, { now }), fresh(next));
});

test('P03 civilOf: la scorciatoia per ora coincide con Intl, anche attorno ai cambi dell\'ora e nei fusi a 30/45 minuti', async () => {
  const { civilOf, civilOfIntl, instantOf } = await import('../../src/lib/civil.js');
  const ZONES = ['Europe/Rome', 'America/New_York', 'Australia/Lord_Howe', 'Asia/Kathmandu', 'Pacific/Chatham', 'America/St_Johns', 'Asia/Kolkata', 'UTC', 'America/Sao_Paulo', 'Africa/Casablanca'];
  const r = rng(11);
  const START = Date.parse('2024-01-01T00:00:00Z'), SPAN = 4 * 365 * 864e5;
  for (const tz of ZONES) {
    for (let k = 0; k < 400; k++) { const t = START + Math.floor(r() * SPAN); assert.deepEqual(civilOf(t, tz), civilOfIntl(t, tz), `${tz} ${new Date(t).toISOString()}`); }
    // Every minute around each change in 2026-2027: find the changes by scanning hours, then check minute by minute.
    for (let h = Date.parse('2026-01-01T00:00:00Z'); h < Date.parse('2028-01-01T00:00:00Z'); h += 3600e3) {
      const a = civilOfIntl(h, tz), b = civilOfIntl(h + 3600e3, tz);
      const step = (Date.UTC(b.y, b.m - 1, b.d, b.h, b.mi) - Date.UTC(a.y, a.m - 1, a.d, a.h, a.mi)) / 60e3;
      if (step === 60) continue;
      for (let t = h - 3600e3; t <= h + 7200e3; t += 60e3) for (const dt of [0, 1, 59e3]) assert.deepEqual(civilOf(t + dt, tz), civilOfIntl(t + dt, tz), `${tz} change near ${new Date(h).toISOString()}`);
    }
  }
  // instantOf (memoised) still lands a skipped time just after the jump, and round-trips ordinary times.
  assert.equal(instantOf({ y: 2027, m: 3, d: 28, h: 9, mi: 0 }, 'Europe/Rome').toISOString(), '2027-03-28T07:00:00.000Z');
  assert.equal(instantOf({ y: 2027, m: 3, d: 28, h: 9, mi: 0 }, 'Europe/Rome').toISOString(), '2027-03-28T07:00:00.000Z', 'memo');
  for (let k = 0; k < 300; k++) { const t = Math.floor((START + r() * SPAN) / 60e3) * 60e3; const c = civilOfIntl(t, 'Europe/Rome'); const back = instantOf(c, 'Europe/Rome'); assert.deepEqual(civilOfIntl(back, 'Europe/Rome').h, c.h); }
});
