{
const $ = s => document.querySelector(s), calmo = matchMedia('(prefers-reduced-motion:reduce)').matches
// effetti legati allo scorrimento
const eroe = $('.scala'), dice = $('.dice p'), vetrina = $('.vetrina'), segno = $('.disegna path')
const tra01 = v => Math.max(0, Math.min(1, v)), dolce = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
if (!calmo) {
  document.documentElement.classList.add('viva')
  if (dice) dice.innerHTML = dice.textContent.split(' ').map(p => `<span>${p}</span>`).join(' ')
  const parole = dice ? [...dice.children] : [], case_ = vetrina ? [...vetrina.querySelectorAll('.casa')] : []
  if (vetrina) vetrina.style.setProperty('--n', case_.length)
  const cambi = document.querySelectorAll('.cambio')
  let attesa = false
  const muovi = () => {
    attesa = false
    const H = innerHeight
    if (eroe?.offsetParent) { const p = tra01(scrollY / H); eroe.style.translate = `0 ${p * H * .22}px` }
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
    // dal cantiere alla casa finita: il taglio segue lo scorrimento
    cambi.forEach(z => {
      if (!z.offsetParent) return
      const c = z.firstElementChild, w = c.clientWidth, h = c.clientHeight
      const q = dolce(tra01((c.offsetTop / (z.offsetHeight - h) - .12) / .7))
      c.style.setProperty('--a', h + 'px'); c.style.setProperty('--t', (1 - q) * (w + h + 4) - 2 + 'px')
      c.style.setProperty('--z', 1.1 - .1 * q)
    })
    if (segno?.ownerSVGElement.getClientRects().length) {
      const b = segno.ownerSVGElement.getBoundingClientRect(), p = tra01((H * .95 - b.top) / (H * .6))
      segno.style.strokeDashoffset = 1 - p; segno.style.fillOpacity = tra01(p * 4 - 3)
    }
  }
  const chiedi = () => { if (!attesa) { attesa = true; requestAnimationFrame(muovi) } }
  addEventListener('scroll', chiedi, { passive: true }); addEventListener('resize', chiedi); addEventListener('hashchange', () => setTimeout(chiedi, 60)); addEventListener('load', chiedi); muovi()
}

// da computer: il puntatore illumina il marmo
const torcia = $('.torcia')
if (torcia && !calmo && matchMedia('(hover:hover) and (pointer:fine)').matches) $('.eroe').addEventListener('pointermove', e => {
  const b = eroe.getBoundingClientRect()
  torcia.style.setProperty('--x', (e.clientX - b.left) / b.width * 100 + '%'); torcia.style.setProperty('--y', (e.clientY - b.top) / b.height * 100 + '%'); torcia.style.opacity = 1
})

const menu = $('#menu')
const chiudi = () => {
  if (calmo) return menu.close()
  menu.classList.add('esce'); setTimeout(() => { menu.classList.remove('esce'); menu.close() }, 480)
}
$('#apri').onclick = () => menu.showModal()
menu.addEventListener('click', e => { if (e.target.closest('a')) menu.close(); else if (e.target.closest('#chiudi')) chiudi() })
menu.addEventListener('cancel', e => { e.preventDefault(); chiudi() })

// prima e dopo: il taglio segue il dito, il puntatore o le frecce della tastiera
document.querySelectorAll('.confronto:has(input)').forEach(c => {
  const campo = c.querySelector('input'); let v = .5, giro
  const taglia = n => {
    v = Math.max(0, Math.min(1, n)); const w = c.clientWidth, h = c.clientHeight
    c.style.setProperty('--a', h + 'px'); c.style.setProperty('--t', v * (w + h) + 'px'); campo.value = v * 100
  }
  const segui = e => { cancelAnimationFrame(giro); const b = c.getBoundingClientRect(); taglia((e.clientX - b.left + e.clientY - b.top) / (b.width + b.height)) }
  // col dito conta solo il movimento orizzontale, così scorrere la pagina non sposta il taglio
  let x0, v0
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); if (e.pointerType === 'mouse') segui(e); else { cancelAnimationFrame(giro); x0 = e.clientX; v0 = v } })
  c.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') segui(e)
    else if (e.buttons) taglia(v0 + (e.clientX - x0) / c.clientWidth)
  })
  campo.addEventListener('input', () => { cancelAnimationFrame(giro); taglia(campo.value / 100) })
  new ResizeObserver(() => taglia(v)).observe(c)
  if (calmo) return
  taglia(1)
  // al primo sguardo il taglio si apre da solo
  const occhio = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return
    occhio.disconnect(); const t0 = performance.now()
    const passo = t => { const p = tra01((t - t0) / 1900); taglia(1 - .52 * (1 - (1 - p) ** 4)); if (p < 1) giro = requestAnimationFrame(passo) }
    giro = requestAnimationFrame(passo)
  }, { threshold: .55 }); occhio.observe(c)
})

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
