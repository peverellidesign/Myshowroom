// Runs T01–T24 and the window checks on the current engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/lib/todo.js';
import { TODO_CASES, TODO_EDGES, TODO_EXTRA } from './todo.cases.mjs';

for (const c of [...TODO_CASES, ...TODO_EDGES, ...TODO_EXTRA]) test(`${c.id} ${c.title}`, () => { const r = c.run(T); assert.ok(r.pass, `${c.id}: ${r.observed}`); });
