// Runs the real suggestPlaces body from src/lib/api.js with a stub session (no Supabase in tests).
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../../src/lib/api.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('    async suggestPlaces(city) {'), src.indexOf('    // @ in chat: real places for what you typed.'));
export function makeSuggestClient() {
  const supabase = { auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } };
  return new Function('supabase', 'poolCache', 'poolInflight', 'siteUrl', `return {${body}};`)(supabase, new Map(), new Map(), p => p);
}
