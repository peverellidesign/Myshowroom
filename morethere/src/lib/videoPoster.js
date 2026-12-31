// A still of a video, made on the phone: what the chat and the map show before you press play.
export function videoPoster(file, max = 1280) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file); const v = document.createElement('video'); let done = false;
    const end = draw => { if (done) return; done = true; clearTimeout(t); const c = document.createElement('canvas'); let ok = false;
      if (draw && v.videoWidth) { const k = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); ok = true; } catch { /* a plain card below */ } }
      if (!ok) { c.width = 960; c.height = 720; const g = c.getContext('2d'); g.fillStyle = '#17243d'; g.fillRect(0, 0, 960, 720); }
      c.toBlob(b => { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); resolve(b); }, 'image/jpeg', 0.82); };
    const t = setTimeout(() => end(v.readyState >= 2), 6000);
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadeddata = () => { v.currentTime = Math.min(0.2, (v.duration || 1) / 2); }; v.onseeked = () => end(true); v.onerror = () => end(false);
    v.src = url; v.load();
  });
}
