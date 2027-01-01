// What a chat shows under the link of someone's places in a town: «Lisbona: 5 posti di Anna». Read from the database as
// anyone who has the link can; if it does not answer in time, the page is the usual one.
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const URL_ = () => (process.env.VITE_SUPABASE_URL || '').replace(/\/$/, ''); const KEY = () => process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
const swap = (html, name, value) => html.replace(new RegExp(`(<meta (?:property|name)="${name}" content=")[^"]*(")`), (_, a, b) => a + esc(value) + b);

export async function placeLinkPage(html, token, { get = fetch } = {}) {
  let v = null; try { const r = await get(`${URL_()}/rest/v1/rpc/view_place_link`, { method: 'POST', headers: { apikey: KEY(), Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: token }), signal: AbortSignal.timeout(2500) }); if (r.ok) v = await r.json(); } catch { /* the usual page */ }
  const n = v?.places?.length || 0; if (!n || !v.city) return html; const title = `${v.city}: ${n === 1 ? 'un posto' : `${n} posti`} di ${v.owner || 'qualcuno che conosci'}`;
  let out = swap(html, 'og:title', title); out = swap(out, 'og:description', 'Apri l’elenco e tieni sulla tua mappa quelli che ti piacciono.'); out = swap(out, 'og:url', `https://morethere-production.up.railway.app/p/${token}`);
  return out.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
}
