/* Runs only inside the simulator build of "morethere iOS check": it is never part of the app.
   It asks the real iOS web view for everything morethere depends on, and prints the answers on screen. */
(async () => {
  const out = []; const wait = ms => new Promise(r => setTimeout(r, ms));
  const t = async (name, f) => { let v; try { v = await Promise.race([f(), wait(12000).then(() => { throw new Error('timeout'); })]); out.push(`OK  ${name}: ${v}`); } catch (e) { out.push(`NO  ${name}: ${e?.name || ''} ${e?.message || e}`); } show(); };
  const el = document.createElement('pre'); el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;margin:0;padding:70px 14px 30px;background:#fff;color:#111;font:12.5px/1.45 ui-monospace,monospace;white-space:pre-wrap;overflow:hidden';
  const show = () => { el.textContent = `${innerWidth}x${innerHeight}\n${out.join('\n')}`; if (!el.isConnected) document.body.append(el); };
  const site = 'https://morethere-production.up.railway.app';
  const native = (p, m, o = {}) => window.Capacitor.nativePromise(p, m, o);
  await wait(Number(sessionStorage.getItem('probe-wait') || 16000)); show();
  await t('native', async () => `${window.Capacitor.getPlatform()} ${location.origin} secure=${isSecureContext}`);
  await t('page width', async () => { const w = document.querySelector('.app').scrollWidth; if (w > innerWidth) throw new Error(`${w} > ${innerWidth}`); return w; });
  await t('hash', async () => (await crypto.subtle.digest('SHA-256', new Uint8Array(3))).byteLength);
  await t('uuid', async () => crypto.randomUUID().length);
  await t('server', async () => { const r = await fetch(`${site}/api/preview?url=https%3A%2F%2Fexample.com`); if (r.status !== 401) throw new Error(r.status); return 'answers, asks for an account'; });
  await t('share a file', async () => { const f = new File(['{}'], 'morethere.json', { type: 'application/json' }); if (!navigator.canShare({ files: [f] })) throw new Error('no'); return 'yes'; });
  await t('storage', async () => { localStorage.setItem('probe', '1'); return localStorage.getItem('probe'); });
  await t('position', async () => { await native('Geolocation', 'requestPermissions', { permissions: ['coarseLocation'] }); const p = await native('Geolocation', 'getCurrentPosition', { enableHighAccuracy: false, timeout: 10000 }); return `${p.coords.latitude.toFixed(2)},${p.coords.longitude.toFixed(2)}`; });
  await t('contacts', async () => { const a = await native('Contacts', 'requestPermissions'); const r = await native('Contacts', 'getContacts', { projection: { name: true, phones: true, emails: true } }); return `${a.contacts}, ${r.contacts.length} read`; });
  await t('voice message', async () => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true }); const type = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm'].find(x => MediaRecorder.isTypeSupported(x));
    const r = new MediaRecorder(s, { mimeType: type }); const c = []; r.ondataavailable = e => c.push(e.data); const end = new Promise(d => { r.onstop = d; }); r.start(); await wait(1500); r.stop(); await end; s.getTracks().forEach(x => x.stop());
    const b = new Blob(c, { type }); if (b.size < 200) throw new Error(`empty ${b.size}`); return `${type} ${b.size} bytes`; });
  out.push('END'); show();
})();
