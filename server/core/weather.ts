// Meteo di oggi per la sede dell'utente (Open-Meteo: gratuito, senza chiave). Cache 30 minuti per sede.
import type { Weather } from '../../shared/types';

const COORDS: Record<string, [number, number]> = {
  'Como Città': [45.8081, 9.0852],
  Bulgarograsso: [45.748, 9.006],
  Milano: [45.472, 9.188],
  Lugano: [46.0037, 8.9511],
  Dubai: [25.2048, 55.2708],
  Magazzino: [45.748, 9.006],
};

/** Codici meteo WMO → descrizione italiana e famiglia d'icona. */
function describe(code: number): Pick<Weather, 'label' | 'kind'> {
  if (code === 0) return { label: 'Sereno', kind: 'sun' };
  if (code === 1) return { label: 'Prevalentemente sereno', kind: 'sun' };
  if (code === 2) return { label: 'Parzialmente nuvoloso', kind: 'partly' };
  if (code === 3) return { label: 'Nuvoloso', kind: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Nebbia', kind: 'fog' };
  if (code >= 51 && code <= 57) return { label: 'Pioviggine', kind: 'rain' };
  if (code >= 61 && code <= 67) return { label: code >= 65 ? 'Pioggia intensa' : 'Pioggia', kind: 'rain' };
  if (code >= 71 && code <= 77) return { label: 'Neve', kind: 'snow' };
  if (code >= 80 && code <= 82) return { label: 'Rovesci', kind: 'rain' };
  if (code === 85 || code === 86) return { label: 'Rovesci di neve', kind: 'snow' };
  if (code >= 95) return { label: 'Temporale', kind: 'storm' };
  return { label: 'Variabile', kind: 'partly' };
}

const cache = new Map<string, { at: number; data: Weather }>();

export async function weatherFor(site: string, fetchImpl: typeof fetch = fetch): Promise<Weather | null> {
  const key = COORDS[site] ? site : 'Como Città';
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.data;
  const [lat, lon] = COORDS[key];
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    '&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1';
  try {
    const r = await fetchImpl(url, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return hit?.data ?? null;
    const j = (await r.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
      daily?: { temperature_2m_max?: number[]; temperature_2m_min?: number[]; precipitation_probability_max?: (number | null)[] };
    };
    if (typeof j.current?.temperature_2m !== 'number') return hit?.data ?? null;
    const data: Weather = {
      site: key,
      temp: Math.round(j.current.temperature_2m),
      max: Math.round(j.daily?.temperature_2m_max?.[0] ?? j.current.temperature_2m),
      min: Math.round(j.daily?.temperature_2m_min?.[0] ?? j.current.temperature_2m),
      rain: j.daily?.precipitation_probability_max?.[0] ?? null,
      ...describe(j.current.weather_code ?? -1),
    };
    cache.set(key, { at: Date.now(), data });
    return data;
  } catch {
    return hit?.data ?? null;
  }
}
