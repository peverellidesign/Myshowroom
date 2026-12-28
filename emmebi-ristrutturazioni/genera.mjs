// Genera le pagine del sito: node genera.mjs   (il risultato è nella cartella sito/)
// node genera.mjs --anteprima CARTELLA crea invece una versione in un solo file, per farla vedere.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, cpSync, readdirSync, rmSync } from 'node:fs'
import { azienda as A, progetti as tuttiProgetti, frase, parti, squadre, casoStudio, percorso, primaDopo as confronti, servizi, motivi, team, domande } from './sorgenti/contenuti.mjs'
import { stanze } from './sorgenti/stanza.mjs'
const progetti = tuttiProgetti.filter(p => !p.nascosto), primaDopo = confronti.filter(c => !c.nascosto)
const qui = new URL('.', import.meta.url).pathname, misure = JSON.parse(readFileSync(qui + 'sorgenti/foto.json'))
const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const MARCHIO = 'M168 712 376.1 502.1A96 96 0 0 1 540 565A95.5 95.5 0 0 1 615 712H525L555.2 681.2A30 30 0 0 0 512.8 638.8L440 712H347L465.2 591.2A30 30 0 0 0 422.8 548.8L262 712Z'

const foto = (n, alt, sizes, subito) => {
  const m = misure[n]; if (!m) throw Error('Foto mancante: ' + n)
  return `<img src="img/${n}-${m.l[Math.min(1, m.l.length - 1)]}.webp" srcset="${m.l.map(l => `img/${n}-${l}.webp ${l}w`).join(', ')}" sizes="${sizes}" width="${m.w}" height="${m.h}" alt="${E(alt)}" ${subito ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`
}
const serie = n => misure[n].l.map(l => `img/${n}-${l}.webp ${l}w`).join(', ')
const pagProgetto = p => `progetto-${p.id}.html`
const altCopertina = p => p.foto.find(f => f[0] === p.copertina)?.[1] || p.nome
const paginaScheda = p => `<a href="${pagProgetto(p)}"><span class="cornice">${foto(p.copertina, altCopertina(p), '(max-width:760px) 100vw, 60vw')}</span><h3>${E(p.nome)}</h3></a>`
const griglia = `<div class="griglia">${progetti.map(paginaScheda).join('')}</div>`
const mezzo = (c, k, scuro) => `<article class="scena mezza${scuro ? ' scura' : ''}">${foto(c[k.toLowerCase()], c['alt' + k], '(max-width:860px) 100vw, 60vw')}<div><h2>${k}</h2><p>${E(c['testo' + k])}</p>${c.nota ? `<small>${E(c.nota)}</small>` : ''}</div></article>`

// disegni dei riquadri "Cosa facciamo"
const CASA = `<svg class="casa" viewBox="60 20 520 476" aria-hidden="true">
<g data-parte="tetto"><path d="M320 30 76 274H112L320 66 528 274H564Z"/></g>
<g data-parte="muri"><path d="M120 274H136V470H120ZM504 274H520V470H504ZM136 274H504V286H136ZM330 286H342V470H330Z"/></g>
<g data-parte="impianti"><path class="tratto" d="M136 304H226V336M504 312H472V344M320 274V220M342 452H362"/><path d="M212 350a14 14 0 0 1 28 0ZM456 344H488V350H456ZM306 206a14 14 0 1 0 28 0 14 14 0 1 0-28 0Z"/></g>
<g data-parte="bagno"><path class="tratto" d="M342 368H504M342 394H504M342 420H362M342 446H362M466 420H504M466 446H504M368.500 368V406M395.500 368V406M422.500 368V406M449.500 368V406M476.500 368V470"/><path d="M362 408H466V424A28 28 0 0 1 438 452H390A28 28 0 0 1 362 424Z"/></g>
<g data-parte="finiture"><path d="M120 470H520V484H120Z"/><path d="M182 470V446H206V422H230V398H254V374H278V350H302V326H330V350H326V374H302V398H278V422H254V446H230V470Z"/></g></svg>`
const LINEE = `<svg class="traccia" viewBox="60 0 88 220" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">${squadre.map((_, i) => { const y = 22 + i * 44, d = Math.abs(y - 110), v = `M-300 ${y}H${104 - d}L104 110`; return `<g data-linea="${i}"><path pathLength="1" d="${v}"/><path class="corre" pathLength="1" d="${v}H148"/></g>` }).join('')}<path class="forte" pathLength="1" d="M104 110H148"/><path class="nodo" d="M72 84H134V136H72Z"/><g transform="translate(103 110) scale(.125) translate(-391.500 -591)"><path class="segno" d="${MARCHIO}"/></g></svg>`
const caso = progetti.find(p => p.id === casoStudio)

const pagine = [
  { file: 'index.html', titolo: 'Ristrutturazioni chiavi in mano a Milano | Emmebi', desc: `Emmebi ristruttura case di pregio a Milano dal ${A.dal}, dall’inizio alla fine: progetto, pratiche, cantiere e finiture. Un solo referente. Chiedi un preventivo.`, immagine: 'casa-larga',
    corpo: `
<section class="perche"><h1>Perché lo facciamo</h1><button class="porta" id="porta" aria-expanded="true" aria-label="Apri la porta"><picture><source media="(max-width:860px)" srcset="${serie('casa-alta')}" sizes="80vw">${foto('casa-larga', 'Casa ristrutturata da Emmebi, con parete in pietra e rivestimenti in legno', '900px', true)}</picture><i></i><i></i></button><p id="porta-testo" role="status">Per vederti aprire la porta.</p></section>
<section class="fare"><h2>Come lo facciamo</h2><div class="riquadri due">
<article class="r-uno"><div class="testo"><h3>Una persona sola</h3><p id="squadra-testo" role="status">Le squadre le coordiniamo noi. Tu parli sempre con lo stesso referente.</p></div><div class="squadre"><div role="group" aria-label="Scegli una squadra">${squadre.map(([n, t], i) => `<button data-squadra="${i}" data-testo="${E(t)} Li coordiniamo noi." aria-pressed="false">${E(n)}</button>`).join('')}</div>${LINEE}<button class="tu" data-squadra="tu" data-testo="Parli solo con noi. Alle squadre pensiamo noi." aria-pressed="false">Tu</button></div></article>
<article class="r-costi"><div class="testo"><h3>Costi chiari</h3><p>Un preventivo diviso voce per voce.</p></div><ul class="foglio" aria-hidden="true">${['Demolizioni', 'Impianti', 'Rivestimenti', 'Finiture'].map(x => `<li>${x}<i></i></li>`).join('')}</ul></article>
</div></section>
<section class="fare cosa"><h2>Che cosa facciamo</h2><p class="sotto">${E(frase)}</p><div class="riquadri">
<article class="r-casa"><div class="testo"><h3 id="parte-nome">${E(parti[0][1])}</h3><p id="parte-testo" role="status">${E(parti[0][2])}</p></div>${CASA}<div class="tasti" role="group" aria-label="Scegli una parte della casa">${parti.map(([k, n, t], i) => `<button data-mostra="${k}" data-testo="${E(t)}" aria-pressed="${!i}">${E(n)}</button>`).join('')}</div></article>
</div></section>
<section class="percorso" aria-label="Le quattro fasi"><div class="riquadri due">${percorso.map(f => `<article class="fase" data-fase="${f.id}" data-stato="${f.parte}" data-parte="${f.parte}"><div class="testo"><h3>${E(f.nome)}</h3><p>${E(f.testo)}</p></div>${stanze[f.id]}<div class="tasti" role="group" aria-label="${E(f.nome)}">${f.tasti.map((t, k) => `<button data-stato="${k}" aria-pressed="${k === f.parte}">${E(t)}</button>`).join('')}</div><a class="filo" href="${f.vai[0]}">${E(f.vai[1])}</a></article>`).join('')}</div></section>
<section class="caso"><h2>Caso studio</h2><a href="${pagProgetto(caso)}"><span class="cornice">${foto('villa-lucernario', 'Lucernario ovale incorniciato dagli stucchi', '(max-width:860px) 100vw, 90vw')}</span></a><div><h3>${E(caso.nome)}</h3><p>${E(caso.breve)}</p><span><a class="filo" href="${pagProgetto(caso)}">Guarda il progetto</a><a class="filo" href="progetti.html">Tutti i progetti</a></span></div></section>
${primaDopo.filter(c => !c.soloProgetto).map(c => `<section class="coppia" id="prima-e-dopo" aria-label="Prima e dopo: ${E(c.nome)}">${mezzo(c, 'Prima')}${mezzo(c, 'Dopo', true)}</section>`).join('')}` },

  { file: 'progetti.html', voce: 'Progetti', titolo: 'Progetti di ristrutturazione a Milano e non solo | Emmebi', desc: 'Le case ristrutturate da Emmebi: interni d’epoca, scale in marmo, pareti in pietra, bagni in piastrelle decorate. A Milano e non solo.', immagine: 'casa-larga',
    corpo: `<section class="testa"><h1>Progetti</h1></section><section class="blocco su">${griglia}</section>` },

  ...progetti.map((p, i) => {
    const s = progetti[(i + 1) % progetti.length]
    return { file: pagProgetto(p), sotto: 'progetti.html', titolo: `${p.titolo} | Emmebi`, desc: `${p.breve} Un progetto di Emmebi Ristrutturazioni, Milano.`, immagine: p.copertina, briciola: p.nome,
      corpo: `<article><header class="testa"><h1>${E(p.nome)}</h1><p>${E(p.testo[0])}</p></header>
<div class="galleria">${p.foto.map(([n, a], k) => `<figure><button data-grande="img/${n}-${misure[n].l.at(-1)}.webp" aria-label="Ingrandisci la foto">${foto(n, a, '(max-width:760px) 100vw, 50vw', !k)}</button></figure>`).join('')}</div>
<p class="oltre"><a class="filo" href="progetti.html">Tutti i progetti</a><a class="filo" href="${pagProgetto(s)}">${E(s.nome)}</a></p></article>` }
  }),

  { file: 'competenze.html', voce: 'Competenze', titolo: 'Ristrutturazioni, bagni, finiture e pratiche a Milano | Emmebi', desc: 'Case complete, bagni e cucine, finiture di pregio, strutture e tetti, progetto e pratiche. Emmebi segue la tua ristrutturazione a Milano dall’inizio alla fine.', immagine: 'casa-larga',
    corpo: `<section class="testa"><h1>Competenze</h1><p>Tutta la casa, oppure solo la parte che ti serve.</p></section>
<div class="servizi">${servizi.map(c => `<section id="${c.id}"><span class="cornice">${foto(c.foto, c.alt, '(max-width:760px) 100vw, 50vw')}</span><div><h2>${E(c.nome)}</h2><p>${E(c.testo)}</p></div></section>`).join('')}</div>` },

  { file: 'team.html', voce: 'Team', titolo: `Il team: ristrutturazioni a Milano dal ${A.dal} | Emmebi`, desc: `Emmebi Ristrutturazioni, a Milano dal ${A.dal}: artigiani di fiducia, un solo referente e un preventivo chiaro, dal progetto alla consegna.`, immagine: 'scala-marmo',
    corpo: `<section class="testa"><h1>Il team</h1><p>Dal ${A.dal} trasformiamo progetti complessi in case da vivere, insieme ad artigiani che ci affiancano da anni.</p></section>
${team.persone.length ? `<section class="blocco su"><div class="griglia">${team.persone.map(p => `<figure>${foto(p.foto, `${p.nome}, ${p.ruolo}`, '(max-width:760px) 100vw, 50vw')}<figcaption><b>${E(p.nome)}</b> ${E(p.ruolo)}</figcaption></figure>`).join('')}</div></section>` : ''}
<section class="manifesto"><svg class="disegna" viewBox="164 470 471 246" aria-hidden="true"><path pathLength="1" d="${MARCHIO}"/></svg><p>La nostra soddisfazione è l’emozione del cliente a lavori conclusi.</p></section>
<section class="tre">${motivi.map(([a, b]) => `<div><h2>${E(a)}</h2><p>${E(b)}</p></div>`).join('')}</section>` },

  { file: 'contatti.html', voce: 'Contatti', titolo: 'Preventivo e sopralluogo a Milano | Emmebi Ristrutturazioni', desc: `Chiedi un preventivo per la tua ristrutturazione. Ufficio in ${A.via} e showroom in via Morimondo 26, Milano. Telefono ${A.telefono}.`, immagine: 'casa-larga', moduloSu: true,
    corpo: `<section class="tre">${A.sedi.map(x => `<div><h2>${E(x.nome)}</h2><p>${E(x.via)}<br>${E(x.dove)}</p><p><a href="tel:${x.link}">${x.tel}</a></p></div>`).join('')}</section>
<section class="domande"><h2>Domande</h2>${domande.map(([a, b]) => `<details><summary>${E(a)}</summary><p>${E(b)}</p></details>`).join('')}</section>` }
]

const invito = p => p.sotto ? 'Vuoi una casa così?' : p.moduloSu ? 'Contatti' : 'Iniziamo'
const modulo = (h, p) => `<section class="preventivo" id="preventivo"><${h} id="invito">${invito(p)}</${h}><p>Lasciaci il tuo numero. Ti richiamiamo per un sopralluogo.</p>
<form id="modulo" data-email="${A.email}" data-invio="${E(A.invioModulo)}" novalidate>
<input type="hidden" name="Pagina" id="f-pagina" value="${E(p.briciola || p.voce || 'Inizio')}">
<label for="f-nome">Nome<input id="f-nome" name="Nome" autocomplete="name" required></label>
<label for="f-telefono">Telefono<input id="f-telefono" name="Telefono" type="tel" autocomplete="tel" required></label>
<label for="f-note">Com’è la casa? (facoltativo)<textarea id="f-note" name="Casa" rows="2"></textarea></label>
<button class="tasto">Chiedi un preventivo</button><p id="esito" role="status"></p></form>
<address><a href="tel:${A.telefonoLink}">${A.telefono}</a><a href="mailto:${A.email}">${A.email}</a></address></section>`

const voci = pagine.filter(p => p.voce).toSpliced(1, 0, { file: 'index.html#prima-e-dopo', voce: 'Prima e dopo' }), attuale = (p, v) => p.file === v.file || p.sotto === v.file ? ' aria-current="page"' : ''
const testata = p => `<header class="testata" id="testata"><button class="apri" id="apri" aria-haspopup="dialog"><i></i>Menu</button><nav class="voci" aria-label="Principale">${voci.map(v => `<a href="${v.file}"${attuale(p, v)}>${v.voce}</a>`).join('')}</nav>
<a class="marchio" href="index.html" aria-label="Emmebi Ristrutturazioni, pagina iniziale"><img src="img/logo.svg" width="1037" height="238" alt=""></a>
<div class="azioni"><a class="filo" href="#preventivo">Preventivo</a></div></header>
<dialog class="menu" id="menu" aria-label="Menu">
<div class="capo"><button id="chiudi"><i></i>Chiudi</button><a class="marchio" href="index.html" aria-label="Pagina iniziale"><img src="img/logo.svg" width="1037" height="238" alt=""></a></div>
<nav>${[{ file: 'index.html', voce: 'Inizio' }, ...voci].map((v, i) => `<a href="${v.file}"${attuale(p, v)} style="--i:${i}"><i></i><span>${v.voce}</span></a>`).join('')}</nav>
<div class="coda"><a class="tasto" href="#preventivo">Chiedi un preventivo</a></div></dialog>`
const piede = `<footer><img src="img/logo.svg" width="1037" height="238" alt="Emmebi Ristrutturazioni" loading="lazy"><p>${[`${A.via}, ${A.cap} ${A.citta}`, A.partitaIva && 'P. IVA ' + A.partitaIva].filter(Boolean).join('<br>')}</p></footer>`

const url = f => A.dominio + '/' + (f === 'index.html' ? '' : f)
const dati = p => {
  const g = [{ '@type': 'GeneralContractor', '@id': url('index.html') + '#azienda', name: A.nome, url: url('index.html'), telephone: A.telefonoLink, email: A.email, foundingDate: String(A.dal), image: `${A.dominio}/img/casa-larga.jpg`, logo: `${A.dominio}/img/logo.svg`, address: { '@type': 'PostalAddress', streetAddress: A.via, postalCode: A.cap, addressLocality: A.citta, addressRegion: 'MI', addressCountry: 'IT' }, areaServed: { '@type': 'City', name: 'Milano' }, location: A.sedi.map(x => ({ '@type': 'Place', name: x.nome, telephone: x.link, address: { '@type': 'PostalAddress', streetAddress: x.via, addressLocality: x.paese === 'AE' ? 'Dubai' : 'Milano', ...(x.paese === 'IT' ? { postalCode: x.dove.slice(0, 5) } : {}), addressCountry: x.paese } })), sameAs: [A.facebook], hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Competenze', itemListElement: servizi.map(c => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: c.nome, description: c.testo } })) } }]
  if (p.file !== 'index.html') g.push({ '@type': 'BreadcrumbList', itemListElement: [['Inizio', 'index.html'], ...(p.sotto ? [['Progetti', p.sotto], [p.briciola, p.file]] : [[p.voce, p.file]])].map(([name, f], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url(f) })) })
  if (p.file === 'contatti.html') g.push({ '@type': 'FAQPage', mainEntity: domande.map(([a, b]) => ({ '@type': 'Question', name: a, acceptedAnswer: { '@type': 'Answer', text: b } })) })
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': g }).replace(/</g, '\\u003c')
}
const contenuto = p => p.moduloSu ? modulo('h1', p) + p.corpo : p.corpo + modulo('h2', p)
const testa = p => `<meta charset="utf-8">
<title>${E(p.titolo)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${E(p.desc)}">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="img/icona.svg" type="image/svg+xml">
<link rel="preload" href="font/mona-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="stile.css">`
const html = p => `<!DOCTYPE html>
<html lang="it"><head>
${testa(p)}
<link rel="canonical" href="${url(p.file)}">
<meta property="og:type" content="website"><meta property="og:locale" content="it_IT"><meta property="og:site_name" content="${A.nome}">
<meta property="og:title" content="${E(p.titolo)}"><meta property="og:description" content="${E(p.desc)}"><meta property="og:url" content="${url(p.file)}"><meta property="og:image" content="${A.dominio}/img/${p.immagine}.jpg">
<script type="application/ld+json">${dati(p)}</script>
</head><body>
<a class="salta" href="#contenuto">Vai al contenuto</a>
${testata(p)}
<main id="contenuto">${contenuto(p)}</main>
${piede}
<script src="sito.js" defer></script>
</body></html>
`
const arg = process.argv.indexOf('--anteprima')
if (arg < 0) {
  const out = qui + 'sito/'
  for (const f of readdirSync(out)) if (f.endsWith('.html')) rmSync(out + f)
  for (const p of pagine) writeFileSync(out + p.file, html(p))
  for (const f of ['stile.css', 'sito.js']) copyFileSync(qui + 'sorgenti/' + f, out + f)
  writeFileSync(out + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pagine.map(p => `<url><loc>${url(p.file)}</loc></url>`).join('\n')}\n</urlset>\n`)
  writeFileSync(out + 'robots.txt', `User-agent: *\nAllow: /\nSitemap: ${A.dominio}/sitemap.xml\n`)
  for (const p of pagine) console.log(p.file, '| titolo', p.titolo.length, '| descrizione', p.desc.length)
} else {
  // un solo file: ogni pagina è una vista scelta con #nome
  const out = process.argv[arg + 1] + '/'; mkdirSync(out, { recursive: true })
  const vista = f => '#' + f.replace('.html', '').replace('index', 'inizio')
  const lega = s => s.replace(/href="([\w-]+\.html)(#[\w-]+)?"/g, (_, f, h) => `href="${h || vista(f)}"`)
  const [inizio] = pagine
  writeFileSync(out + 'index.html', `<!DOCTYPE html>
<html lang="it"><head>
${testa({ ...inizio, titolo: 'Emmebi Ristrutturazioni' }).replace('</title>', '</title>\n<meta name="claude:search" content="Anteprima del sito di Emmebi Ristrutturazioni, impresa di ristrutturazioni chiavi in mano a Milano. Si vedono i progetti, i servizi e il percorso dall’inizio alla fine, e si chiede un preventivo. Grafica bianca e nera con foto grandi.">')}
</head><body>
${lega(testata(inizio))}
<main id="contenuto">${pagine.map(p => `<div data-vista="${vista(p.file).slice(1)}" data-invito="${invito(p)}" data-pagina="${E(p.briciola || p.voce || 'Inizio')}" data-voce="${vista(p.sotto || p.file).slice(1)}"${p === inizio ? '' : ' hidden'}>${lega(p.corpo)}</div>`).join('\n')}
${modulo('h2', inizio)}</main>
${lega(piede)}
<script>{
const viste = [...document.querySelectorAll('[data-vista]')]
const cambia = () => {
  const h = location.hash.slice(1) || 'inizio'; if (h === 'preventivo') return
  const el = document.getElementById(h), v = viste.find(x => x.dataset.vista === h) || el?.closest('[data-vista]'); if (!v) return
  viste.forEach(x => x.hidden = x !== v)
  document.querySelectorAll('.voci a,.menu nav a').forEach(a => a.getAttribute('href') === '#' + v.dataset.voce ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))
  document.getElementById('invito').textContent = v.dataset.invito; document.getElementById('f-pagina').value = v.dataset.pagina
  const main = document.getElementById('contenuto'), m = document.getElementById('preventivo'); v.dataset.vista === 'contatti' ? main.prepend(m) : main.append(m)
  el && !el.dataset.vista ? el.scrollIntoView() : scrollTo({ top: 0, behavior: 'instant' })
}
const vai = () => {
  const h = location.hash.slice(1), qui = viste.find(x => !x.hidden), el = document.getElementById(h)
  document.startViewTransition && h !== 'preventivo' && !qui.contains(el) && !matchMedia('(prefers-reduced-motion:reduce)').matches ? document.startViewTransition(cambia) : cambia()
}
addEventListener('hashchange', vai); cambia()
}</script>
<script src="sito.js"></script>
</body></html>
`)
  for (const f of ['stile.css', 'sito.js']) copyFileSync(qui + 'sorgenti/' + f, out + f)
  for (const d of ['img', 'font']) cpSync(qui + 'sito/' + d, out + d, { recursive: true })
}
