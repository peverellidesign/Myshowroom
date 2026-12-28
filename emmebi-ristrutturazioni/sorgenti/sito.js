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

// testata e barra in basso (telefono)
const testata = $('#testata'), barra = $('#barra')
const colora = () => testata.classList.toggle('piena', !document.body.classList.contains('su-foto') || scrollY > innerHeight - 90)
addEventListener('scroll', colora, { passive: true }); colora()
new IntersectionObserver(([e]) => barra.classList.toggle('via', e.isIntersecting)).observe($('#preventivo'))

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
