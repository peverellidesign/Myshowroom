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

// @porta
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
