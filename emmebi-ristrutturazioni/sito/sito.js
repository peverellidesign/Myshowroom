{
const t = s => window.TESTI?.[s] ?? s
const $ = s => document.querySelector(s), calmo = matchMedia('(prefers-reduced-motion:reduce)').matches
// effetti legati allo scorrimento
const segno = $('.disegna path'), tra01 = v => Math.max(0, Math.min(1, v)), dolce = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
if (!calmo) {
  document.documentElement.classList.add('viva')
  const coppie = document.querySelectorAll('.coppia'), cornici = [...document.querySelectorAll('.cornice')]
  // il taglio a 45 gradi del marchio: dipende solo da dove si trova la foto, la pagina non si ferma mai
  const taglia = (el, q, w, h) => { const t = (w + h) * (1 - q); el.style.clipPath = q >= 1 ? 'none' : `polygon(${t}px 0, ${w + h}px 0, ${w + h}px ${h}px, ${t - h}px ${h}px)` }
  const capitoli = [...document.querySelectorAll('.fare')]
  let attesa = false, ultima = ''
  const muovi = () => {
    attesa = false
    const H = innerHeight
    // profondità: la foto scorre un poco più lenta della sua cornice
    cornici.forEach(c => { if (!c.offsetParent) return; const b = c.getBoundingClientRect(); if (b.bottom > -80 && b.top < H + 80) c.firstElementChild.style.transform = `translateY(${-12.2 * tra01((H - b.top) / (H + b.height))}%)` })
    // passaggio tra due capitoli: la pagina, sempre bianca, si vela di grigio solo mentre lo spazio che li separa attraversa lo schermo
    if (capitoli.length) {
      const velo = Math.max(0, ...capitoli.map(c => { if (!c.offsetParent) return 0; const m = (c.getBoundingClientRect().top + c.previousElementSibling.getBoundingClientRect().bottom) / 2; return 1 - Math.abs(m - H * .54) / (H * .34) }))
      const g = Math.round(255 - 35 * dolce(velo)), tinta = velo ? `rgb(${g},${g},${g})` : ''
      if (tinta !== ultima) document.body.style.backgroundColor = $('#testata').style.backgroundColor = ultima = tinta
    }
    coppie.forEach(c => { if (c.offsetParent) taglia(c.lastElementChild, dolce(tra01((H * .52 - c.getBoundingClientRect().top) / (H * .4))), c.clientWidth, c.clientHeight) })
    if (segno?.ownerSVGElement.getClientRects().length) {
      const b = segno.ownerSVGElement.getBoundingClientRect(), p = tra01((innerHeight * .95 - b.top) / (innerHeight * .6))
      segno.style.strokeDashoffset = 1 - p; segno.style.fillOpacity = tra01(p * 4 - 3)
    }
  }
  const chiedi = () => { if (!attesa) { attesa = true; requestAnimationFrame(muovi) } }
  addEventListener('scroll', chiedi, { passive: true }); addEventListener('resize', chiedi); addEventListener('hashchange', () => setTimeout(chiedi, 60)); addEventListener('load', chiedi); muovi()
}

// un filo sotto la barra quando la pagina scorre
const barra = () => $('#testata').classList.toggle('scorsa', scrollY > 24); addEventListener('scroll', barra, { passive: true }); barra()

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

// i disegni interattivi vanno avanti da soli mentre si guardano (subito: il primo passo parte appena arrivano sullo schermo);
// al primo tocco decide chi guarda, finché il blocco non esce dallo schermo
const daSolo = (area, avanti, ogni, subito) => {
  if (calmo || !area) return
  let orologio = 0, visto = false, tocco = false, primo = 0
  const voce = area.querySelector('[role=status]')
  area.style.setProperty('--ogni', ogni + 'ms')
  const regola = () => {
    clearInterval(orologio); const va = visto && !tocco && !document.hidden
    voce?.setAttribute('aria-live', va ? 'off' : 'polite'); area.classList.toggle('sola', va); if (va) orologio = setInterval(avanti, ogni)
    clearTimeout(primo); if (va && subito) primo = setTimeout(avanti, 350)
  }
  const ferma = () => { tocco = true; regola() }
  area.addEventListener('click', ferma); area.addEventListener('focusin', e => e.target.matches(':focus-visible') && ferma())
  document.addEventListener('visibilitychange', regola)
  new IntersectionObserver(v => { const ora = v.at(-1).intersectionRatio >= .4, cambia = ora !== visto; visto = ora; if (!v.at(-1).isIntersecting) tocco = false; if (cambia) regola() }, { threshold: [0, .4] }).observe(area)
}
const seguente = (area, s) => { const b = [...area.querySelectorAll(s)]; return b[(b.findIndex(x => x.getAttribute('aria-pressed') === 'true') + 1) % b.length] }

// lo spazio in apertura: le luci si accendono una alla volta, poi arriva l'immagine dopo
const spazio = $('#apertura')
if (spazio) {
  const quadri = [...spazio.querySelectorAll('.quadro')], passi = [...spazio.querySelectorAll('[data-quadro]')], pausa = spazio.querySelector('.pausa')
  let qui = 0, timer = 0, visto = true, fermo = calmo
  const DURATA = 7500; spazio.style.setProperty('--durata', DURATA + 'ms')
  // ogni luce è un pezzo della stessa foto che riemerge dal buio
  const luci = q => { const f = q.querySelector('img'), metti = () => q.style.setProperty('--foto', `url("${f.currentSrc}")`); if (f) f.complete && f.currentSrc ? metti() : f.addEventListener('load', metti, { once: true }) }
  const orario = () => {
    clearTimeout(timer); const va = visto && !fermo && !document.hidden, v = quadri[qui].querySelector('video')
    spazio.classList.toggle('va', va); if (v) va ? v.play().catch(() => {}) : v.pause()
    if (va && quadri.length > 1 && !v) timer = setTimeout(() => mostra(qui + 1), DURATA)
  }
  const mostra = n => {
    const v = quadri[qui].querySelector('video'); if (v) { v.pause(); v.currentTime = 0 }
    qui = (n + quadri.length) % quadri.length; quadri.forEach((q, i) => q.classList.toggle('accesa', i === qui)); passi.forEach((b, i) => b.setAttribute('aria-pressed', i === qui)); orario()
  }
  luci(quadri[0])
  const altri = () => quadri.slice(1).forEach(q => { q.hidden = false; luci(q) })
  document.readyState === 'complete' ? altri() : addEventListener('load', altri)
  quadri.forEach(q => q.querySelector('video')?.addEventListener('ended', () => mostra(qui + 1)))
  passi.forEach((b, i) => b.onclick = () => mostra(i))
  const segnaPausa = () => { if (pausa) { pausa.setAttribute('aria-pressed', fermo); pausa.setAttribute('aria-label', t(fermo ? 'Fai scorrere le immagini' : 'Ferma le immagini')) } }
  if (pausa) pausa.onclick = () => { fermo = !fermo; segnaPausa(); orario() }
  segnaPausa()
  let da = null
  spazio.addEventListener('pointerdown', e => { da = e.target.closest('button') ? null : [e.clientX, e.clientY] })
  addEventListener('pointerup', e => { if (da && Math.abs(e.clientX - da[0]) > 45 && Math.abs(e.clientX - da[0]) > Math.abs(e.clientY - da[1]) && quadri.length > 1) mostra(qui + (e.clientX < da[0] ? 1 : -1) * (document.dir === 'rtl' ? -1 : 1)); da = null })
  addEventListener('pointercancel', () => da = null)
  document.addEventListener('visibilitychange', orario)
  new IntersectionObserver(v => { visto = v.at(-1).intersectionRatio > .25; orario() }, { threshold: [0, .25] }).observe(spazio)
}

// la casa da toccare
const casa = $('.r-casa:not(.ampia)')
const mostraParte = b => {
  casa.querySelectorAll('[data-mostra]').forEach(x => x.setAttribute('aria-pressed', x === b))
  casa.querySelectorAll('[data-parte]').forEach(x => x.classList.toggle('spenta', b.dataset.mostra !== 'tutto' && x.dataset.parte !== b.dataset.mostra))
  $('#parte-nome').textContent = b.textContent; $('#parte-testo').textContent = b.dataset.testo
}
if (casa) casa.addEventListener('click', e => {
  const b = e.target.closest('[data-mostra]') || casa.querySelector(`[data-mostra="${(x => x?.dataset.apri || x?.dataset.parte)(e.target.closest('[data-parte],[data-apri]'))}"]`)
  if (b) mostraParte(b)
})
daSolo(casa, () => mostraParte(seguente(casa, '[data-mostra]')), 2800)

// le squadre: la linea scelta corre fino a te
const uno = $('.squadre')
const mostraSquadra = b => {
  uno.querySelectorAll('[data-squadra]').forEach(x => x.setAttribute('aria-pressed', x === b))
  uno.querySelectorAll('[data-linea]').forEach(x => {
    const tutte = b.dataset.squadra === 'tu', sua = x.dataset.linea === b.dataset.squadra
    x.classList.toggle('spenta', !tutte && !sua); x.classList.remove('va'); if (tutte || sua) { x.getBoundingClientRect(); x.classList.add('va') }
  })
  const tu = uno.querySelector('.tu'); tu.classList.remove('arriva'); tu.getBoundingClientRect(); tu.classList.add('arriva')
  $('#squadra-testo').textContent = b.dataset.testo
}
if (uno) uno.addEventListener('click', e => { const b = e.target.closest('[data-squadra]'); if (b) { mostraSquadra(b); $('.r-uno').classList.add('toccata') } })
daSolo($('.r-uno'), () => mostraSquadra(seguente(uno, '[data-squadra]')), 2600, true)

// costi, tempi, promesse: le stesse quattro lastre si ricompongono
const patti = $('.r-costi')
const mostraPatto = b => {
  patti.dataset.stato = b.dataset.promessa; patti.querySelectorAll('[data-promessa]').forEach(x => x.setAttribute('aria-pressed', x === b))
  $('#promessa-nome').textContent = b.dataset.nome; $('#promessa-testo').textContent = b.dataset.testo
}
if (patti) patti.addEventListener('click', e => { const b = e.target.closest('[data-promessa]') || e.target.closest('svg') && seguente(patti, '[data-promessa]'); if (b) mostraPatto(b) })
daSolo(patti, () => mostraPatto(seguente(patti, '[data-promessa]')), 4200)

// dentro la porta: un disegno in prospettiva, una stanza dopo l'altra fino alla casa finita
const scenaPorta = tela => {
  const g = tela.getContext('2d'), VIA = -2.2, ARRIVO = 12.45, H3 = 3
  let w = 0, h = 0, f = 0, u = 0, cam = { x: 0, y: 1.5, z: VIA, a: 0 }, k = 0, s, c
  const tono = (a, b = a) => { const v = Math.round(a + (b - a) * k); return `rgb(${v},${v},${v})` }
  // proiezione con taglio sul piano vicino
  const gira = ([x, y, z]) => { const X = x - cam.x, Z = z - cam.z; return [X * c - Z * s, y - cam.y, X * s + Z * c] }
  const su = p => [w / 2 + f * p[0] / p[2], h * .5 - f * p[1] / p[2]], N = .06
  const taglio = (a, b) => { const t = (N - a[2]) / (b[2] - a[2]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N] }
  const giro = punti => {
    const p = punti.map(gira), o = []
    p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (a[2] >= N) o.push(a); if ((a[2] >= N) !== (b[2] >= N)) o.push(taglio(a, b)) })
    if (o.length > 2) o.forEach((q, i) => { const [x, y] = su(q); i ? g.lineTo(x, y) : g.moveTo(x, y) }), g.closePath()
  }
  const faccia = (punti, pieno, tratto, spesso = 1) => { g.beginPath(); giro(punti); if (pieno) { g.fillStyle = pieno; g.fill() } if (tratto) { g.strokeStyle = tratto; g.lineWidth = spesso; g.stroke() } }
  const linee = (segni, tratto, spesso = 1) => {
    g.beginPath()
    for (const [p, q] of segni) { let a = gira(p), b = gira(q); if (a[2] < N && b[2] < N) continue; if (a[2] < N) a = taglio(a, b); else if (b[2] < N) b = taglio(b, a); g.moveTo(...su(a)); g.lineTo(...su(b)) }
    g.strokeStyle = tratto; g.lineWidth = spesso; g.stroke()
  }
  const piano = (x0, x1, z0, z1, y) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]
  const lato = (x, z0, z1, y0, y1) => [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]]
  const fronte = (z, x0, x1, y0, y1) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]
  const bordi = p => p.map((a, i) => [a, p[(i + 1) % 4]])
  const scatola = (x0, x1, y0, y1, z0, z1, alto, davanti, fianco) => {
    if (cam.x < x0) faccia(lato(x0, z0, z1, y0, y1), fianco, fianco, .6); if (cam.x > x1) faccia(lato(x1, z0, z1, y0, y1), fianco, fianco, .6)
    if (cam.y > y1) faccia(piano(x0, x1, z0, z1, y1), alto, alto, .6); faccia(fronte(z0, x0, x1, y0, y1), davanti, davanti, .6)
  }
  const tondo = (x, y, z, r, n = 40) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 6.2832), y, z + r * Math.sin(i / n * 6.2832)])
  const guscio = (X, z0, z1, pav, sx, dx, cielo) => { faccia(piano(-X, X, z0, z1, H3), cielo); faccia(piano(-X, X, z0, z1, 0), pav); faccia(lato(-X, z0, z1, 0, H3), sx); faccia(lato(X, z0, z1, 0, H3), dx) }
  // parete con il varco per la stanza seguente
  const varco = (z, X, fondo, spalla) => {
    if (z + .28 < cam.z) return
    faccia(lato(-.85, z, z + .28, 0, 2.35), spalla); faccia(lato(.85, z, z + .28, 0, 2.35), spalla); faccia(piano(-.85, .85, z, z + .28, 2.35), spalla)
    if (z <= cam.z + N) return
    g.beginPath(); giro(fronte(z, -X, X, 0, H3)); giro(fronte(z, -.85, .85, 0, 2.35)); g.fillStyle = fondo; g.fill('evenodd')
    for (const d of [.0, .09, .13]) linee([[[-.85 - d, 0, z], [-.85 - d, 2.35 + d, z]], [[-.85 - d, 2.35 + d, z], [.85 + d, 2.35 + d, z]], [[.85 + d, 2.35 + d, z], [.85 + d, 0, z]]], d ? '#9a9a9a' : '#000', d ? 1 : 1.4)
    linee([[[-X, 0, z], [-.98, 0, z]], [[.98, 0, z], [X, 0, z]], [[-X, H3, z], [X, H3, z]], [[-X, 0, z], [-X, H3, z]], [[X, 0, z], [X, H3, z]]], '#000')
  }
  const spigoli = (X, z0, z1) => [[[-X, 0, z0], [-X, 0, z1]], [[X, 0, z0], [X, 0, z1]], [[-X, H3, z0], [-X, H3, z1]], [[X, H3, z0], [X, H3, z1]]]
  // spina ungherese
  const spina = (X, z0, z1, col, passo) => { const o = []; for (let x = -X, i = 0; x < X - .01; x += col, i++) { o.push([[x, 0, z0], [x, 0, z1]]); for (let z = z0; z < z1 - .3; z += passo) o.push([[x, 0, z + (i % 2 ? .3 : 0)], [x + col, 0, z + (i % 2 ? 0 : .3)]]) } return o }
  const pannelli = (X, z0, z1, n) => { const o = [], l = (z1 - z0) / n; for (const x of [-X, X]) for (let i = 0; i < n; i++) for (const [a, b] of [[.18, .82], [1.02, 2.66]]) for (const r of [0, .06]) o.push(...bordi(lato(x, z0 + i * l + .16 + r, z0 + (i + 1) * l - .16 - r, a + r, b - r))); return o }
  const W = 2.2, griglia = [], mattoni = [], montanti = [], misure = []
  for (let x = -W; x <= W + .01; x += .55) griglia.push([[x, 0, 0], [x, 0, 4]])
  for (let z = 0; z <= 4.01; z += .5) griglia.push([[-W, 0, z], [W, 0, z]])
  for (const [x, a] of [[-W + .25, 1], [W - .25, -1]]) { misure.push([[x, 0, .3], [x, 0, 3.8]]); for (const z of [.3, 3.8]) misure.push([[x - .09, 0, z - .09], [x + .09, 0, z + .09]]) }
  for (let y = 0, r = 0; y < 2.95; y += .24, r++) { mattoni.push([[-W, y, 4.28], [-W, y, 8]]); for (let z = 4.28 + (r % 2 ? .28 : .56); z < 8; z += .56) mattoni.push([[-W, y, z], [-W, Math.min(3, y + .24), z]]) }
  for (let z = 4.6; z < 8; z += .55) montanti.push([[W, 0, z], [W, 3, z]], [[W, 0, z + .08], [W, 3, z + .08]])
  const tubi = [[[W, .4, 4.28], [W, .4, 6.6]], [[W, .4, 6.6], [W, 1.9, 6.6]], [[W, 1.9, 6.6], [W, 1.9, 8]], [[W, .62, 4.28], [W, .62, 6.3]], [[W, .62, 6.3], [W, 3, 6.3]]]
  const spinaC = spina(W, 8.28, 12, .55, .17), pannC = pannelli(W, 8.4, 11.9, 3), spinaD = spina(3, 12.28, 18.4, .6, .2), pannD = pannelli(3, 13.2, 18.2, 4)
  // la città oltre la finestra, senza pretese: qualche torre di Milano ridotta a geometria
  const torri = [[-15, 3.4, 5], [-9, 6.6, 2.6], [-4.4, 4.4, 3.4], [1.6, 7.4, 2.2], [5.4, 5.6, 2.2], [9.6, 2.8, 6], [-21, 4.6, 4], [17, 6, 2.4], [-28, 3, 6], [22, 3.6, 7]]
  const citta = () => {
    g.save(); g.beginPath(); giro(fronte(18.4, -2.05, 2.05, .95, 2.62)); g.clip()
    g.fillStyle = tono(238, 14); g.fillRect(0, 0, w, h)
    // il sole scende e diventa luna
    const [sx, sy] = su(gira([-6 + 15 * k, 9.6 - 5 * Math.sin(k * Math.PI), 60])), r = f * .95 / 48
    g.beginPath(); g.arc(sx, sy, r, 0, 7); g.fillStyle = tono(255, 236); g.fill()
    torri.forEach(([x, y, l], i) => {
      const z = 52 + i % 3 * 5, t = tono([206, 190, 214][i % 3], [40, 30, 52][i % 3]); faccia(fronte(z, x, x + l, -6, y), t)
      if (i === 1) faccia(fronte(z - .1, x - .6, x + l + .6, y - 2.6, y), t) // la torre che si allarga in cima
      if (i === 3) faccia([[x + l * .4, y, z], [x + l * .6, y, z], [x + l * .5, y + 2.6, z]], t)
      if (k > .02) { g.beginPath(); for (let a = 0; a < 4; a++) for (let b = 0; b < 7; b++) if ((a * 7 + b * 5 + i * 3) % 4 < 2) giro(fronte(z - .2, x + .35 + a * l / 4, x + .35 + a * l / 4 + l * .1, y - .9 - b, y - .55 - b)); g.fillStyle = `rgba(255,255,255,${k * .8})`; g.fill() }
    })
    g.restore()
  }
  const soggiorno = () => {
    guscio(3, 12.28, 18.4, tono(222, 58), tono(236, 74), tono(244, 88), tono(252, 60))
    linee(spinaD, tono(186, 88), .8); linee(pannD, tono(200, 112), .8)
    faccia(fronte(18.4, -3, 3, 0, 3), tono(247, 96)); citta()
    const nero = tono(0, 0), filo = tono(20, 190)
    for (const d of [0, .07]) linee(bordi(fronte(18.4, -2.05 - d, 2.05 + d, .95 - d, 2.62 + d)), d ? tono(170, 150) : filo, d ? 1 : 1.6)
    linee([[[-.68, .95, 18.4], [-.68, 2.62, 18.4]], [[.68, .95, 18.4], [.68, 2.62, 18.4]]], filo, 1.6)
    linee([...spigoli(3, 12.28, 18.4), [[-3, 3, 18.4], [3, 3, 18.4]], [[-3, 0, 18.4], [3, 0, 18.4]], [[-3, 0, 18.4], [-3, 3, 18.4]], [[3, 0, 18.4], [3, 3, 18.4]]], tono(0, 170))
    linee([[[-2.92, 2.88, 13], [-2.92, 2.88, 18.38]], [[2.92, 2.88, 13], [2.92, 2.88, 18.38]], [[-2.92, 2.88, 18.38], [2.92, 2.88, 18.38]]], tono(180, 120))
    // quadro: il taglio a 45 gradi
    faccia(lato(-2.97, 15.2, 17, 1.12, 2.5), tono(255, 232), nero, 1.4); faccia([[-2.96, 1.12, 15.2], [-2.96, 1.12, 16.4], [-2.96, 2.5, 17], [-2.96, 2.5, 16.1]], nero)
    // luce sul pavimento: di giorno dalla finestra
    if (k < .98) { g.globalAlpha = 1 - k; const d = (k - .4) * 2; faccia([[-1.9, 0, 18.2], [-.75, 0, 18.2], [-.95 + d, 0, 14.2], [-2.3 + d, 0, 14.2]], 'rgba(255,255,255,.7)'); faccia([[-.6, 0, 18.2], [.6, 0, 18.2], [.55 + d, 0, 14.2], [-.75 + d, 0, 14.2]], 'rgba(255,255,255,.7)'); faccia([[.75, 0, 18.2], [1.9, 0, 18.2], [2.1 + d, 0, 14.2], [.75 + d, 0, 14.2]], 'rgba(255,255,255,.7)'); g.globalAlpha = 1 }
    faccia(piano(-1.75, 1.75, 14.5, 16.7, .01), tono(250, 128), tono(150, 170)); linee(bordi(piano(-1.65, 1.65, 14.6, 16.6, .012)), tono(190, 160), .8)
    // pianta
    linee(Array.from({ length: 11 }, (_, i) => { const a = -1.25 + i * .25; return [[2.35, .5, 17.7], [2.35 + Math.sin(a) * .62, .55 + Math.cos(a) * 1.05, 17.7]] }), tono(0, 10), 1.6)
    for (let i = 0; i < 11; i++) { const a = -1.25 + i * .25, l = .62 + (i % 3) * .1, X = 2.35 + Math.sin(a) * l, Y = .62 + Math.cos(a) * (1.05 + i % 2 * .2), u = Math.cos(a) * .075, v = Math.sin(a) * .075; faccia([[X - Math.sin(a) * .36, Y - Math.cos(a) * .4, 17.7], [X - u, Y + v, 17.7], [X + Math.sin(a) * .16, Y + Math.cos(a) * .2, 17.7], [X + u, Y - v, 17.7]], nero) }
    scatola(2.12, 2.58, 0, .5, 17.45, 17.9, tono(255, 190), tono(255, 170), tono(214, 130))
    // divano
    const da = tono(255, 214), df = tono(240, 168), dl = tono(214, 132)
    scatola(-1.4, 1.4, .1, .82, 17.25, 17.5, da, df, dl); scatola(-1.4, 1.4, .1, .42, 16.5, 17.25, da, df, dl); scatola(-1.62, -1.4, .1, .6, 16.45, 17.5, da, df, dl); scatola(1.4, 1.62, .1, .6, 16.45, 17.5, da, df, dl)
    linee([[[0, .42, 16.5], [0, .42, 17.25]], [[0, .42, 17.25], [0, .82, 17.25]], [[0, .1, 16.5], [0, .42, 16.5]], ...bordi(fronte(16.5, -1.4, 1.4, .1, .42)), [[-1.4, .82, 17.25], [1.4, .82, 17.25]]], tono(120, 90), .8)
    scatola(.75, 1.2, .43, .78, 17.05, 17.2, tono(30, 0), nero, nero)
    // tavolino
    const sotto = tondo(.1, .06, 15.9, .46), sopra = tondo(.1, .34, 15.9, .52); faccia(sotto, nero); faccia([[-.36, .06, 15.9], [.56, .06, 15.9], [.62, .34, 15.9], [-.42, .34, 15.9]], nero); faccia(sopra, tono(26, 60), tono(0, 200))
    // poltrona
    const pa = tono(46, 70), pf = tono(16, 24), pl = tono(0, 8)
    scatola(-2.3, -2.08, .1, .8, 14.7, 15.5, pa, pf, pl); scatola(-2.08, -1.4, .1, .4, 14.7, 15.5, pa, pf, pl); scatola(-2.08, -1.42, .4, .58, 15.36, 15.5, pa, pf, pl); scatola(-2.08, -1.42, .4, .58, 14.7, 14.84, pa, pf, pl)
    // lampada ad anello
    const y = 2.02, z = 15.9; linee([[[.1, 3, z], [-.42, y, z]], [[.1, 3, z], [.62, y, z]], [[.1, 3, z], [.1, y, z + .52]]], tono(60, 190), .8)
    if (k > .02) { const [lx, ly] = su(gira([.1, y, z])), R = h * .62, a = g.createRadialGradient(lx, ly, 0, lx, ly, R); a.addColorStop(0, `rgba(255,255,255,${.5 * k})`); a.addColorStop(.35, `rgba(255,255,255,${.16 * k})`); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h) }
    faccia(tondo(.1, y, z, .53), '', tono(0, 255), Math.max(2, h * .011))
  }
  const cantiere = () => {
    guscio(W, 4.28, 8, '#e9e9e9', '#f4f4f4', '#fafafa', '#efefef')
    linee(mattoni, '#c6c6c6', .8); linee(montanti, '#b8b8b8', .8)
    for (let z = 7.6; z > 4.3; z -= .66) scatola(-W, W, 2.8, 3, z, z + .14, '#fff', '#1b1b1b', '#000'), faccia(piano(-W, W, z, z + .14, 2.8), '#000')
    linee(tubi, '#000', 2.4); linee(spigoli(W, 4.28, 8), '#000')
    // scala da cantiere
    const S = []; for (const z of [6.1, 6.6]) S.push([[-1.95, 0, z], [-1.5, 2.1, z]], [[-1.05, 0, z], [-1.5, 2.1, z]]); for (let i = 1; i < 7; i++) { const u = i / 7; S.push([[-1.05 - .45 * u, 2.1 * u, 6.1], [-1.05 - .45 * u, 2.1 * u, 6.6]], [[-1.95 + .45 * u, 2.1 * u, 6.1], [-1.95 + .45 * u, 2.1 * u, 6.6]]) }
    linee(S, '#000', 1.3)
  }
  const disegno = () => {
    guscio(W, 0, 4, '#fff', '#fff', '#fff', '#fff'); linee(griglia, '#dcdcdc'); linee(misure, '#8a8a8a')
    g.setLineDash([5, 5]); linee([...bordi(lato(-W, 1.2, 2.8, .9, 2.4)), ...bordi(lato(W, 1.2, 2.8, 0, 2.4)), [[-W, 1.5, 0], [-W, 1.5, 1.2]], [[-W, 1.5, 2.8], [-W, 1.5, 4]]], '#8a8a8a'); g.setLineDash([])
    linee(spigoli(W, 0, 4), '#000')
  }
  const disegna = () => {
    s = Math.sin(cam.a); c = Math.cos(cam.a); g.clearRect(0, 0, w, h); g.lineJoin = 'round'
    soggiorno()
    if (cam.z < 12.28) varco(12, W, '#f6f6f6', '#dedede')
    if (cam.z < 12) { guscio(W, 8.28, 12, '#e4e4e4', '#f1f1f1', '#f7f7f7', '#fff'); linee(spinaC, '#b4b4b4', .8); linee(pannC, '#b0b0b0', .8); linee(spigoli(W, 8.28, 12), '#000'); }
    if (cam.z < 8.28) varco(8, W, '#ededed', '#cfcfcf')
    if (cam.z < 8) cantiere()
    if (cam.z < 4.28) varco(4, W, '#fff', '#ececec')
    if (cam.z < 4) disegno()
    g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(.5, .5, w - 1, h - 1)
    // giorno e sera: quanto manca e dove si è
    if (cam.z > ARRIVO - .6) {
      const l = 40, y = h - 17, col = tono(0, 255); g.globalAlpha = tra01((cam.z - ARRIVO + .6) / .6)
      g.strokeStyle = g.fillStyle = col; g.lineWidth = 1; g.beginPath(); g.moveTo(w / 2 - l, y); g.lineTo(w / 2 + l, y); g.stroke()
      g.beginPath(); g.arc(w / 2 - l + 2 * l * u, y, 4.5, 0, 7); g.fill(); g.globalAlpha = 1
    }
  }
  // movimento: si cammina fino in fondo, poi si guarda intorno; il dito o il mouse decidono direzione e ora del giorno
  let passo = 0, inizio = 0, aperta = false, vista = false, arrivato, ultimoTocco = -1e9, voluto = .1, quieta = 0
  const DURATA = 6800, liscio = q => q * q * q * (q * (q * 6 - 15) + 10)
  const misura = () => { const r = tela.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); const W2 = tela.clientWidth, H2 = tela.clientHeight; if (!W2) return; w = W2; h = H2; tela.width = w * d; tela.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); f = h * .7333 }
  const quadro = ora => {
    passo = 0; if (!vista) return
    if (!inizio) inizio = ora
    const q = aperta ? tra01((ora - inizio) / DURATA) : 0; if (aperta) cam.z = VIA + (ARRIVO - VIA) * liscio(q)
    if (q === 1) {
      if (arrivato) { arrivato(); arrivato = 0; quieta = ora }
      const libera = ora - ultimoTocco > 2600; if (libera && voluto >= 0 && ultimoTocco > 0) { quieta = ora - Math.acos(1 - 2 * u) / .00042; ultimoTocco = -1e9 }
      const meta = libera ? (1 - Math.cos((ora - quieta) * .00042)) / 2 : voluto; u += (meta - u) * .07
    } else u += (0 - u) * .1
    k = tra01((u - .25) / .5); k = k * k * (3 - 2 * k)
    const giro = (u - .5) * tra01((q - .85) / .15) ; cam.x += (giro * 1.5 - cam.x) * .12; cam.a = -cam.x * .1; cam.y = 1.5 + Math.sin(q * 40) * .012 * (q < 1 ? 1 : 0)
    disegna(); if (aperta) passo = requestAnimationFrame(quadro)
  }
  const vai = () => { if (!passo) passo = requestAnimationFrame(quadro) }
  addEventListener('resize', () => { misura(); vai() }); addEventListener('hashchange', () => setTimeout(() => { misura(); vai() }, 60)); misura()
  new IntersectionObserver(v => { vista = v.at(-1).isIntersecting; if (vista) { if (!w) misura(); vai() } }).observe(tela)
  return {
    apri(fine) { aperta = true; inizio = calmo ? -1e9 : 0; arrivato = fine; if (calmo) { fine(); cam.z = ARRIVO; u = voluto = .1; k = 0; ultimoTocco = 1e12; aperta = false; vista = true; misura(); disegna() } else vai() },
    chiudi() { aperta = false; arrivato = 0; setTimeout(() => { if (!aperta) { cam = { x: 0, y: 1.5, z: VIA, a: 0 }; k = u = 0; ultimoTocco = -1e9; vai() } }, calmo ? 0 : 1000) },
    guarda(v) { voluto = tra01(v); ultimoTocco = calmo ? 1e12 : performance.now(); if (calmo) { u = voluto; k = dolce(u); cam.x = (u - .5) * 1.5; cam.a = -cam.x * .1; disegna() } },
    get ora() { return voluto }
  }
}
// la porta: si apre, si attraversa il cantiere e si arriva nella casa finita
const porta = $('#porta')
if (porta) {
  const scena = scenaPorta(porta.querySelector('canvas')), frase = s => { const p = $('#porta-testo'); if (p.textContent === t(s)) return; p.classList.add('via'); setTimeout(() => { p.textContent = t(s); p.classList.remove('via') }, calmo ? 0 : 260) }
  const stato = si => {
    if (porta.getAttribute('aria-expanded') === String(si) && si) return
    porta.setAttribute('aria-expanded', si); porta.setAttribute('aria-label', t(si ? 'Chiudi la porta' : 'Apri la porta'))
    if (si) scena.apri(() => frase('E trovare la tua casa, finita.')); else { scena.chiudi(); frase('Per vederti aprire la porta.') }
  }
  stato(false)
  // si apre da sola ogni volta che torna sullo schermo; dal primo tocco decide chi guarda
  let daSola = 0
  const guarda = new IntersectionObserver(v => {
    clearTimeout(daSola)
    if (v.at(-1).intersectionRatio >= .5) daSola = setTimeout(() => stato(true), 1300); else if (!v.at(-1).isIntersecting) stato(false)
  }, { threshold: [0, .5] })
  if (!calmo) guarda.observe(porta)
  // muovendo il dito o il mouse ci si guarda intorno e il giorno diventa sera; un tocco apre o chiude
  let giu = null, trascina = false
  const verso = e => { const r = porta.getBoundingClientRect(); scena.guarda((e.clientX - r.left) / r.width) }
  porta.addEventListener('pointerdown', e => { giu = e.clientX; trascina = false })
  porta.addEventListener('pointermove', e => { if (giu !== null && Math.abs(e.clientX - giu) > 8) trascina = true; if (e.pointerType === 'mouse' || giu !== null) verso(e) })
  for (const x of ['pointerup', 'pointercancel']) addEventListener(x, () => giu = null)
  porta.addEventListener('keydown', e => { const d = { ArrowLeft: -.2, ArrowRight: .2 }[e.key]; if (d) { e.preventDefault(); scena.guarda(scena.ora + d) } })
  porta.onclick = e => { if (trascina && e.detail) return trascina = false; clearTimeout(daSola); guarda.disconnect(); stato(porta.getAttribute('aria-expanded') !== 'true') }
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
  const scelto = f.querySelector(`button[data-stato="${k}"]`), frase = f.querySelector('.frase-scena'); if (scelto?.dataset.testo && frase) frase.textContent = scelto.dataset.testo
  if (f.dataset.fase === 'progetto') versoVolume(+k)
}
fasi.forEach(f => f.addEventListener('click', e => {
  const b = e.target.closest('button'), n = f.querySelectorAll('button').length
  if (b || e.target.closest('svg')) { f.dataset.toccata = 1; mostraFase(f, b ? b.dataset.stato : (Math.max(0, +f.dataset.stato) + 1) % n) }
}))
fasi.forEach(f => daSolo(f, () => { const n = f.querySelectorAll('button').length; mostraFase(f, (Math.max(-1, +f.dataset.stato) + 1) % n) }, { progetto: 3600, cantiere: 3000, finiture: 3300, chiavi: 3900 }[f.dataset.fase] || 4000))
if (!calmo) {
  fasi.forEach(f => { f.dataset.stato = ({ progetto: 0, cantiere: -1, finiture: -1, chiavi: 0, insieme: -1 })[f.dataset.fase] ?? f.dataset.parte }); if (fasi.length) muoviStanza(volume = 0)
  const arriva = new IntersectionObserver(v => v.forEach(({ isIntersecting, target: f }) => {
    if (!isIntersecting) return
    arriva.unobserve(f); if (f.dataset.toccata) return
    if (f.dataset.fase === 'cantiere') mostraFase(f, 0)
    setTimeout(() => f.dataset.toccata || mostraFase(f, f.dataset.parte), { progetto: 700, cantiere: 1500, finiture: 150, chiavi: 1100, insieme: 0 }[f.dataset.fase] ?? 0)
  }), { threshold: .45 })
  fasi.forEach(f => arriva.observe(f))
}
// i disegni si tracciano quando arrivano sullo schermo
const vede = new IntersectionObserver(v => v.forEach(x => { if (x.isIntersecting) { x.target.classList.add('visto'); vede.unobserve(x.target) } }), { threshold: .35 })
document.querySelectorAll('.riquadri article').forEach(a => vede.observe(a))

// home: ogni blocco entra ed esce in dissolvenza, senza fermare lo scorrimento
if (!calmo && porta) {
  const sfuma = new IntersectionObserver(v => v.forEach(x => x.target.classList.toggle('via', !x.isIntersecting)), { rootMargin: '-14% 0px -14% 0px' })
  document.querySelectorAll('.perche,.fare>h2,.fare>p,.fare article,.percorso article,.vetrina,.insieme>h2,.insieme article,.caso,.cantiere').forEach(b => { b.classList.add('sfuma'); sfuma.observe(b) })
}

// i numeri salgono insieme al loro disegno
if (!calmo) document.querySelectorAll('[data-conta]').forEach(c => {
  const fino = +c.dataset.conta, dura = 1700; let via = 0
  new IntersectionObserver((v, o) => {
    if (!v.at(-1).isIntersecting) return
    o.disconnect(); c.style.cssText = `display:inline-block;min-width:${c.getBoundingClientRect().width}px`; const sali = ora => { via ||= ora; const q = Math.min((ora - via) / dura, 1); c.textContent = Math.round(fino * (1 - (1 - q) ** 3)); if (q < 1) requestAnimationFrame(sali) }; requestAnimationFrame(sali)
  }, { threshold: .6 }).observe(c.closest('article'))
})

// dal cantiere: le storie scorrono da sole quando sono sullo schermo; la pagina resta libera
const palco = $('.storie')
if (palco) {
  const barre = palco.querySelector('.barre'), pausa = palco.querySelector('.pausa'), audio = palco.querySelector('.audio'), DURATA = 5200
  let carte = [], ora = 0, passato = 0, prima = 0, visto = false, fermo = calmo, giro = 0
  const filmato = () => carte[ora]?.querySelector('video')
  const segna = () => { pausa.setAttribute('aria-pressed', fermo); pausa.setAttribute('aria-label', t(fermo ? 'Fai scorrere le storie' : 'Ferma le storie')) }
  const va = () => visto && !fermo && !document.hidden
  const passo = adesso => {
    giro = 0; if (!va()) { prima = 0; return }
    const v = filmato(); let q
    if (v && !v.error) { q = v.duration ? v.currentTime / v.duration : 0; if (v.ended) q = 1 } else { passato += prima ? Math.min(adesso - prima, 100) : 0; q = passato / DURATA }
    prima = adesso; barre.children[ora]?.style.setProperty('--q', Math.min(q, 1))
    if (q >= 1) mostra(ora + 1); else giro = requestAnimationFrame(passo)
  }
  const regola = () => { const v = filmato(); if (v) va() ? v.play().catch(() => {}) : v.pause(); if (va() && !giro) { prima = 0; giro = requestAnimationFrame(passo) } }
  const mostra = n => {
    const N = carte.length; ora = (n + N) % N; passato = 0
    carte.forEach((c, i) => {
      const d = (i - ora + N) % N, posto = d < 3 ? d : d === N - 1 ? -1 : 3, v = c.querySelector('video')
      c.dataset.posto = posto; if (posto) c.setAttribute('aria-hidden', 'true'); else c.removeAttribute('aria-hidden')
      if (v) { if (d < 2 && !v.src) v.src = v.dataset.src; if (posto) v.pause(); else v.currentTime = 0 }
    });
    [...barre.children].forEach((b, i) => b.style.setProperty('--q', i < ora ? 1 : 0))
    audio.hidden = !filmato(); regola()
  }
  const monta = () => { carte = [...palco.querySelectorAll('figure')]; barre.replaceChildren(...carte.map(() => document.createElement('i'))); mostra(0) }
  palco.querySelector('.avanti').onclick = () => mostra(ora + 1); palco.querySelector('.indietro').onclick = () => mostra(ora - 1)
  pausa.onclick = () => { fermo = !fermo; segna(); regola() }
  audio.onclick = () => { const muto = audio.getAttribute('aria-pressed') !== 'true'; audio.setAttribute('aria-pressed', muto); palco.querySelectorAll('video').forEach(v => { v.muted = !muto }); regola() }
  let da = null; const verso = document.dir === 'rtl' ? -1 : 1
  palco.addEventListener('pointerdown', e => { da = e.clientX })
  palco.addEventListener('pointerup', e => { const d = da === null ? 0 : (e.clientX - da) * verso; da = null; if (Math.abs(d) > 36) { mostra(ora + (d < 0 ? 1 : -1)); palco.addEventListener('click', k => { k.stopPropagation(); k.preventDefault() }, { capture: true, once: true }); setTimeout(() => palco.dispatchEvent(new Event('click')), 0) } })
  palco.addEventListener('pointercancel', () => { da = null })
  document.addEventListener('visibilitychange', regola)
  new IntersectionObserver(v => { visto = v.at(-1).intersectionRatio >= .5; regola() }, { threshold: [0, .5] }).observe(palco)
  segna(); monta()
  // le storie vere, appena il visitatore si avvicina
  const carica = async () => {
    const via = palco.dataset.fonte, r = await fetch(via + 'elenco.json'), { voci } = await r.json(), buono = f => /^[\w-]+\.(jpg|webp|png|mp4)$/.test(f)
    const nuove = voci.filter(v => buono(v.file)); if (!nuove.length) return
    const tempo = new Intl.RelativeTimeFormat(document.documentElement.lang, { numeric: 'auto' })
    const fa = q => { const o = (q - Date.now()) / 36e5; return o > -1 ? tempo.format(Math.min(-1, Math.round(o * 60)), 'minute') : o > -24 ? tempo.format(Math.round(o), 'hour') : tempo.format(Math.round(o / 24), 'day') }
    carte.forEach(c => c.remove())
    palco.prepend(...nuove.map((v, i) => {
      const c = document.createElement('figure'), m = document.createElement(v.video ? 'video' : 'img'), f = document.createElement('figcaption'), q = document.createElement('time'); c.dataset.posto = Math.min(i, 3)
      if (v.video) { m.muted = m.playsInline = true; m.preload = 'metadata'; m.dataset.src = via + 'media/' + v.file; if (buono(v.poster)) m.poster = via + 'media/' + v.poster } else { m.src = via + 'media/' + v.file; m.alt = v.testo || ''; if (i > 2) m.loading = 'lazy' }
      q.dateTime = new Date(v.quando).toISOString(); q.textContent = fa(v.quando); if (Date.now() - v.quando < 864e5) q.className = 'oggi'
      f.append(q, v.testo || ''); c.append(m, f); return c
    })); monta()
  }
  if (palco.dataset.fonte && location.protocol.startsWith('http')) new IntersectionObserver((v, o) => { if (v.at(-1).isIntersecting) { o.disconnect(); carica().catch(() => {}) } }, { rootMargin: '900px' }).observe(palco)
}

// foto ingrandita: si sfoglia con le frecce, con la tastiera o col dito
const visore = document.createElement('dialog'); visore.className = 'visore'; visore.setAttribute('aria-label', t('Foto ingrandita'))
visore.innerHTML = '<img alt=""><button class="chiudi"></button><div><button class="prec"></button><span role="status"></span><button class="succ"></button></div>'
document.body.append(visore)
let serie = [], quale = 0, daX = null
const grande = n => { quale = (n + serie.length) % serie.length; const b = serie[quale], i = visore.firstChild; i.src = b.dataset.grande; i.alt = b.querySelector('img').alt; if (!calmo) i.animate([{ opacity: 0 }, { opacity: 1 }], 260); visore.querySelector('span').textContent = `${quale + 1} / ${serie.length}` }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-grande]'); if (!b) return
  serie = [...b.closest('.galleria').querySelectorAll('[data-grande]')]; visore.querySelector('.chiudi').textContent = t('Chiudi'); visore.querySelector('.chiudi').setAttribute('aria-label', t('Chiudi la foto')); visore.querySelector('.prec').setAttribute('aria-label', t('Foto precedente')); visore.querySelector('.succ').setAttribute('aria-label', t('Foto successiva'))
  grande(serie.indexOf(b)); visore.showModal()
})
const verso1 = () => document.documentElement.dir === 'rtl' ? -1 : 1
visore.addEventListener('click', e => { if (e.target.closest('.prec')) grande(quale - 1); else if (e.target.closest('.succ')) grande(quale + 1); else if (e.target.closest('.chiudi') || e.target === visore) visore.close() })
visore.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) grande(quale + d * verso1()) })
visore.addEventListener('pointerdown', e => daX = e.clientX)
visore.addEventListener('pointerup', e => { const d = e.clientX - daX; if (Math.abs(d) > 45) grande(quale - Math.sign(d) * verso1()) })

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
