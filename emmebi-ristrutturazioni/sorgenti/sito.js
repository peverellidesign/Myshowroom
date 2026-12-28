{
const $ = s => document.querySelector(s), calmo = matchMedia('(prefers-reduced-motion:reduce)').matches
// effetti legati allo scorrimento
const segno = $('.disegna path'), tra01 = v => Math.max(0, Math.min(1, v)), dolce = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
if (!calmo) {
  document.documentElement.classList.add('viva')
  const tappe = document.querySelectorAll('.percorso .scena'), coppie = document.querySelectorAll('.coppia'), cornici = [...document.querySelectorAll('.cornice')]
  // il taglio a 45 gradi del marchio: dipende solo da dove si trova la foto, la pagina non si ferma mai
  const taglia = (el, q, w, h) => { const t = (w + h) * (1 - q); el.style.clipPath = q >= 1 ? 'none' : `polygon(${t}px 0, ${w + h}px 0, ${w + h}px ${h}px, ${t - h}px ${h}px)` }
  let attesa = false
  const muovi = () => {
    attesa = false
    const H = innerHeight
    tappe.forEach(c => { if (c.offsetParent) taglia(c, dolce(tra01((H * .95 - c.getBoundingClientRect().top) / (H * .6))), c.clientWidth, c.clientHeight) })
    // profondità: la foto scorre un poco più lenta della sua cornice
    cornici.forEach(c => { if (!c.offsetParent) return; const b = c.getBoundingClientRect(); if (b.bottom > -80 && b.top < H + 80) c.firstElementChild.style.transform = `translateY(${-12.2 * tra01((H - b.top) / (H + b.height))}%)` })
    coppie.forEach(c => { if (c.offsetParent) taglia(c.lastElementChild, dolce(tra01((H * .52 - c.getBoundingClientRect().top) / (H * .4))), c.clientWidth, c.clientHeight) })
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
  menu.classList.add('esce'); setTimeout(() => { menu.classList.remove('esce'); menu.close() }, 210)
}
$('#apri').onclick = () => menu.showModal()
menu.addEventListener('click', e => { if (e.target.closest('a')) menu.close(); else if (e.target.closest('#chiudi')) chiudi() })
menu.addEventListener('cancel', e => { e.preventDefault(); chiudi() })

// la casa da toccare
const casa = $('.r-casa')
if (casa) casa.addEventListener('click', e => {
  const b = e.target.closest('[data-mostra]') || casa.querySelector(`[data-mostra="${e.target.closest('[data-parte]')?.dataset.parte}"]`); if (!b) return
  casa.querySelectorAll('[data-mostra]').forEach(x => x.setAttribute('aria-pressed', x === b))
  casa.querySelectorAll('[data-parte]').forEach(x => x.classList.toggle('spenta', b.dataset.mostra !== 'tutto' && x.dataset.parte !== b.dataset.mostra))
  $('#parte-nome').textContent = b.textContent; $('#parte-testo').textContent = b.dataset.testo
})
// le squadre: la linea scelta corre fino a te
const uno = $('.squadre')
if (uno) uno.addEventListener('click', e => {
  const b = e.target.closest('[data-squadra]'); if (!b) return
  uno.querySelectorAll('[data-squadra]').forEach(x => x.setAttribute('aria-pressed', x === b))
  uno.querySelectorAll('[data-linea]').forEach(x => {
    const tutte = b.dataset.squadra === 'tu', sua = x.dataset.linea === b.dataset.squadra
    x.classList.toggle('spenta', !tutte && !sua); x.classList.remove('va'); if (tutte || sua) { x.getBoundingClientRect(); x.classList.add('va') }
  })
  $('#squadra-testo').textContent = b.dataset.testo
})
// la porta: si apre sulla casa finita
const porta = $('#porta')
if (porta) {
  const stato = si => { porta.setAttribute('aria-expanded', si); porta.setAttribute('aria-label', si ? 'Chiudi la porta' : 'Apri la porta'); $('#porta-testo').textContent = si ? 'E trovare la tua casa, finita.' : 'Per vederti aprire la porta.' }
  stato(false)
  // si apre da sola poco dopo l'arrivo; dal primo tocco decide chi guarda
  const daSola = document.documentElement.classList.contains('viva') && setTimeout(() => stato(true), 1500)
  porta.onclick = () => { clearTimeout(daSola); stato(porta.getAttribute('aria-expanded') !== 'true') }
}
// i disegni si tracciano quando arrivano sullo schermo
const vede = new IntersectionObserver(v => v.forEach(x => { if (x.isIntersecting) { x.target.classList.add('visto'); vede.unobserve(x.target) } }), { threshold: .35 })
document.querySelectorAll('.riquadri article').forEach(a => vede.observe(a))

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
