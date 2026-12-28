{
const $ = s => document.querySelector(s), calmo = matchMedia('(prefers-reduced-motion:reduce)').matches
const MARCHIO = 'M168 712 376.1 502.1A96 96 0 0 1 540 565A95.5 95.5 0 0 1 615 712H525L555.2 681.2A30 30 0 0 0 512.8 638.8L440 712H347L465.2 591.2A30 30 0 0 0 422.8 548.8L262 712Z'

// apertura: la foto appare dentro il marchio (una volta per visita, solo sulla pagina iniziale)
let visto = true
try { visto = sessionStorage.apertura; sessionStorage.apertura = 1 } catch {}
if (!calmo && !visto && !location.hash && document.body.classList.contains('su-foto')) {
  document.body.insertAdjacentHTML('beforeend', `<svg class="sipario" viewBox="-1 293 800 600" aria-hidden="true"><path fill-rule="evenodd" d="M-9000-9000H9000V9000H-9000Z${MARCHIO}"/></svg>`)
  const s = $('.sipario'), forma = s.firstChild, t0 = performance.now() + 250
  const passo = t => {
    const p = Math.max(0, Math.min(1, (t - t0) / 1200))
    forma.setAttribute('transform', `translate(489 525) scale(${Math.exp(p * p * p * 4.6)}) translate(-489 -525)`)
    p < 1 ? requestAnimationFrame(passo) : s.remove()
  }
  requestAnimationFrame(passo)
}

// effetti legati allo scorrimento
const eroe = $('.eroe > img'), dice = $('.dice p'), vetrina = $('.vetrina'), segno = $('.disegna path')
const tra01 = v => Math.max(0, Math.min(1, v)), dolce = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
if (!calmo) {
  document.documentElement.classList.add('viva')
  if (dice) dice.innerHTML = dice.textContent.split(' ').map(p => `<span>${p}</span>`).join(' ')
  const parole = dice ? [...dice.children] : [], case_ = vetrina ? [...vetrina.querySelectorAll('.casa')] : []
  if (vetrina) vetrina.style.setProperty('--n', case_.length)
  let attesa = false
  const muovi = () => {
    attesa = false
    const H = innerHeight
    if (eroe?.offsetParent) { const p = tra01(scrollY / H); eroe.style.transform = `translateY(${p * 16}%) scale(${1 + p * .08})` }
    if (dice?.offsetParent) {
      const b = dice.getBoundingClientRect(), p = tra01((H * .82 - b.top) / (H * .34 + b.height))
      parole.forEach((s, i) => s.style.opacity = .2 + .8 * tra01(p * (parole.length + 5) - i) )
    }
    if (vetrina?.offsetParent) {
      // ogni casa entra con il taglio a 45 gradi del marchio
      const palco = vetrina.firstElementChild, h = palco.clientHeight, w = palco.clientWidth
      const corsa = (vetrina.offsetHeight - h) / (case_.length - 1), s = palco.offsetTop - vetrina.offsetTop
      case_.forEach((c, i) => {
        if (!i) return
        const q = dolce(tra01((s - (i - 1) * corsa) / corsa * 1.35 - .2)), t = (w + h) * (1 - q)
        c.style.clipPath = `polygon(${t}px 0, ${w + h}px 0, ${w + h}px ${h}px, ${t - h}px ${h}px)`
        c.style.visibility = q ? 'visible' : 'hidden'
        c.firstElementChild.style.transform = `scale(${1.18 - .18 * q})`
      })
    }
    if (segno?.ownerSVGElement.getClientRects().length) {
      const b = segno.ownerSVGElement.getBoundingClientRect(), p = tra01((H * .95 - b.top) / (H * .6))
      segno.style.strokeDashoffset = 1 - p; segno.style.fillOpacity = tra01(p * 4 - 3)
    }
  }
  const chiedi = () => { if (!attesa) { attesa = true; requestAnimationFrame(muovi) } }
  addEventListener('scroll', chiedi, { passive: true }); addEventListener('resize', chiedi); addEventListener('hashchange', () => setTimeout(chiedi, 60)); addEventListener('load', chiedi); muovi()
}

const menu = $('#menu')
$('#apri').onclick = () => menu.showModal()
menu.addEventListener('click', e => { if (e.target === menu || e.target.closest('a,#chiudi')) menu.close() })

document.querySelectorAll('.confronto input').forEach(i => i.addEventListener('input', () => i.parentNode.style.setProperty('--x', i.value + '%')))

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
  location.href = `mailto:${mail}?subject=${encodeURIComponent('Richiesta di preventivo: ' + d.get('Lavoro'))}&body=${encodeURIComponent(testo)}`
  esito.textContent = `Si apre la tua email già compilata: premi invia. Se non si apre, scrivi a ${mail}.`
})
}
