import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../../src/lib/gifts.js';
import { GIFTS_CASES } from './gifts.cases.mjs';
for (const c of GIFTS_CASES) test(`${c.id} ${c.title}`, () => { const r = c.run(G); assert.ok(r.pass, `${c.id}: ${r.observed}`); });
