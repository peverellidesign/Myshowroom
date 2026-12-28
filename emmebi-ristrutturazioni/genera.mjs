// Genera le pagine del sito: node genera.mjs   (il risultato è nella cartella sito/)
// node genera.mjs --anteprima CARTELLA crea invece una versione in un solo file, per farla vedere.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, cpSync, readdirSync, rmSync } from 'node:fs'
import { azienda as A, progetti as tuttiProgetti, altriCantieri, frase as azienda_frase, primaDopo as confronti, inVetrina, cantieri, motivi, competenze, passi, team, domande } from './sorgenti/contenuti.mjs'
const progetti = tuttiProgetti.filter(p => !p.nascosto), primaDopo = confronti.filter(c => !c.nascosto)
const qui = new URL('.', import.meta.url).pathname, misure = JSON.parse(readFileSync(qui + 'sorgenti/foto.json'))
const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const MARCHIO = 'M168 712 376.1 502.1A96 96 0 0 1 540 565A95.5 95.5 0 0 1 615 712H525L555.2 681.2A30 30 0 0 0 512.8 638.8L440 712H347L465.2 591.2A30 30 0 0 0 422.8 548.8L262 712Z'

// posizione dei segnapasso nella foto della scala (x, y, raggio in %), dal basso verso l'alto
const LUCI = [[76, 71.5, 40], [68.6, 55.5, 27], [64.4, 46.8, 20], [62, 41.2, 15]]

const foto = (n, alt, sizes, subito) => {
  const m = misure[n]; if (!m) throw Error('Foto mancante: ' + n)
  return `<img src="img/${n}-${m.l[Math.min(1, m.l.length - 1)]}.webp" srcset="${m.l.map(l => `img/${n}-${l}.webp ${l}w`).join(', ')}" sizes="${sizes}" width="${m.w}" height="${m.h}" alt="${E(alt)}" ${subito ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`
}
const pagProgetto = p => `progetto-${p.id}.html`
const altCopertina = p => p.foto.find(f => f[0] === p.copertina)?.[1] || p.nome
const tel = (c = '') => `<a class="${c}" href="tel:${A.telefonoLink}">${A.telefono}</a>`

const scheda = p => `<a class="progetto" href="${pagProgetto(p)}">${foto(p.copertina, altCopertina(p), '(max-width:760px) 100vw, 45vw')}<h3>${E(p.nome)}</h3><p>${E(p.breve)}</p></a>`
const mezzo = (c, k, chiaro) => `<article class="casa${chiaro ? ' chiaro' : ''}" style="--c:${c['colore' + k]}">${foto(c[k.toLowerCase()], c['alt' + k], '(max-width:860px) 100vw, 56vw')}<div><h3>${E(c.parole[k === 'Dopo' ? 1 : 0])}</h3><p><b>${E(c.nome)}</b> ${E(c['testo' + k])}</p></div></article>`
const confronto = c => c.stessoPunto ? `<div class="vetrina fermo"><div class="palco">${mezzo(c, 'Prima')}${mezzo(c, 'Dopo', true)}</div></div>`
  : `<div class="cambio"><div class="confronto">${foto(c.dopo, c.altDopo, '(max-width:860px) 200vw, 100vw')}<b>${E(c.parole[1])}</b><div class="prima">${foto(c.prima, c.altPrima, '(max-width:860px) 200vw, 100vw')}<b>${E(c.parole[0])}</b></div><i></i></div></div>`
const valori = v => v.map(([a, b]) => `<div><h3>${E(a)}</h3><p>${E(b)}</p></div>`).join('')
const briciole = (...v) => `<nav class="briciole" aria-label="Percorso">${v.map(([n, h]) => h ? `<a href="${h}">${E(n)}</a>` : `<span aria-current="page">${E(n)}</span>`).join('')}</nav>`

const pagine = [
  { file: 'index.html', titolo: 'Ristrutturazioni chiavi in mano a Milano | Emmebi', desc: `Emmebi ristruttura case di pregio chiavi in mano a Milano dal ${A.dal}: progetto, pratiche, cantiere e finiture con un solo referente. Chiedi un preventivo.`, immagine: 'scala-marmo', scuro: true,
    corpo: `
<section class="eroe"><div class="scala"><img src="img/scala-marmo-1200.webp" width="1200" height="1600" alt="Scala in marmo scuro con luci segnapasso, realizzata da Emmebi" fetchpriority="high"><i class="giorno"></i>${LUCI.map(([x, y, r], i) => `<i class="luce" style="--x:${x}%;--y:${y}%;--r:${r}%;--i:${i}"></i>`).join('')}<i class="torcia"></i></div>
  <div class="detta"><h1>La tua casa, chiavi&nbsp;in&nbsp;mano.</h1><p class="sotto">Ristrutturazioni di pregio a Milano dal ${A.dal}. Un solo team, dal sopralluogo alla consegna.</p><p class="azione"><a class="tasto" href="#preventivo">Chiedi un preventivo</a><a class="filo" href="progetti.html">Guarda i progetti</a></p></div></section>
<section class="dice"><p>${E(azienda_frase)}</p></section>
<section class="vetrina" aria-label="Progetti"><div class="palco">${inVetrina.map(id => progetti.find(p => p.id === id)).map(p => `<article class="casa${p.chiaro ? ' chiaro' : ''}" style="--c:${p.colore}">${foto(p.copertina, altCopertina(p), '(max-width:860px) 100vw, 56vw')}<div><h2>${E(p.nome)}</h2><p>${E(p.breve)}</p><a class="filo" href="${pagProgetto(p)}">Entra nella casa</a></div></article>`).join('')}</div></section>
<section class="fascia altri"><a class="filo" href="progetti.html">Vedi tutti i progetti</a></section>
<section class="fascia percorso"><header><h2>Dal sopralluogo alle chiavi.</h2><p class="frecce"><button data-verso="-1" aria-label="Passo precedente"></button><button data-verso="1" aria-label="Passo successivo"></button></p></header>
<ol class="passi" tabindex="0" aria-label="Le fasi di un progetto chiavi in mano">${passi.map(([a, b, n, alt]) => `<li><h3>${E(a)}</h3><p>${E(b)}</p>${foto(n, alt, '(max-width:760px) 80vw, 380px')}</li>`).join('')}</ol></section>
<section class="fascia"><h2>Tu scegli la casa.<br>Al resto pensiamo noi.</h2><div class="mosaico">
<article class="largo conf">${foto('villa-lucernario', 'Lucernario ovale incorniciato dagli stucchi', '(max-width:860px) 100vw, 66vw')}<div><h3>Un solo referente.</h3><p>Artigiani, fornitori e calendario li coordiniamo noi. Tu fai una telefonata sola.</p></div></article>
<article class="voce"><h3>Un preventivo che si legge.</h3><p>Diviso voce per voce. Se qualcosa cambia, lo decidi prima tu.</p><ul aria-hidden="true">${['Demolizioni', 'Impianti', 'Pavimenti', 'Rivestimenti', 'Finiture'].map(x => `<li>${x}</li>`).join('')}</ul></article>
<article class="voce"><h3>Niente burocrazia.</h3><p>Pratiche catastali, conformità, certificazioni e detrazioni: le seguiamo al posto tuo.</p><a class="filo" href="competenze.html#pratiche-e-detrazioni">Come funziona</a></article>
<article class="largo conf">${foto('pietra-parete', 'Parete in pietra a spacco con luce radente', '(max-width:860px) 100vw, 66vw')}<div><h3>Materiali veri, posati bene.</h3><p>Pietra, marmo, legno, stucco. Controlliamo ogni lavorazione prima di passare alla successiva.</p></div></article></div>
<p class="oltre"><a class="filo" href="competenze.html">Tutte le competenze</a></p></section>
${primaDopo.length ? `<section class="pd" id="prima-e-dopo"><header><h2>Prima e dopo.</h2><p>Stessa stanza, stesso punto di vista.</p></header>${primaDopo.filter(c => !c.soloProgetto).map(confronto).join('')}</section>` : ''}` },

  { file: 'progetti.html', voce: 'Progetti', titolo: 'Progetti di ristrutturazione a Milano e non solo | Emmebi', desc: 'Le case ristrutturate da Emmebi: appartamenti d’epoca, boiserie, scale in marmo, bagni in piastrelle decorate. A Milano e non solo.', immagine: 'pietra-soggiorno',
    corpo: `
<section class="testa"><h1>I nostri progetti</h1><p>Case ristrutturate da noi, stanza per stanza. Pareti, pavimenti, luce: quello che resta quando i mobili cambiano.</p></section>
<section class="fascia stretta"><div class="griglia tre">${progetti.map(scheda).join('')}</div></section>
<section class="fascia"><h2>Altri cantieri</h2><ul class="luoghi">${altriCantieri.map(c => `<li>${E(c)}</li>`).join('')}</ul></section>
<section class="fascia"><h2>Dentro il cantiere</h2><div class="griglia tre">${cantieri.map(([n, a]) => `<figure class="progetto">${foto(n, a, '(max-width:760px) 100vw, 30vw')}<figcaption>${E(a)}</figcaption></figure>`).join('')}</div></section>` },

  ...progetti.map((p, i) => {
    const s = progetti[(i + 1) % progetti.length], prima = p.foto[0], cd = primaDopo.find(c => c.progetto === p.id)
    return { file: pagProgetto(p), sotto: 'progetti.html', titolo: `${p.titolo} | Emmebi`, desc: `${p.breve} Un progetto di Emmebi Ristrutturazioni, Milano.`, immagine: p.copertina, briciola: p.nome,
      corpo: `
<article><header class="testa">${briciole(['Progetti', 'progetti.html'], [p.nome])}<h1>${E(p.nome)}</h1><p>${E(p.tipo)}</p></header>
<div class="scena${p.chiaro ? ' chiaro' : ''}" style="--c:${p.colore}">
  <figure class="grande">${foto(prima[0], prima[1], '(max-width:860px) 100vw, 60vw', true)}</figure>
  <div class="detto">${p.testo.map(t => `<p>${E(t)}</p>`).join('')}<dl>${p.scheda.map(([a, b]) => `<div><dt>${E(a)}</dt><dd>${E(b)}</dd></div>`).join('')}</dl></div>
</div>
${cd ? `<div class="pd dentro">${confronto(cd)}</div>` : ''}
<div class="fascia"><div class="galleria n${p.foto.length - 1}">${p.foto.slice(1).map(([n, a]) => `<figure><button data-grande="img/${n}-${misure[n].l.at(-1)}.webp" aria-label="Ingrandisci la foto">${foto(n, a, '(max-width:760px) 100vw, 45vw')}</button><figcaption>${E(a)}</figcaption></figure>`).join('')}</div>
<p class="oltre"><a class="filo" href="${pagProgetto(s)}">Prossimo progetto: ${E(s.nome)}</a></p></div></article>` }
  }),

  { file: 'competenze.html', voce: 'Competenze', titolo: 'Ristrutturazioni, finiture, bagni e pratiche a Milano | Emmebi', desc: 'Ristrutturazioni chiavi in mano, boiserie, stucchi, parquet, marmi, bagni e cucine, progettazione d’interni, pratiche catastali e detrazioni. A Milano.', immagine: 'scala-salone',
    corpo: `
<section class="testa"><h1>Le nostre competenze</h1><p>Tutto quello che serve per consegnarti la casa finita. Oppure solo la parte che ti serve.</p></section>
<div class="competenze">${competenze.map(c => `<section id="${c.id}"><h2>${E(c.nome)}</h2><div><p class="breve">${E(c.breve)}</p><p>${E(c.testo)}</p>${c.progetto ? `<p><a class="filo" href="${pagProgetto(progetti.find(p => p.id === c.progetto))}">Vedi ${E(progetti.find(p => p.id === c.progetto).nome)}</a></p>` : ''}</div><div><ul>${c.cose.map(x => `<li>${E(x)}</li>`).join('')}</ul><a class="filo" href="#preventivo" data-lavoro="${E(c.lavoro)}">Chiedi un preventivo</a></div></section>`).join('')}</div>` },

  { file: 'team.html', voce: 'Team', titolo: `Il team: artigiani e ristrutturazioni dal ${A.dal} | Emmebi`, desc: `Chi c’è dietro Emmebi Ristrutturazioni: dal ${A.dal} a Milano, con artigiani di fiducia e un’attenzione costante ai dettagli, dal progetto alla consegna.`, immagine: 'scala-marmo',
    corpo: `
<section class="testa"><h1>Il team</h1><p>Dal ${A.dal} trasformiamo progetti complessi in case da vivere, insieme ad artigiani che ci affiancano da anni. Siamo a Milano, con un ufficio anche a Dubai.</p></section>
${team.persone.length ? `<section class="fascia stretta"><div class="persone">${team.persone.map(p => `<figure>${foto(p.foto, `${p.nome}, ${p.ruolo}`, '(max-width:760px) 100vw, 45vw')}<figcaption><b>${E(p.nome)}</b>${E(p.ruolo)}</figcaption></figure>`).join('')}</div></section>` : ''}
<section class="manifesto"><svg class="disegna" viewBox="164 470 471 246" aria-hidden="true"><path pathLength="1" d="${MARCHIO}"/></svg><p>La nostra soddisfazione è l’emozione del cliente a lavori conclusi.</p></section>
<section class="fascia"><h2>Il nostro modo di lavorare</h2><div class="valori">${valori(motivi)}</div></section>` },

  { file: 'contatti.html', voce: 'Contatti', titolo: 'Preventivo e sopralluogo a Milano | Emmebi Ristrutturazioni', desc: `Chiedi un preventivo per la tua ristrutturazione. Ufficio in ${A.via} e showroom in via Morimondo 26, Milano. Telefono ${A.telefono}.`, immagine: 'pietra-soggiorno', moduloSu: true,
    corpo: `
<section class="fascia"><h2>Dove trovarci</h2><div class="valori">${A.sedi.map(x => `<div><h3>${E(x.nome)}</h3><p>${x.societa ? E(x.societa) + '<br>' : ''}${E(x.via)}<br>${E(x.dove)}</p><p><a href="tel:${x.link}">${x.tel}</a></p><p><a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(x.via.split(', ufficio')[0] + ', ' + x.dove)}" target="_blank" rel="noopener">Apri la mappa</a></p></div>`).join('')}</div></section>
<section class="fascia domande"><h2>Domande frequenti</h2><div>${domande.map(([a, b]) => `<details><summary>${E(a)}</summary><p>${E(b)}</p></details>`).join('')}</div></section>` }
]

const invito = p => p.sotto ? 'Vuoi una casa così?' : p.moduloSu ? 'Chiedi un preventivo' : p.file === 'competenze.html' ? 'Da dove partiamo?' : 'Parliamo della tua casa'
const modulo = (h, p) => `<section class="preventivo" id="preventivo"><div><${h} id="invito">${invito(p)}</${h}><p>Raccontaci cosa hai in mente. Ti richiamiamo noi, fissiamo un sopralluogo e prepariamo un preventivo diviso voce per voce.</p>
<address>${tel()}<a href="mailto:${A.email}">${A.email}</a><span>${A.via}, ${A.cap} ${A.citta}</span></address></div>
<form id="modulo" data-email="${A.email}" data-invio="${E(A.invioModulo)}" novalidate>
<input type="hidden" name="Pagina" id="f-pagina" value="${E(p.briciola || p.voce || 'Inizio')}">
<label for="f-nome">Nome<input id="f-nome" name="Nome" autocomplete="name" required></label>
<label for="f-telefono">Telefono<input id="f-telefono" name="Telefono" type="tel" autocomplete="tel" required></label>
<fieldset class="tutto"><legend>Cosa ti serve?</legend>${['Chiavi in mano', 'Bagno o cucina', 'Finiture', 'Pratiche o consulenza'].map((o, i) => `<label class="scelta" for="f-lavoro-${i}"><input type="radio" id="f-lavoro-${i}" name="Lavoro" value="${o}"${i ? '' : ' checked'}><span>${o}</span></label>`).join('')}</fieldset>
<label for="f-zona" class="tutto">Dove si trova la casa, e quanto è grande?<input id="f-zona" name="Casa"></label>
<label for="f-note" class="tutto">Vuoi aggiungere qualcosa? (facoltativo)<textarea id="f-note" name="Note" rows="2"></textarea></label>
<button class="tasto">Chiedi un preventivo</button><p id="esito" role="status"></p>
<p class="nota tutto">Usiamo i tuoi dati solo per risponderti.</p></form></section>`

const voci = pagine.filter(p => p.voce).toSpliced(1, 0, ...(primaDopo.length ? [{ file: 'index.html#prima-e-dopo', voce: 'Prima e dopo' }] : [])), attuale = (p, v) => p.file === v.file || p.sotto === v.file ? ' aria-current="page"' : ''
const testata = p => `<header class="testata" id="testata"><button class="apri" id="apri" aria-haspopup="dialog"><i></i>Menu</button><nav class="voci" aria-label="Principale">${voci.map(v => `<a href="${v.file}"${attuale(p, v)}>${v.voce}</a>`).join('')}</nav>
<a class="marchio" href="index.html" aria-label="Emmebi Ristrutturazioni, pagina iniziale"><img src="img/logo.svg" width="1037" height="238" alt=""></a>
<div class="azioni"><a class="filo" href="#preventivo">Preventivo</a></div></header>
<dialog class="menu" id="menu" aria-label="Menu">
<div class="capo"><button id="chiudi"><i></i>Chiudi</button><a class="marchio" href="index.html" aria-label="Pagina iniziale"><img src="img/logo.svg" width="1037" height="238" alt=""></a></div>
<nav>${[{ file: 'index.html', voce: 'Inizio' }, ...voci].map((v, i) => `<a href="${v.file}"${attuale(p, v)} style="--i:${i}"><span>${v.voce}</span></a>`).join('')}</nav>
<div class="coda"><a class="tasto" href="#preventivo">Chiedi un preventivo</a></div></dialog>`
const colonna = (t, v) => `<div><h2>${t}</h2><ul>${v.map(([n, h]) => `<li><a href="${h}">${E(n)}</a></li>`).join('')}</ul></div>`
const piede = `<footer><nav aria-label="Piè di pagina">${colonna('Progetti', progetti.map(p => [p.nome, pagProgetto(p)]))}${colonna('Competenze', competenze.map(c => [c.nome, 'competenze.html#' + c.id]))}${colonna('Emmebi', [...voci.filter(v => !['Progetti', 'Competenze'].includes(v.voce)).map(v => [v.voce, v.file]), ['Facebook', A.facebook]])}</nav>
<div class="fondo"><img src="img/logo.svg" width="1037" height="238" alt="Emmebi Ristrutturazioni" loading="lazy"><p>${[`${A.via}, ${A.cap} ${A.citta}`, A.partitaIva && 'P. IVA ' + A.partitaIva].filter(Boolean).join('<br>')}</p></div></footer>`

const url = f => A.dominio + '/' + (f === 'index.html' ? '' : f)
const dati = p => {
  const g = [{ '@type': 'GeneralContractor', '@id': url('index.html') + '#azienda', name: A.nome, url: url('index.html'), telephone: A.telefonoLink, email: A.email, foundingDate: String(A.dal), image: `${A.dominio}/img/pietra-soggiorno.jpg`, logo: `${A.dominio}/img/logo.svg`, address: { '@type': 'PostalAddress', streetAddress: A.via, postalCode: A.cap, addressLocality: A.citta, addressRegion: 'MI', addressCountry: 'IT' }, areaServed: { '@type': 'City', name: 'Milano' }, location: A.sedi.map(x => ({ '@type': 'Place', name: x.nome, telephone: x.link, address: { '@type': 'PostalAddress', streetAddress: x.via, addressLocality: x.paese === 'AE' ? 'Dubai' : 'Milano', ...(x.paese === 'IT' ? { postalCode: x.dove.slice(0, 5) } : {}), addressCountry: x.paese } })), sameAs: [A.facebook], hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Competenze', itemListElement: competenze.map(c => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: c.nome, description: c.testo } })) } }]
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
</head><body class="${p.scuro ? 'su-foto' : ''}">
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
${testa({ ...inizio, titolo: 'Emmebi Ristrutturazioni' }).replace('</title>', '</title>\n<meta name="claude:search" content="Anteprima del sito di Emmebi Ristrutturazioni, impresa di ristrutturazioni chiavi in mano a Milano. Si sfogliano progetti con foto e prima e dopo, competenze, team e contatti, e si chiede un preventivo. Grafica bianca e nera con foto grandi.">')}
</head><body class="su-foto">
${lega(testata(inizio))}
<main id="contenuto">${pagine.map(p => `<div data-vista="${vista(p.file).slice(1)}" data-invito="${invito(p)}" data-pagina="${E(p.briciola || p.voce || 'Inizio')}" data-voce="${vista(p.sotto || p.file).slice(1)}"${p === inizio ? '' : ' hidden'}>${lega(p.corpo)}</div>`).join('\n')}
${modulo('h2', inizio)}</main>
${lega(piede)}
<script>{
const viste = [...document.querySelectorAll('[data-vista]')]
const cambia = () => {
  const h = location.hash.slice(1) || 'inizio'; if (h === 'preventivo') return
  const el = document.getElementById(h), v = viste.find(x => x.dataset.vista === h) || el?.closest('[data-vista]'); if (!v) return
  viste.forEach(x => x.hidden = x !== v); document.body.classList.toggle('su-foto', v === viste[0])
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
