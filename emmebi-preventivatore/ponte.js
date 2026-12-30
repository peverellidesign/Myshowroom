/* Solo sul server: offre alla pagina le stesse quattro cose che le dà Claude (archivio, lettura, piante, file da salvare). */
(() => {
  const chiama = async (u, o) => { const r = await fetch(u, o); if (r.status === 401) { location.reload(); throw { code: 'session_expired' }; } const j = await r.json().catch(() => ({})); if (!r.ok) throw { code: j.code || 'upstream_error' }; return j; };
  const occhi = {}, visto = {};
  const guarda = async c => { const j = await chiama('/api/' + c), t = JSON.stringify(j); if (t === visto[c]) return; visto[c] = t; for (const f of occhi[c] || []) f({ metadata: { fromCache: false }, docs: Object.entries(j).map(([id, v]) => ({ id, exists: true, data: () => v })) }); };
  const db = {
    collection: c => ({ onSnapshot(f, no) { (occhi[c] ??= []).push(f); guarda(c).catch(x => no?.(x)); } }),
    doc: p => ({ set: v => chiama('/api/' + p, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) }), delete: () => chiama('/api/' + p, { method: 'DELETE' }) })
  };
  /* le modifiche fatte su un altro dispositivo */
  const giro = () => { if (!document.hidden) for (const c in occhi) guarda(c).catch(() => {}); };
  setInterval(giro, 60000); document.addEventListener('visibilitychange', giro);
  const b64 = b => new Promise((si, no) => { const r = new FileReader(); r.onload = () => si(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
  const sample = () => Promise.reject({ code: 'invalid_request' });
  sample.limits = async () => ({ images: { maxCount: 8 } });
  sample.json = async (testo, o = {}) => {
    let j;
    try { j = await chiama('/api/claude', { method: 'POST', signal: o.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ testo, fatica: o.modelTier === 'complex' ? 'high' : 'medium', immagini: await Promise.all((o.images || []).map(b64)) }) }); }
    catch (x) { throw o.signal?.aborted ? { code: 'cancelled' } : x?.code && typeof x.code === 'string' ? x : { code: 'upstream_error' }; }
    if (j.code || !j.testo) throw { code: j.code || 'upstream_error' };
    const t = j.testo, a = t.search(/[[{]/), z = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    try { return JSON.parse(t.slice(a, z + 1)); } catch { throw { code: 'invalid_json' }; }
  };
  const cose = {
    db, assets: { upload: b => chiama('/api/piante', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: b }) },
    downloads: { save: async ({ filename, data }) => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(data), download: filename }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); return { status: 'saved' }; } }
  };
  window.claude = { sito: true, use: async n => n === 'sample' ? ((await chiama('/api/stato')).claude ? sample : null) : cose[n] || null };
})();
