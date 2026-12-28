{
const $ = s => document.querySelector(s), calmo = matchMedia('(prefers-reduced-motion:reduce)').matches
// effetti legati allo scorrimento
const segno = $('.disegna path'), tra01 = v => Math.max(0, Math.min(1, v)), dolce = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
if (!calmo) {
  document.documentElement.classList.add('viva')
  const corse = [...document.querySelectorAll('.corsa')].map(v => [v, [...v.querySelectorAll('.scena')]])
  corse.forEach(([v, c]) => v.style.setProperty('--n', c.length))
  let attesa = false
  const muovi = () => {
    attesa = false
    corse.forEach(([corsa, scene]) => {
      if (!corsa.offsetParent) return
      // ogni scena entra con il taglio a 45 gradi del marchio
      const palco = corsa.firstElementChild, h = palco.clientHeight, w = palco.clientWidth
      const tratto = (corsa.offsetHeight - h) / (scene.length - 1), s = palco.offsetTop - corsa.offsetTop
      palco.style.setProperty('--p', (s / tratto + 1) / scene.length)
      scene.forEach((c, i) => {
        if (!i) return
        const q = dolce(tra01((s - (i - 1) * tratto) / tratto * 1.4 - .25)), t = (w + h) * (1 - q)
        c.style.clipPath = `polygon(${t}px 0, ${w + h}px 0, ${w + h}px ${h}px, ${t - h}px ${h}px)`
        c.style.visibility = q ? 'visible' : 'hidden'
      })
    })
    if (segno?.ownerSVGElement.getClientRects().length) {
      const b = segno.ownerSVGElement.getBoundingClientRect(), p = tra01((innerHeight * .95 - b.top) / (innerHeight * .6))
      segno.style.strokeDashoffset = 1 - p; segno.style.fillOpacity = tra01(p * 4 - 3)
    }
  }
  const chiedi = () => { if (!attesa) { attesa = true; requestAnimationFrame(muovi) } }
  addEventListener('scroll', chiedi, { passive: true }); addEventListener('resize', chiedi); addEventListener('hashchange', () => setTimeout(chiedi, 60)); addEventListener('load', chiedi); muovi()
}

const menu = $('#menu')
const chiudi = () => {
  if (calmo) return menu.close()
  menu.classList.add('esce'); setTimeout(() => { menu.classList.remove('esce'); menu.close() }, 380)
}
$('#apri').onclick = () => menu.showModal()
menu.addEventListener('click', e => { if (e.target.closest('a')) menu.close(); else if (e.target.closest('#chiudi')) chiudi() })
menu.addEventListener('cancel', e => { e.preventDefault(); chiudi() })

// foto ingrandita
const visore = document.createElement('dialog'); visore.className = 'visore'; visore.setAttribute('aria-label', 'Foto ingrandita')
visore.innerHTML = '<img alt=""><button aria-label="Chiudi la foto">Chiudi</button>'
document.body.append(visore); visore.onclick = () => visore.close()
document.addEventListener('click', e => {
  const b = e.target.closest('[data-grande]'); if (!b) return
  visore.firstChild.src = b.dataset.grande; visore.firstChild.alt = b.querySelector('img').alt; visore.showModal()
})

// richiesta di preventivo
const f = $('#modulo'), esito = $('#esito')
f.addEventListener('submit', async e => {
  e.preventDefault()
  const manca = [...f.querySelectorAll('[required]')].filter(c => { const no = !c.value.trim(); c.setAttribute('aria-invalid', no); return no })
  if (manca.length) { esito.textContent = 'Scrivi il tuo nome e un numero di telefono, così possiamo richiamarti.'; manca[0].focus(); return }
  const d = new FormData(f), mail = f.dataset.email
  if (f.dataset.invio) {
    const tasto = f.querySelector('button'); tasto.disabled = true; esito.textContent = 'Invio in corso…'
    try {
      const r = await fetch(f.dataset.invio, { method: 'POST', body: d, headers: { Accept: 'application/json' } }); if (!r.ok) throw r
      f.reset(); esito.textContent = 'Richiesta inviata. Ti richiamiamo al numero che ci hai lasciato.'
    } catch { esito.textContent = `La richiesta non è partita. Riprova, oppure scrivi a ${mail}.` }
    tasto.disabled = false; return
  }
  const testo = [...d].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n')
  location.href = `mailto:${mail}?subject=${encodeURIComponent('Richiesta di preventivo da ' + d.get('Nome'))}&body=${encodeURIComponent(testo)}`
  esito.textContent = `Si apre la tua email già compilata: premi invia. Se non si apre, scrivi a ${mail}.`
})
}
