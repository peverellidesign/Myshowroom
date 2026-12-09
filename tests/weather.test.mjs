// Meteo della Home: mappatura dei codici, cache e assenza di errori se il servizio non risponde.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weatherFor } from '../server/core/weather.ts';

const reply = (code, temp) => async () =>
  new Response(
    JSON.stringify({
      current: { temperature_2m: temp, weather_code: code },
      daily: { temperature_2m_max: [11.4], temperature_2m_min: [3.6], precipitation_probability_max: [40] },
    }),
  );

test('meteo: descrizione italiana, arrotondamenti e sede di ripiego', async () => {
  const w = await weatherFor('Lugano', reply(61, 7.6));
  assert.deepEqual(w, { site: 'Lugano', temp: 8, max: 11, min: 4, rain: 40, label: 'Pioggia', kind: 'rain' });
  const fallback = await weatherFor('Sede sconosciuta', reply(0, 5));
  assert.equal(fallback.site, 'Como Città');
  assert.equal(fallback.label, 'Sereno');
});

test('meteo: servizio non raggiungibile → null, nessuna eccezione', async () => {
  const w = await weatherFor('Dubai', async () => {
    throw new Error('offline');
  });
  assert.equal(w, null);
});
