// Every module-level name the server files use must exist (a renamed helper broke pageHtml once: caught only by e2e).
import test from 'node:test';
import assert from 'node:assert/strict';
import { pageHtml } from '../../preview.mjs';
test('pageHtml blocks a private address with the guard, not with a ReferenceError', async () => {
  await assert.rejects(pageHtml('http://127.0.0.1/'), e => !(e instanceof ReferenceError) && /blocked_address|bad_port|unresolvable/.test(e.message));
});
