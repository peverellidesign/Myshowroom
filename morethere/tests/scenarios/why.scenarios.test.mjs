import test from 'node:test';
import assert from 'node:assert/strict';
import { WHY_CASES, whyAdapters } from './why.cases.mjs';
const { cur } = await whyAdapters();
for (const c of WHY_CASES) test(`${c.id} ${c.title}`, () => { const r = c.run(cur); assert.ok(r.pass, `${c.id}: ${r.observed}`); });
