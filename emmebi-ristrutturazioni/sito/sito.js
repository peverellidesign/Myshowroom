{
const t = s => window.TESTI?.[s] ?? s
const $ = s => document.querySelector(s), calmo = matchMedia('(prefers-reduced-motion:reduce)').matches
// effetti legati allo scorrimento
const segno = $('.disegna path'), tra01 = v => Math.max(0, Math.min(1, v)), dolce = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
if (!calmo) {
  document.documentElement.classList.add('viva')
  const coppie = document.querySelectorAll('.coppia'), cornici = [...document.querySelectorAll('.cornice')], soglie = [...document.querySelectorAll('.soglia')]
  // il taglio a 45 gradi del marchio: dipende solo da dove si trova la foto, la pagina non si ferma mai
  const taglia = (el, q, w, h) => { const t = (w + h) * (1 - q); el.style.clipPath = q >= 1 ? 'none' : `polygon(${t}px 0, ${w + h}px 0, ${w + h}px ${h}px, ${t - h}px ${h}px)` }
  let attesa = false
  const muovi = () => {
    attesa = false
    const H = innerHeight
    // profondità: la foto scorre un poco più lenta della sua cornice
    cornici.forEach(c => { if (!c.offsetParent) return; const b = c.getBoundingClientRect(); if (b.bottom > -80 && b.top < H + 80) c.firstElementChild.style.transform = `translateY(${-12.2 * tra01((H - b.top) / (H + b.height))}%)` })
    // soglia di un capitolo: le ante seguono lo scorrimento nei due sensi, poi svaniscono
    soglie.forEach(s => {
      if (!s.offsetParent) return
      const b = s.getBoundingClientRect(), [h, a, z] = s.children, p = tra01((H * .8 - b.top) / (H * .8 - (H * .5 - b.height / 2)))
      a.style.transform = `rotateY(${86 * dolce(p)}deg)`; z.style.transform = `rotateY(${-86 * dolce(p)}deg)`; a.style.opacity = z.style.opacity = 1 - tra01((p - .7) / .3)
      const t = tra01((p - .15) / .5); h.style.opacity = t; h.style.scale = .92 + .08 * dolce(t)
    })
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
$('#apri').onclick = () => { menu.showModal(); menu.focus() }
menu.addEventListener('click', e => { if (e.target.closest('a')) menu.close(); else if (e.target.closest('#chiudi')) chiudi() })
menu.addEventListener('cancel', e => { e.preventDefault(); chiudi() })

// la scelta della lingua si chiude toccando altrove
document.addEventListener('click', e => document.querySelectorAll('.lingua[open]').forEach(d => d.contains(e.target) || (d.open = false)))

// la casa da toccare
const casa = $('.r-casa')
if (casa) casa.addEventListener('click', e => {
  const b = e.target.closest('[data-mostra]') || casa.querySelector(`[data-mostra="${(x => x?.dataset.apri || x?.dataset.parte)(e.target.closest('[data-parte],[data-apri]'))}"]`); if (!b) return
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
  const stato = si => { porta.setAttribute('aria-expanded', si); porta.setAttribute('aria-label', t(si ? 'Chiudi la porta' : 'Apri la porta')); $('#porta-testo').textContent = t(si ? 'E trovare la tua casa, finita.' : 'Per vederti aprire la porta.') }
  stato(false)
  // si apre da sola poco dopo l'arrivo; dal primo tocco decide chi guarda
  const daSola = document.documentElement.classList.contains('viva') && setTimeout(() => stato(true), 1500)
  porta.onclick = () => { clearTimeout(daSola); stato(porta.getAttribute('aria-expanded') !== 'true') }
}
// le quattro fasi: la stessa stanza, dal disegno alle chiavi
const muoviStanza = t => {
  // t = 0 pianta, t = 1 volume: stessa proiezione di stanza.mjs, con rotazione e altezza che crescono
  const a = t * Math.PI / 4, k = 1 + t * (.5774 - 1), s = 60 * (1.47 + t * (1.2247 - 1.47)), c = Math.cos(a), n = Math.sin(a)
  const pr = q => { const [x, y, z] = q.split(',').map(Number), u = x - 2.5, v = y - 2; return [((u * c - v * n) * s).toFixed(1), (((u * n + v * c) * k - z * t * .8165) * s - 72 * (1 - t)).toFixed(1)] }
  document.querySelectorAll('#stanza-progetto [data-p]').forEach(e => e.setAttribute('d', 'M' + e.dataset.p.split(' ').map(q => pr(q).join(' ')).join('L') + (e.matches('.filo-s,.quota,.tratteggio') ? '' : 'Z')))
  document.querySelectorAll('#stanza-progetto [data-t]').forEach(e => { const [x, y] = pr(e.dataset.t); e.setAttribute('x', x); e.setAttribute('y', y) })
}
let volume = 1, giro = 0
const versoVolume = fine => {
  cancelAnimationFrame(giro); const da = volume, inizio = performance.now()
  if (calmo) return muoviStanza(volume = fine)
  const passo = ora => { const q = tra01((ora - inizio) / 1300); muoviStanza(volume = da + (fine - da) * dolce(q)); if (q < 1) giro = requestAnimationFrame(passo) }
  giro = requestAnimationFrame(passo)
}
const fasi = document.querySelectorAll('.fase')
const mostraFase = (f, k) => {
  f.dataset.stato = k; f.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.stato === String(k)))
  if (f.dataset.fase === 'progetto') versoVolume(+k)
}
fasi.forEach(f => f.addEventListener('click', e => {
  const b = e.target.closest('button'), n = f.querySelectorAll('button').length
  if (b || e.target.closest('svg')) { f.dataset.toccata = 1; mostraFase(f, b ? b.dataset.stato : (Math.max(0, +f.dataset.stato) + 1) % n) }
}))
if (!calmo) {
  fasi.forEach(f => { f.dataset.stato = ({ progetto: 0, chiavi: 0 })[f.dataset.fase] ?? -1 }); if (fasi.length) muoviStanza(volume = 0)
  const arriva = new IntersectionObserver(v => v.forEach(({ isIntersecting, target: f }) => {
    if (!isIntersecting) return
    arriva.unobserve(f); if (f.dataset.toccata) return
    if (f.dataset.fase === 'cantiere') mostraFase(f, 0)
    setTimeout(() => f.dataset.toccata || mostraFase(f, f.dataset.parte), { progetto: 700, cantiere: 1500, finiture: 150, chiavi: 1100 }[f.dataset.fase])
  }), { threshold: .45 })
  fasi.forEach(f => arriva.observe(f))
}
// i disegni si tracciano quando arrivano sullo schermo
const vede = new IntersectionObserver(v => v.forEach(x => { if (x.isIntersecting) { x.target.classList.add('visto'); vede.unobserve(x.target) } }), { threshold: .35 })
document.querySelectorAll('.riquadri article').forEach(a => vede.observe(a))

// home: ogni blocco entra ed esce in dissolvenza, senza fermare lo scorrimento
if (!calmo && porta) {
  const sfuma = new IntersectionObserver(v => v.forEach(x => x.target.classList.toggle('via', !x.isIntersecting)), { rootMargin: '-14% 0px -14% 0px' })
  document.querySelectorAll('.perche,.soglia,.fare article,.percorso article,.caso').forEach(b => { b.classList.add('sfuma'); sfuma.observe(b) })
}

// foto ingrandita
const visore = document.createElement('dialog'); visore.className = 'visore'; visore.setAttribute('aria-label', t('Foto ingrandita'))
visore.innerHTML = `<img alt=""><button aria-label="${t('Chiudi la foto')}">${t('Chiudi')}</button>`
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
  if (manca.length) { esito.textContent = t('Scrivi il tuo nome e un numero di telefono, così possiamo richiamarti.'); manca[0].focus(); return }
  const d = new FormData(f), mail = f.dataset.email; d.set('Lingua', document.documentElement.lang)
  if (f.dataset.invio) {
    const tasto = f.querySelector('button'); tasto.disabled = true; esito.textContent = t('Invio in corso…')
    try {
      const r = await fetch(f.dataset.invio, { method: 'POST', body: d, headers: { Accept: 'application/json' } }); if (!r.ok) throw r
      f.reset(); esito.textContent = t('Richiesta inviata. Ti richiamiamo al numero che ci hai lasciato.')
    } catch { esito.textContent = t('La richiesta non è partita. Riprova, oppure scrivi a {mail}.').replace('{mail}', mail) }
    tasto.disabled = false; return
  }
  const testo = [...d].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n')
  location.href = `mailto:${mail}?subject=${encodeURIComponent('Richiesta di preventivo da ' + d.get('Nome'))}&body=${encodeURIComponent(testo)}`
  esito.textContent = t('Si apre la tua email già compilata: premi invia. Se non si apre, scrivi a {mail}.').replace('{mail}', mail)
})
}
