import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../../src/lib/groups.js';
import { GROUPS_CASES } from './groups.cases.mjs';
for (const c of GROUPS_CASES) test(`${c.id} ${c.title}`, () => { const r = c.run(G); assert.ok(r.pass, `${c.id}: ${r.observed}`); });
