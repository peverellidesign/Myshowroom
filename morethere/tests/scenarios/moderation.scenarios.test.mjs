// The filter that App Store guideline 1.2 asks for: what must stop, and what must never be stopped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isObjectionable, withFilter } from '../../src/lib/moderation.js';

test('MOD01 hate, threats and abuse are stopped, also when disguised', () => {
  for (const t of ['sei un frocio', 'SPORCO NEGRO', 'sp0rco n3gro', 'Suicidati', 'Fai schifo. Ammazzati!', 'kill yourself', 'heil hitler', 'n1gger', 'pedopornografia qui'])
    assert.equal(isObjectionable(t), true, t);
});
test('MOD02 everyday Italian passes', () => {
  for (const t of ['', '   ', 'Ti ammazzo se non vieni alla cena 😂', 'Che cazzo di traffico, merda!', 'Maglione negro? No, nero', 'Si sono suicidati in due: il libro è bellissimo', 'Li hanno ammazzati nel primo episodio',
    'Morte a Venezia', 'Museo ebraico di Berlino', 'Ristorante zingaro', 'Il gay pride di Milano', 'The Hanged Man, gli impiccati di Goya', 'Costa 150€ a testa, siamo in 4', 'https://example.com/a1b2c3', 'Montenegro', 'Trattoria da Nino'])
    assert.equal(isObjectionable(t), false, t);
});
test('MOD03 every write to other people is checked before it leaves; reports are not', async () => {
  const sent = [];
  const api = withFilter({ me: 'a', sendDirectMessage: async (to, b) => sent.push(b), createWorld: async n => sent.push(n), sendThought: async o => sent.push(o.message), reportContent: async o => sent.push(o.details) });
  await assert.rejects(api.sendDirectMessage('b', 'sporco negro'), /objectionable/);
  await assert.rejects(api.createWorld('Heil Hitler'), /objectionable/);
  await assert.rejects(api.sendThought({ recipientId: 'b', message: 'frocio' }), /objectionable/);
  assert.deepEqual(sent, []);
  await api.sendDirectMessage('b', 'Ciao'); await api.reportContent({ details: 'mi ha scritto sporco negro' });
  assert.deepEqual(sent, ['Ciao', 'mi ha scritto sporco negro']); assert.equal(api.me, 'a');
});
