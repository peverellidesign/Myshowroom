// Genera le pagine del sito: node genera.mjs   (il risultato è nella cartella sito/)
// node genera.mjs --anteprima CARTELLA crea invece una versione in un solo file, per farla vedere.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, cpSync, readdirSync, rmSync } from 'node:fs'
import { azienda as A, apertura, progetti as tuttiProgetti, frase, parti, squadre, casoStudio, percorso, numeri, dalCantiere, partner, scene, showroom, primaDopo as confronti, servizi, motivi, team, domande } from './sorgenti/contenuti.mjs'
import { news } from './sorgenti/news.mjs'
import { costi, promesse } from './sorgenti/costi.mjs'
import { stanze } from './sorgenti/stanza.mjs'
import { ambienti } from './sorgenti/ambienti.mjs'
import { mappa } from './sorgenti/mappa.mjs'
import { grafici } from './sorgenti/numeri.mjs'
import { LINGUE, dizionari, TESTI_JS, traduci } from './sorgenti/lingue.mjs'
const progetti = tuttiProgetti.filter(p => !p.nascosto), primaDopo = confronti.filter(c => !c.nascosto)
const qui = new URL('.', import.meta.url).pathname, misure = JSON.parse(readFileSync(qui + 'sorgenti/foto.json'))
const E = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const MARCHIO = 'M168 712 376.1 502.1A96 96 0 0 1 540 565A95.5 95.5 0 0 1 615 712H525L555.2 681.2A30 30 0 0 0 512.8 638.8L440 712H347L465.2 591.2A30 30 0 0 0 422.8 548.8L262 712Z'

const foto = (n, alt, sizes, subito) => {
  const m = misure[n]; if (!m) throw Error('Foto mancante: ' + n)
  return `<img src="img/${n}-${m.l.find(l => l >= 640) || m.l.at(-1)}.webp" srcset="${m.l.map(l => `img/${n}-${l}.webp ${l}w`).join(', ')}" sizes="${sizes}" width="${m.w}" height="${m.h}" alt="${E(alt)}" ${subito ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`
}
const sede = x => `<p>${x.societa ? E(x.societa) + '<br>' : ''}${E(x.via)}<br>${E(x.dove)}</p><p><a href="tel:${x.link}">${x.tel}</a></p>`
const pagProgetto = p => `progetto-${p.id}.html`
const altCopertina = p => p.foto.find(f => f[0] === p.copertina)?.[1] || p.nome
const paginaScheda = p => `<a href="${pagProgetto(p)}"><span class="cornice">${foto(p.copertina, altCopertina(p), '(max-width:760px) 100vw, 60vw')}</span><h3>${E(p.nome)}</h3><p>${E(p.tipo)}</p></a>`
const galleria = (f, dopo) => `<div class="galleria">${f.map(([n, a], k) => `<figure><button data-grande="img/${n}-${misure[n].l.at(-1)}.webp" aria-label="Ingrandisci la foto">${foto(n, a, '(max-width:760px) 100vw, 50vw', !k && !dopo)}</button></figure>`).join('')}</div>`
// cornici vuote, una stanza in prospettiva: spariscono appena ci sono le foto
const attesa = `<div class="galleria attesa">${[[1600, 900], [900, 900], [900, 900]].map(([w, h]) => { const x = w * .3, y = h * .3; return `<figure><svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="M0 0L${x} ${y}M${w} 0L${w - x} ${y}M0 ${h}L${x} ${h - y}M${w} ${h}L${w - x} ${h - y}M${x} ${y}H${w - x}V${h - y}H${x}Z"/></svg><figcaption>Foto in arrivo</figcaption></figure>` }).join('')}</div>`
const storie = `<section class="cantiere" id="dal-cantiere" aria-labelledby="titolo-cantiere"><div class="testo"><h2 id="titolo-cantiere">Dal cantiere</h2><p>${E(dalCantiere.testo)}</p>${dalCantiere.instagram ? `<a class="filo" href="${dalCantiere.instagram}" target="_blank" rel="noopener">Seguici su Instagram</a>` : ''}</div><div class="storie" data-fonte="/dal-cantiere/">${dalCantiere.riserva.map(([n, a], i) => `<figure data-posto="${i}">${foto(n, a, '(max-width:860px) 70vw, 360px')}<figcaption>${E(a)}</figcaption></figure>`).join('')}<div class="barre" aria-hidden="true"></div><button class="indietro" aria-label="Storia precedente"></button><button class="avanti" aria-label="Storia successiva"></button><button class="pausa"></button><button class="audio" hidden>Audio</button></div></section>`
const oggi = new Date().getFullYear()
const cifra = (q, piu, testo, g) => `<article>${g}<h3><span class="cifra"><span data-conta="${q}">${q}</span>${piu ? '+' : ''}</span> <span>${E(testo)}</span></h3></article>`
const inNumeri = `<section class="numeri" aria-labelledby="titolo-numeri"><h2 id="titolo-numeri">I nostri numeri</h2><div class="riquadri due">${cifra(numeri.progetti, true, 'progetti realizzati', grafici.case_(numeri.progetti))}${cifra(oggi - A.dal, false, 'anni di esperienza', grafici.metro(A.dal, oggi))}${cifra(numeri.nazioni, true, 'nazioni in cui abbiamo lavorato', grafici.porte(numeri.nazioni))}${cifra(numeri.continenti, false, 'continenti su 7', grafici.anello(numeri.continenti))}</div></section>`
const griglia = `<div class="griglia">${progetti.map(paginaScheda).join('')}</div>`
const mezzo = (c, k, scuro) => `<article class="scena mezza${scuro ? ' scura' : ''}">${foto(c[k.toLowerCase()], c['alt' + k], '(max-width:860px) 100vw, 60vw')}<div><h2>${k}</h2><p>${E(c['testo' + k])}</p>${c['nota' + k] || c.nota ? `<small>${E(c['nota' + k] || c.nota)}</small>` : ''}</div></article>`

// disegni dei riquadri "Cosa facciamo"
// due tracciati: a 45 gradi sugli schermi larghi, più ripido su quelli stretti
const LINEE = [['larga', 1], ['stretta', .52]].map(([nome, k]) => `<svg class="traccia ${nome}" viewBox="60 0 88 220" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">${squadre.map((_, i) => { const y = 22 + i * 44, d = Math.abs(y - 110), v = `M-300 ${y}H${104 - d * k}L104 110`; return `<g data-linea="${i}"><path pathLength="1" d="${v}"/><path class="corre" pathLength="1" d="${v}H148"/></g>` }).join('')}<path class="forte" pathLength="1" d="M104 110H148"/><path class="nodo" d="M72 84H134V136H72Z"/><g transform="translate(103 110) scale(.125) translate(-391.500 -591)"><path class="segno" d="${MARCHIO}"/></g></svg>`).join('')
const caso = progetti.find(p => p.id === casoStudio)

// news: solo in italiano, perché rispondono a ricerche fatte in Italia
const pagNews = n => `news-${n.id}.html`
const giorno = d => new Date(d + 'T12:00Z').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
const legami = s => E(s).replace(/\[([^\]]+)\]\(([\w-]+\.html(?:#[\w-]+)?)\)/g, (_, t, h) => {
  const f = h.split('#')[0]; if (f.startsWith('news-') ? !news.some(n => pagNews(n) === f) : f.startsWith('progetto-') && !progetti.some(p => pagProgetto(p) === f)) throw Error('Link rotto nelle news: ' + h)
  return `<a href="${h}">${t}</a>` })
const minuti = n => Math.max(2, Math.ceil(JSON.stringify([n.sintesi, n.corpo, n.faq]).split(/\s+/).length / 200))
const righeNews = l => `<div class="righe">${l.map(n => `<a href="${pagNews(n)}"><span class="cornice">${foto(n.foto, '', '(max-width:1000px) 176px, 32vw')}</span><div><small>${E(n.tema)}</small><h2>${E(n.titolo)}</h2></div></a>`).join('')}</div>`

const larga = d => { const m = misure[d.foto]; return m.w / m.h }
const lastraFoto = (d, i) => `<figure class="quadro${i ? '' : ' accesa'}" style="--r:${larga(d).toFixed(4)};--fx:${d.fuoco[0]};--fy:${d.fuoco[1]};--ax:${d.alto[0]};--ay:${d.alto[1]};--z:${d.zoom || 1}"${i ? ' hidden' : ''}><div>${d.video ? `<video src="${d.video}" poster="img/${d.foto}.jpg" muted playsinline preload="none"${apertura.length > 1 ? '' : ' loop'} aria-label="${E(d.alt)}"></video>` : foto(d.foto, d.alt, `(max-aspect-ratio:1/1) ${Math.round(larga(d) * 52 * (d.zoom || 1))}vh,max(100vw,${Math.round(larga(d) * 88)}vh)`, !i)}${(d.luci || []).length && !d.video ? `<i class="buio"></i>${d.luci.map(([x, y, r], k) => `<i class="luce" style="--x:${x}%;--y:${y}%;--g:${r}%;--i:${k}"></i>`).join('')}<i class="caldo" style="--x:${d.caldo[0]}%;--y:${d.caldo[1]}%;--g:${d.caldo[2]}%"></i>` : ''}</div></figure>`
const spazio = `<section class="apertura" id="apertura" aria-roledescription="carousel" aria-label="Le nostre case">${apertura.map(lastraFoto).join('')}<div class="scritta"><h1>Ristrutturiamo case e appartamenti</h1><p>A Milano, dal ${A.dal}.</p>${apertura.length > 1 ? `<div class="passi">${apertura.map((_, i) => `<button data-quadro="${i}" aria-label="${i + 1} / ${apertura.length}" aria-pressed="${!i}"><i></i></button>`).join('')}<button class="pausa" aria-label="Ferma le immagini" aria-pressed="false"></button></div>` : ''}</div></section>`

// ambiente da toccare: disegno, frase che cambia, tasti. Ogni copia ha il suo id
const tastiScena = (k, parte) => `<div class="tasti" role="group" aria-label="Scegli una scena">${scene[k].map(([n, t], i) => `<button data-stato="${i}" data-testo="${E(t)}" aria-pressed="${i === parte}">${E(n)}</button>`).join('')}</div>`
const fraseScena = (k, parte) => `<p class="frase-scena" role="status">${E(scene[k][parte][1])}</p>`
const disegno = (k, id) => ambienti[k](id, scene[k].map(x => E(x[0])))
const attr = (k, parte) => `data-fase="${k}" data-stato="${parte}" data-parte="${parte}"`
const versoPartner = x => x.sito ? `<a class="filo" href="${x.sito}" target="_blank" rel="noopener">${E(x.invito)}</a>` : ''
const carta = (k, id, parte, h, vai) => `<article class="fase" ${attr(k, parte)}><div class="testo"><h3>${E(h)}</h3>${fraseScena(k, parte)}</div>${disegno(k, id)}${tastiScena(k, parte)}${vai}</article>`
const grande = (k, id, parte, h, coda = '') => `<div class="riquadri"><article class="r-casa fase ampia" ${attr(k, parte)}><div class="testo">${h}${fraseScena(k, parte)}</div>${disegno(k, id)}<div class="sotto-scena">${tastiScena(k, parte)}${coda}</div></article></div>`

const pagine = [
  { file: 'index.html', titolo: 'Ristrutturazioni chiavi in mano a Milano | Emmebi', desc: `Emmebi ristruttura case di pregio a Milano dal ${A.dal}, dall’inizio alla fine: progetto, pratiche, cantiere e finiture. Un solo referente. Chiedi un preventivo.`, immagine: 'casa-larga',
    corpo: `
${spazio}
<section class="perche"><h2>Perché lo facciamo</h2><button class="porta" id="porta" aria-expanded="true" aria-label="Apri la porta"><canvas role="img" aria-label="Disegno: una stanza dopo l’altra, dal progetto al cantiere, fino al soggiorno finito"></canvas><i></i><i></i></button><p id="porta-testo" role="status">Per vederti aprire la porta.</p></section>
<section class="fare"><h2>Come lo facciamo</h2><div class="riquadri due">
<article class="r-uno"><div class="testo"><h3>Una persona sola</h3><p id="squadra-testo" role="status">Le squadre le coordiniamo noi. Tu parli sempre con lo stesso referente.</p></div><div class="squadre"><div role="group" aria-label="Scegli una squadra">${squadre.map(([n, t], i) => `<button data-squadra="${i}" data-testo="${E(t)} Li coordiniamo noi." aria-pressed="false">${E(n)}<i></i></button>`).join('')}</div>${LINEE}<button class="tu" data-squadra="tu" data-testo="Parli solo con noi. Alle squadre pensiamo noi." aria-pressed="false">Tu</button></div><p class="tocca" aria-hidden="true">Scegli una squadra</p></article>
<article class="r-costi" data-stato="0"><div class="testo"><h3 id="promessa-nome">${E(promesse[0][1])}</h3><p id="promessa-testo" role="status">${E(promesse[0][2])}</p></div>${costi}<div class="tasti" role="group" aria-label="Costi, tempi e promesse">${promesse.map(([k, n, t], i) => `<button data-promessa="${i}" data-nome="${E(n)}" data-testo="${E(t)}" aria-pressed="${!i}">${E(k)}</button>`).join('')}</div></article>
</div></section>
<section class="fare cosa"><h2>Che cosa facciamo</h2><p class="sotto">${E(frase)}</p><div class="riquadri">
<article class="r-casa"><div class="testo"><h3 id="parte-nome">${E(parti[0][1])}</h3><p id="parte-testo" role="status">${E(parti[0][2])}</p></div>${stanze.casa}<div class="tasti" role="group" aria-label="Scegli una parte della casa">${parti.map(([k, n, t], i) => `<button data-mostra="${k}" data-testo="${E(t)}" aria-pressed="${!i}">${E(n)}</button>`).join('')}</div></article>
</div></section>
<section class="percorso" aria-label="Le quattro fasi"><div class="riquadri due">${percorso.map(f => `<article class="fase" data-fase="${f.id}" data-stato="${f.parte}" data-parte="${f.parte}"><div class="testo"><h3>${E(f.nome)}</h3><p>${E(f.testo)}</p></div>${stanze[f.id]}<div class="tasti" role="group" aria-label="${E(f.nome)}">${f.tasti.map((t, k) => `<button data-stato="${k}" aria-pressed="${k === f.parte}">${E(t)}</button>`).join('')}</div><a class="filo" href="${f.vai[0]}">${E(f.vai[1])}</a></article>`).join('')}</div></section>
<section class="vetrina" aria-labelledby="titolo-showroom"><h2 id="titolo-showroom">Lo showroom</h2>${showroom.foto.length ? galleria(showroom.foto.slice(0, 3), true) : attesa}<div><p>${E(showroom.testo)}</p><a class="filo" href="showroom.html">Entra nello showroom</a></div></section>
<section class="insieme" aria-labelledby="titolo-partner"><h2 id="titolo-partner">I nostri partner</h2><div class="riquadri due">${carta('insieme', 'arredo-casa', 2, 'Peverelli Design', versoPartner(partner.peverelli))}${carta('agenzia', 'agenzia-casa', 0, 'Elle Emme Immobiliare', versoPartner(partner.immobiliare))}</div></section>
<section class="caso"><h2>Caso studio</h2><a href="${pagProgetto(caso)}"><span class="cornice">${foto('villa-lucernario', 'Lucernario ovale incorniciato dagli stucchi', '(max-width:860px) 100vw, 90vw')}</span></a><div><h3>${E(caso.nome)}</h3><p>${E(caso.breve)}</p><span><a class="filo" href="${pagProgetto(caso)}">Guarda il progetto</a><a class="filo" href="progetti.html">Tutti i progetti</a></span></div></section>
${storie}` },

  { file: 'progetti.html', voce: 'Progetti', titolo: 'Progetti di ristrutturazione a Milano e non solo | Emmebi', desc: 'Le case ristrutturate da Emmebi: interni d’epoca, scale in marmo, pareti in pietra, bagni in piastrelle decorate. A Milano e non solo.', immagine: 'casa-larga',
    corpo: `<section class="testa"><h1>Progetti</h1></section><section class="blocco su">${griglia}</section>
${primaDopo.filter(c => !c.soloProgetto).map(c => `<section class="coppia" id="prima-e-dopo" aria-label="Prima e dopo: ${E(c.nome)}">${mezzo(c, 'Prima')}${mezzo(c, 'Dopo', true)}</section>`).join('')}` },

  ...progetti.map((p, i) => {
    const s = progetti[(i + 1) % progetti.length]
    return { file: pagProgetto(p), sotto: 'progetti.html', titolo: `${p.titolo} | Emmebi`, desc: `${p.breve} Un progetto di Emmebi Ristrutturazioni, Milano.`, immagine: p.copertina, briciola: p.nome,
      corpo: `<article><header class="testa"><h1>${E(p.nome)}</h1><p>${E(p.testo[0])}</p></header>
${galleria(p.foto)}
<p class="oltre"><a class="filo" href="progetti.html">Tutti i progetti</a></p></article>
<section class="prossimo"><a href="${pagProgetto(s)}"><span class="cornice">${foto(s.copertina, altCopertina(s), '(max-width:760px) 100vw, 50vw')}</span><div><p>Il prossimo progetto</p><h2>${E(s.nome)}</h2><p>${E(s.tipo)}</p></div></a></section>` }
  }),

  { file: 'competenze.html', voce: 'Competenze', titolo: 'Ristrutturazioni, bagni, finiture e pratiche a Milano | Emmebi', desc: 'Case complete, bagni e cucine, finiture di pregio, strutture e tetti, progetto e pratiche. Emmebi segue la tua ristrutturazione a Milano dall’inizio alla fine.', immagine: 'casa-larga',
    corpo: `<section class="testa"><h1>Competenze</h1><p>Tutta la casa, oppure solo la parte che ti serve.</p></section>
${inNumeri}
<section class="stacco"><h2>Cosa possiamo fare per la tua casa</h2></section>
<div class="servizi">${servizi.map(c => `<section id="${c.id}"${c.scena ? ` class="fase" ${attr(c.scena, 0)}` : ''}>${c.scena ? disegno(c.scena, 'servizio-' + c.scena) : `<span class="cornice">${foto(c.foto, c.alt, '(max-width:760px) 100vw, 50vw')}</span>`}<div><h2>${E(c.nome)}</h2><p>${E(c.testo)}</p>${c.scena ? fraseScena(c.scena, 0) + tastiScena(c.scena, 0) : ''}${c.con ? versoPartner(partner[c.con]) : ''}${c.vai ? `<a class="filo" href="${c.vai[0]}">${E(c.vai[1])}</a>` : ''}</div></section>`).join('')}</div>` },

  { file: 'showroom.html', voce: 'Showroom', titolo: 'Showroom domotico a Milano, via Morimondo 26 | Emmebi', desc: 'Un appartamento tipo tutto domotizzato, da provare di persona: luci, tapparelle, sala cinema. Showroom Emmebi in via Morimondo 26, Milano. Prenota una visita.', immagine: 'apertura-colonna',
    invito: ['Vieni a provarlo', 'Lasciaci il tuo numero. Ti richiamiamo per fissare la visita.', 'Prenota una visita'],
    corpo: `<section class="testa"><h1>Showroom</h1><p>${E(showroom.testo)}</p></section>
${showroom.foto.length ? galleria(showroom.foto) : attesa}
<section class="ambiente">${grande('domotica', 'showroom', 0, '<h2>Tocca la casa</h2>')}</section>
<section class="tre">${showroom.prove.map(([a, b]) => `<div><h2>${E(a)}</h2><p>${E(b)}</p></div>`).join('')}</section>
<section class="luogo" aria-labelledby="luogo"><a class="pianta" href="${showroom.mappa}" target="_blank" rel="noopener" aria-label="Apri la mappa">${mappa()}</a><div><h2 id="luogo">Via Morimondo, 26</h2><p>20143 Milano, vicino al Naviglio Grande.</p><a class="filo" href="${showroom.mappa}" target="_blank" rel="noopener">Apri la mappa</a></div><small>Mappa: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></small></section>` },

  { file: 'team.html', voce: 'Team', titolo: `Il team: ristrutturazioni a Milano dal ${A.dal} | Emmebi`, desc: `Emmebi Ristrutturazioni, a Milano dal ${A.dal}: artigiani di fiducia, un solo referente e un preventivo chiaro, dal progetto alla consegna.`, immagine: 'scala-marmo',
    corpo: `<section class="testa"><h1>Il team</h1><p>Dal ${A.dal} trasformiamo progetti complessi in case da vivere, insieme ad artigiani che ci affiancano da anni.</p></section>
${team.persone.length ? `<section class="blocco su"><div class="griglia">${team.persone.map(p => `<figure>${foto(p.foto, `${p.nome}, ${p.ruolo}`, '(max-width:760px) 100vw, 50vw')}<figcaption><b>${E(p.nome)}</b> ${E(p.ruolo)}</figcaption></figure>`).join('')}</div></section>` : ''}
<section class="manifesto"><svg class="disegna" viewBox="164 470 471 246" aria-hidden="true"><path pathLength="1" d="${MARCHIO}"/></svg><p>La nostra soddisfazione è l’emozione del cliente a lavori conclusi.</p></section>
<section class="tre">${motivi.map(([a, b]) => `<div><h2>${E(a)}</h2><p>${E(b)}</p></div>`).join('')}</section>
<section class="ambiente" id="partner">${grande('insieme', 'arredo', 2, '<h2>Con Peverelli Design</h2>', `<p>${E(partner.peverelli.testo)}</p>${versoPartner(partner.peverelli)}`)}</section>
<section class="ambiente">${grande('agenzia', 'agenzia', 0, '<h2>Con Elle Emme Immobiliare</h2>', `<p>${E(partner.immobiliare.testo)}</p>${versoPartner(partner.immobiliare)}`)}</section>` },

  { file: 'news.html', voce: 'News', soloIt: true, titolo: 'News e guide sulla ristrutturazione a Milano | Emmebi', desc: 'Guide semplici per chi ristruttura casa a Milano: preventivo, pratiche, bonus, bagni, parquet, scale e case d’epoca. Scritte da Emmebi Ristrutturazioni.', immagine: news[0].foto,
    corpo: `<section class="testa"><h1>News</h1><p>Guide semplici per chi sta per ristrutturare casa.</p></section>
<section class="prossimo prima"><a href="${pagNews(news[0])}"><span class="cornice">${foto(news[0].foto, '', '(max-width:860px) 100vw, 55vw', true)}</span><div><p>${E(news[0].tema)}</p><h2>${E(news[0].titolo)}</h2><p>${E(news[0].sintesi)}</p></div></a></section>
<section class="altre" aria-label="Tutti gli articoli">${righeNews(news.slice(1))}</section>` },

  ...news.map((n, i) => {
    const stessi = news.filter(x => x !== n && x.tema === n.tema), altri = [...stessi, ...news.slice(i + 1), ...news.slice(0, i)].filter((x, k, a) => a.indexOf(x) === k).slice(0, 3)
    return { file: pagNews(n), sotto: 'news.html', soloIt: true, articolo: n, titolo: n.seo, desc: n.desc, immagine: n.foto, briciola: n.titolo, faq: n.faq,
      corpo: `<article class="articolo"><header class="testa"><p><a class="filo" href="news.html">News</a></p><h1>${E(n.titolo)}</h1><p><time datetime="${n.data}">${giorno(n.data)}</time>, ${minuti(n)} minuti di lettura</p></header>
<span class="cornice"${misure[n.foto].w < 640 ? ' style="max-width:560px"' : ''}>${foto(n.foto, n.alt, '(max-width:1000px) 100vw, 980px', true)}</span>
<div class="scritto"><p class="sintesi">${E(n.sintesi)}</p>
${n.corpo.map(([h, ...x]) => `<h2>${E(h)}</h2>${x.map(y => Array.isArray(y) ? `<ul>${y.map(z => `<li>${legami(z)}</li>`).join('')}</ul>` : `<p>${legami(y)}</p>`).join('')}`).join('\n')}
<h2>Domande frequenti</h2>${n.faq.map(([a, b]) => `<h3>${E(a)}</h3><p>${E(b)}</p>`).join('')}
${n.nota ? `<p class="nota">${E(n.nota)}</p>` : ''}<p><a class="filo" href="${n.servizio[0]}">Che cosa facciamo: ${E(n.servizio[1])}</a></p></div></article>
<section class="altre"><h2>Leggi anche</h2>${righeNews(altri).replace(/h2>/g, 'h3>')}</section>` }
  }),

  { file: 'contatti.html', voce: 'Contatti', faq: domande, titolo: 'Preventivo e sopralluogo a Milano | Emmebi Ristrutturazioni', desc: `Chiedi un preventivo per la tua ristrutturazione. Ufficio in ${A.via} e showroom in via Morimondo 26, Milano. Telefono ${A.telefono}.`, immagine: 'casa-larga', moduloSu: true,
    corpo: `<section class="tre">${A.sedi.map(x => `<div><h2>${E(x.nome)}</h2>${sede(x)}</div>`).join('')}</section>
<section class="domande"><h2>Domande</h2>${domande.map(([a, b]) => `<details><summary>${E(a)}</summary><p>${E(b)}</p></details>`).join('')}</section>` }
]

const invito = p => p.invito ? p.invito[0] : p.sotto && !p.articolo ? 'Vuoi una casa così?' : p.moduloSu ? 'Contatti' : 'Iniziamo'
const modulo = (h, p) => `<section class="preventivo" id="preventivo"><${h} id="invito">${invito(p)}</${h}><p>${E(p.invito?.[1] || 'Lasciaci il tuo numero. Ti richiamiamo per un sopralluogo.')}</p>
<form id="modulo" data-email="${A.email}" data-invio="${E(A.invioModulo)}" novalidate>
<input type="hidden" name="Pagina" id="f-pagina" value="${E(p.briciola || p.voce || 'Inizio')}">
<label for="f-nome">Nome<input id="f-nome" name="Nome" autocomplete="name" required></label>
<label for="f-telefono">Telefono<input id="f-telefono" name="Telefono" type="tel" autocomplete="tel" required></label>
<label for="f-note">Com’è la casa? (facoltativo)<textarea id="f-note" name="Casa" rows="2"></textarea></label>
<button class="tasto">${E(p.invito?.[2] || 'Chiedi un preventivo')}</button><p id="esito" role="status"></p></form>
<address><a href="tel:${A.telefonoLink}">${A.telefono}</a><a href="mailto:${A.email}">${A.email}</a></address></section>`

const voci = pagine.filter(p => p.voce).toSpliced(1, 0, { file: 'progetti.html#prima-e-dopo', voce: 'Prima e dopo' }), attuale = (p, v) => p.file === v.file || p.sotto === v.file ? ' aria-current="page"' : ''
const vociPer = l => voci.filter(v => l === 'it' || !v.soloIt), soloIt = v => v.soloIt ? ' class="solo-it"' : ''
// scelta della lingua: nella pagina vera porta alla stessa pagina tradotta, nell'anteprima cambia i testi sul posto
const ANTEPRIMA = process.argv.includes('--anteprima')
const versoLingua = (p, l, k) => ANTEPRIMA ? `href="#" data-lingua="${k}"` : p.soloIt && k !== 'it' ? `href="${k}/index.html" hreflang="${k}"` : `href="${l === 'it' ? '' : '../'}${k === 'it' ? '' : k + '/'}${p.file}" hreflang="${k}"`
const voceLingua = (p, l, testo) => LINGUE.map(x => `<a ${versoLingua(p, l, x[0])} lang="${x[0]}"${x[0] === l ? ' aria-current="true"' : ''}>${x[testo]}</a>`).join('')
const scegliLingua = (p, l) => `<details class="lingua"><summary aria-label="Lingua">${LINGUE.find(x => x[0] === l)[1]}</summary><div>${voceLingua(p, l, 2)}</div></details>`
const testata = (p, l = 'it') => `<header class="testata" id="testata"><div class="inizio"><button class="apri" id="apri" aria-haspopup="dialog"><i></i><span>Menu</span></button>${scegliLingua(p, l)}</div><nav class="voci" aria-label="Principale">${vociPer(l).map(v => `<a href="${v.file}"${soloIt(v)}${attuale(p, v)}>${v.voce}</a>`).join('')}</nav>
<a class="marchio" href="index.html" aria-label="Emmebi Ristrutturazioni, pagina iniziale"><img src="img/logo.svg" width="1037" height="238" alt=""></a>
<div class="azioni">${scegliLingua(p, l)}<a class="filo" href="#preventivo">Preventivo</a></div></header>
<dialog class="menu" id="menu" aria-label="Menu" tabindex="-1" autofocus>
<div class="capo"><button id="chiudi"><i></i>Chiudi</button><a class="marchio" href="index.html" aria-label="Pagina iniziale"><img src="img/logo.svg" width="1037" height="238" alt=""></a>${scegliLingua(p, l)}</div>
<nav>${[{ file: 'index.html', voce: 'Inizio' }, ...vociPer(l)].map((v, i) => `<a href="${v.file}"${soloIt(v)}${attuale(p, v)} style="--i:${i}" data-qui="Sei qui"><i></i><span>${v.voce}</span></a>`).join('')}</nav>
<div class="coda"><a class="filo" href="#preventivo">Chiedi un preventivo</a></div></dialog>`
const piede = (p, l = 'it') => `<footer><img src="img/logo.svg" width="1037" height="238" alt="Emmebi Ristrutturazioni" loading="lazy">${p.moduloSu ? '' : `<div class="sedi">${A.sedi.map(x => `<div><b>${E(x.nome)}</b>${sede(x)}</div>`).join('')}</div>`}${A.partitaIva ? `<p>P. IVA ${A.partitaIva}</p>` : ''}<nav class="lingue" aria-label="Lingua">${voceLingua(p, l, 1)}</nav></footer>`

const url = (f, l = 'it') => A.dominio + '/' + (l === 'it' ? '' : l + '/') + (f === 'index.html' ? '' : f)
const dati = (p, l) => {
  const g = [{ '@type': 'GeneralContractor', '@id': url('index.html') + '#azienda', name: A.nome, url: url('index.html'), telephone: A.telefonoLink, email: A.email, foundingDate: String(A.dal), image: `${A.dominio}/img/casa-larga.jpg`, logo: `${A.dominio}/img/logo.svg`, address: { '@type': 'PostalAddress', streetAddress: A.via, postalCode: A.cap, addressLocality: A.citta, addressRegion: 'MI', addressCountry: 'IT' }, areaServed: { '@type': 'City', name: 'Milano' }, location: A.sedi.map(x => ({ '@type': 'Place', name: x.nome, telephone: x.link, address: { '@type': 'PostalAddress', streetAddress: x.via, addressLocality: x.paese === 'AE' ? 'Dubai' : 'Milano', ...(x.paese === 'IT' ? { postalCode: x.dove.slice(0, 5) } : {}), addressCountry: x.paese } })), sameAs: [A.facebook], hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Competenze', itemListElement: servizi.map(c => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: c.nome, description: c.testo } })) } }]
  if (p.file !== 'index.html') g.push({ '@type': 'BreadcrumbList', itemListElement: [['Inizio', 'index.html'], ...(p.sotto ? [[pagine.find(x => x.file === p.sotto).voce, p.sotto], [p.briciola, p.file]] : [[p.voce, p.file]])].map(([name, f], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url(f, l) })) })
  if (p.articolo) g.push({ '@type': 'BlogPosting', headline: p.articolo.titolo, description: p.desc, datePublished: p.articolo.data, dateModified: p.articolo.aggiornato || p.articolo.data, inLanguage: 'it', image: `${A.dominio}/img/${p.immagine}.jpg`, author: { '@type': 'Organization', name: A.nome, url: url('team.html') }, publisher: { '@id': url('index.html') + '#azienda' }, mainEntityOfPage: url(p.file) })
  if (p.faq) g.push({ '@type': 'FAQPage', mainEntity: p.faq.map(([a, b]) => ({ '@type': 'Question', name: a, acceptedAnswer: { '@type': 'Answer', text: b } })) })
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': g }, (_, v) => typeof v === 'string' && dizionari[l]?.[v] || v).replace(/</g, '\\u003c')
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
const pagina = (p, l) => `<!DOCTYPE html>
<html lang="it"><head>
${testa(p)}
<link rel="canonical" href="${url(p.file, l)}">
${p.soloIt ? '' : LINGUE.map(([k]) => `<link rel="alternate" hreflang="${k}" href="${url(p.file, k)}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${url(p.file)}">`}
<meta property="og:type" content="${p.articolo ? 'article' : 'website'}"><meta property="og:locale" content="it_IT"><meta property="og:site_name" content="${A.nome}">
<meta property="og:title" content="${E(p.titolo)}"><meta property="og:description" content="${E(p.desc)}"><meta property="og:url" content="${url(p.file, l)}"><meta property="og:image" content="${A.dominio}/img/${p.immagine}.jpg">
<script type="application/ld+json">${dati(p, l)}</script>${l === 'it' ? '' : `<script>TESTI=${JSON.stringify(Object.fromEntries(TESTI_JS.map(t => [t, dizionari[l][t]])))}</script>`}
</head><body>
<a class="salta" href="#contenuto">Vai al contenuto</a>
${testata(p, l)}
<main id="contenuto">${contenuto(p)}</main>
${piede(p, l)}
<script src="sito.js" defer></script>
</body></html>
`
// le altre lingue stanno in una cartella ciascuna e usano le stesse foto
const html = (p, l, manca) => l === 'it' ? pagina(p, l) : traduci(pagina(p, l), l, manca).replace(/(["\s,])((?:img|font)\/|stile\.css|sito\.js)/g, '$1../$2')
const arg = process.argv.indexOf('--anteprima')
if (arg < 0) {
  const out = qui + 'sito/'
  for (const f of readdirSync(out)) if (f.endsWith('.html')) rmSync(out + f)
  for (const [l] of LINGUE) {
    const manca = new Set(), dove = l === 'it' ? out : out + l + '/'
    if (l !== 'it') { rmSync(dove, { recursive: true, force: true }); mkdirSync(dove) }
    for (const p of pagine) if (l === 'it' || !p.soloIt) writeFileSync(dove + p.file, html(p, l, manca))
    if (manca.size) console.log(`Da tradurre in sorgenti/lingue/${l}.json:`, [...manca])
  }
  copyFileSync(qui + 'sorgenti/stile.css', out + 'stile.css'); writeFileSync(out + 'sito.js', readFileSync(qui + 'sorgenti/sito.js', 'utf8').replace('// @porta', readFileSync(qui + 'sorgenti/porta.js', 'utf8').trim()))
  writeFileSync(out + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pagine.flatMap(p => p.soloIt ? [`<url><loc>${url(p.file)}</loc><lastmod>${p.articolo ? p.articolo.aggiornato || p.articolo.data : news.map(n => n.data).sort().at(-1)}</lastmod></url>`] : LINGUE.map(([l]) => `<url><loc>${url(p.file, l)}</loc>${LINGUE.map(([k]) => `<xhtml:link rel="alternate" hreflang="${k}" href="${url(p.file, k)}"/>`).join('')}</url>`)).join('\n')}\n</urlset>\n`)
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
${testa({ ...inizio, titolo: 'Sito Massimo Bisol' })}
</head><body>
${lega(testata(inizio))}
<main id="contenuto">${pagine.map(p => `<div data-vista="${vista(p.file).slice(1)}" data-invito="${invito(p)}" data-pagina="${E(p.briciola || p.voce || 'Inizio')}" data-voce="${vista(p.sotto || p.file).slice(1)}"${p === inizio ? '' : ' hidden'}>${lega(p.corpo)}</div>`).join('\n')}
${modulo('h2', inizio)}</main>
${lega(piede(inizio))}
<script src="lingue.js"></script>
<script>{
const viste = [...document.querySelectorAll('[data-vista]')]
const cambia = () => {
  const h = location.hash.slice(1) || 'inizio'; if (h === 'preventivo') return
  const el = document.getElementById(h), v = viste.find(x => x.dataset.vista === h) || el?.closest('[data-vista]'); if (!v) return
  viste.forEach(x => x.hidden = x !== v)
  document.querySelectorAll('.voci a,.menu nav a').forEach(a => a.getAttribute('href') === '#' + v.dataset.voce ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))
  document.getElementById('invito').textContent = v.dataset.invito; document.getElementById('f-pagina').value = v.dataset.pagina
  const main = document.getElementById('contenuto'), m = document.getElementById('preventivo'); document.querySelector('.sedi').hidden = v.dataset.vista === 'contatti'; v.dataset.vista === 'contatti' ? main.prepend(m) : main.append(m)
  el && !el.dataset.vista ? el.scrollIntoView() : scrollTo({ top: 0, behavior: 'instant' })
}
const vai = () => {
  const h = location.hash.slice(1), qui = viste.find(x => !x.hidden), el = document.getElementById(h)
  document.startViewTransition && h !== 'preventivo' && !qui.contains(el) && !matchMedia('(prefers-reduced-motion:reduce)').matches ? document.startViewTransition(cambia) : cambia()
}
addEventListener('hashchange', vai); cambia()
// lingue: ogni testo ricorda il suo originale italiano
const inverso = {}, memo = new WeakMap, ATTR = ['alt', 'aria-label', 'data-testo', 'data-nome', 'data-qui', 'data-invito']
for (const d of Object.values(LINGUE)) for (const k in d) inverso[d[k]] ??= k
const cerca = (o, chiave, v) => { const m = memo.get(o) || memo.set(o, {}).get(o), c = m[chiave], it = c && c.ora === v ? c.it : inverso[v] || v, ora = window.TESTI?.[it] ?? it; m[chiave] = { it, ora }; return ora }
document.addEventListener('click', e => {
  const a = e.target.closest('[data-lingua]'); if (!a) return
  e.preventDefault(); const l = a.dataset.lingua; window.TESTI = LINGUE[l]; document.documentElement.lang = l; document.documentElement.dir = l === 'he' ? 'rtl' : 'ltr'
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, n => /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) ? 2 : 1)
  for (let n; n = w.nextNode();) { const v = n.data.trim(); if (v) { const x = cerca(n, 't', v); if (x !== v) n.data = n.data.replace(v, () => x) } }
  document.querySelectorAll(ATTR.map(x => '[' + x + ']').join()).forEach(el => ATTR.forEach(x => { if (el.hasAttribute(x)) el.setAttribute(x, cerca(el, x, el.getAttribute(x))) }))
  document.querySelectorAll('a[href^="tel:+39"]').forEach(x => { const s = x.textContent.replace('+39 ', ''); x.textContent = l === 'it' ? s : '+39 ' + s })
  document.querySelectorAll('.lingua summary').forEach(s => s.textContent = document.querySelector('.lingue [data-lingua=' + l + ']').textContent)
  document.querySelectorAll('[data-lingua]').forEach(x => x.dataset.lingua === l ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'))
  if (l !== 'it' && location.hash.startsWith('#news')) location.hash = 'inizio'
  document.querySelectorAll('.lingua').forEach(d => d.open = false); dispatchEvent(new Event('resize'))
})
}</script>
<script src="sito.js"></script>
</body></html>
`)
  writeFileSync(out + 'lingue.js', 'window.LINGUE=' + JSON.stringify(dizionari))
  copyFileSync(qui + 'sorgenti/stile.css', out + 'stile.css'); writeFileSync(out + 'sito.js', readFileSync(qui + 'sorgenti/sito.js', 'utf8').replace('// @porta', readFileSync(qui + 'sorgenti/porta.js', 'utf8').trim()))
  for (const d of ['img', 'font']) cpSync(qui + 'sito/' + d, out + d, { recursive: true })
}
