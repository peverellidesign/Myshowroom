/* Le voci di partenza: il "mega preventivo" di Massimo. Nessun prezzo qui dentro: li mette lui o arrivano dai suoi vecchi preventivi.
   Riga: codice | nome | unità | misura da cui prende la quantità | descrizione. Un * davanti al codice: parte fra le voci non incluse. */
const CATEGORIE = {
'Cantiere': `
cantiere|Allestimento del cantiere|corpo|corpo|Protezione di parti comuni, ascensore e pavimenti da conservare, quadro elettrico di cantiere, pulizia durante i lavori.
macerie|Trasporto e smaltimento macerie|corpo|corpo|Carico, trasporto alla pubblica discarica e oneri di smaltimento.
*ponteggio|Trabattelli e ponteggi interni|corpo|corpo|Noleggio, montaggio e smontaggio.
pulizia|Pulizia finale|mq|pav|Pulizia di fine cantiere di pavimenti, rivestimenti e serramenti.`,
'Demolizioni': `
dem-muri|Demolizione di pareti interne|mq|demolire|Demolizione di tavolati in laterizio non portanti, intonaco compreso, fino a 12 cm di spessore.
dem-pav|Rimozione dei pavimenti|mq|pav|Rimozione del pavimento esistente e della colla.
dem-massetto|Demolizione del massetto|mq|pav|Demolizione del massetto esistente fino al vivo della soletta.
dem-riv|Rimozione dei rivestimenti dei bagni|mq|rivBagni|Rimozione di piastrelle e colla fino al vivo della muratura.
dem-battiscopa|Rimozione del battiscopa|ml|battiscopa|Rimozione del battiscopa esistente.
dem-porte|Rimozione delle porte interne|pz|porte|Rimozione di anta, telaio e controtelaio.
dem-sanitari|Rimozione dei sanitari|cad|bagni|Rimozione di sanitari, rubinetteria e accessori, un bagno alla volta.
*dem-soffitti|Demolizione dei controsoffitti|mq|soffitti|Rimozione di lastre e struttura esistenti.
*dem-finestre|Rimozione dei serramenti esterni|pz|finestre|Rimozione di ante e telai esistenti.`,
'Murature e intonaci': `
muri|Nuove pareti in laterizio|mq|mattoni|Tavolati in forati da 8 cm, posati con malta, compresi architravi e collegamenti alle pareti esistenti.
intonaco|Intonaco sulle nuove pareti|mq|intonaco|Intonaco e rasatura sulle due facce delle nuove pareti in laterizio.
ripristini|Ripristino degli intonaci|mq||Ripresa degli intonaci dopo demolizioni e tracce.
rasatura|Rasatura delle pareti|mq|pareti|Rasatura completa con carteggiatura, pronta per la pittura.
assistenze|Assistenze murarie agli impianti|corpo|corpo|Apertura e chiusura delle tracce per impianto elettrico, idraulico e di climatizzazione.
controtelai|Posa dei controtelai|pz|porte|Posa dei controtelai per porte a battente.
*scrigno|Controtelai per porte scorrevoli|pz||Fornitura e posa di controtelaio per porta a scomparsa.
*apertura|Apertura in parete portante|corpo||Cerchiatura con profili in acciaio secondo il progetto strutturale.`,
'Cartongessi': `
cg-pareti|Pareti in cartongesso|mq|cartongesso|Doppia lastra per lato su struttura metallica da 75 mm, isolante interno, stuccatura dei giunti.
cg-soffitti|Controsoffitti in cartongesso|mq|controsoffitti|Lastra singola su struttura metallica, stuccatura dei giunti.
*cg-contropareti|Contropareti isolate|mq||Lastra su struttura metallica con isolante termoacustico.
*cg-velette|Velette e gole per la luce|ml||Veletta in cartongesso con sede per la striscia led.
*cg-idro|Sovrapprezzo lastra idrofuga|mq|pavBagni|Lastra idrofuga al posto della lastra standard nei bagni.
*cg-nicchie|Nicchie e mensole in cartongesso|pz||Realizzazione su disegno.`,
'Massetti e sottofondi': `
massetto|Nuovo massetto|mq|pav|Massetto in sabbia e cemento, spessore medio 5 cm, tirato a staggia.
*autolivellante|Rasatura autolivellante|mq|pav|Autolivellante per posa su pavimento o massetto esistente.
*isolante|Isolamento acustico al calpestio|mq|pav|Materassino con risvolto perimetrale.
impermeabile|Impermeabilizzazione dei bagni|mq|pavBagni|Guaina liquida a due mani con bandella perimetrale, pavimento dei bagni.`,
'Impianto idraulico': `
idr-bagno|Impianto idraulico del bagno|cad|bagni|Tubazioni di carico e scarico, collettori e attacchi per lavabo, wc, bidet, doccia o vasca. Un bagno.
idr-cucina|Attacchi della cucina|corpo|corpo|Carico e scarico per lavello e lavastoviglie.
idr-lavatrice|Attacco della lavatrice|pz|corpo|Carico e scarico.
idr-montaggio|Montaggio dei sanitari|cad|bagni|Montaggio di sanitari, rubinetteria, piatto doccia e box. Un bagno.
*idr-gas|Linea del gas|corpo||Linea con dichiarazione di conformità.
*idr-scarichi|Rifacimento della colonna di scarico|corpo||Tratto interno all’appartamento.`,
'Impianto elettrico': `
ele-quadro|Quadro elettrico|pz|corpo|Quadro completo di interruttori magnetotermici e differenziali.
ele-punti|Punti luce e prese|punto||Scatole, tubi, cavi e frutti. Conteggio per punto.
ele-dati|Punti tv e rete dati|punto||Cavo, scatola e presa.
ele-citofono|Videocitofono|pz|corpo|Collegamento all’impianto condominiale.
*ele-domotica|Impianto domotico|corpo||Comandi per luci, tapparelle e clima.
*ele-tapparelle|Motori per tapparelle|pz|finestre|Motore, comando e linea.
*ele-allarme|Predisposizione dell’allarme|corpo||Tubi e scatole.
ele-dico|Dichiarazione di conformità elettrica|corpo|corpo|Certificazione dell’impianto a fine lavori.`,
'Riscaldamento e clima': `
*ris-pavimento|Riscaldamento a pavimento|mq|pav|Pannelli isolanti, tubazioni, collettori e collaudo.
ris-radiatori|Spostamento dei radiatori|pz||Modifica degli attacchi e rimontaggio.
*ris-caldaia|Caldaia a condensazione|pz|corpo|Fornitura, posa e messa in funzione.
clima|Predisposizione del climatizzatore|pz||Tubazioni in rame, scarico condensa e linea elettrica, per ogni split.
*clima-macchina|Climatizzatore|pz||Fornitura e posa di unità interna ed esterna.
*vmc|Ricambio d’aria controllato|corpo||Macchina, canali e bocchette.`,
'Pavimenti e rivestimenti': `
gres|Posa di gres nei bagni|mq|pavBagni|Posa a colla su massetto, fughe comprese. Materiale escluso.
riv|Posa del rivestimento nei bagni|mq|rivBagni|Posa a colla in verticale, profili e fughe compresi. Materiale escluso.
parquet|Posa del parquet|mq|pavAsciutti|Posa incollata a correre. Materiale escluso.
*parquet-spina|Posa del parquet a spina di pesce|mq|pavAsciutti|Posa incollata a spina, con taglio e fascia dove prevista. Materiale escluso.
*parquet-lama|Levigatura e verniciatura del parquet|mq|pavAsciutti|Lamatura in tre passate, stuccatura e vernice all’acqua.
battiscopa|Posa del battiscopa|ml|battiscopa|Posa a colla e chiodini, silicone acrilico sul bordo. Materiale escluso.
*gres-casa|Posa di gres in tutta la casa|mq|pav|Posa a colla su massetto, fughe comprese. Materiale escluso.
*lastre|Sovrapprezzo per grandi lastre|mq||Lastre oltre 120 cm di lato, con ventose e doppia spalmatura.
*riv-cucina|Rivestimento della cucina|mq||Posa a colla fra basi e pensili. Materiale escluso.
mat-bagni|Fornitura delle piastrelle|mq||Da scegliere in showroom.
mat-parquet|Fornitura del parquet|mq|pavAsciutti|Da scegliere in showroom. Aggiungere lo sfrido.
*esterni|Pavimento di balconi e terrazzi|mq|esterno|Posa a colla per esterni su impermeabilizzazione.`,
'Imbiancatura': `
fissativo|Fissativo|mq|imbianco|Una mano di fissativo su pareti e soffitti.
imb-pareti|Imbiancatura delle pareti|mq|pareti|Due mani di idropittura traspirante bianca. Teli e nastri compresi.
imb-soffitti|Imbiancatura dei soffitti|mq|soffitti|Due mani di idropittura traspirante bianca.
*imb-colore|Sovrapprezzo per il colore|mq||Pareti colorate, tinta a scelta.
*smalto|Smalto lavabile nei bagni|mq|pavBagni|Due mani di smalto all’acqua sui soffitti dei bagni.
*decorativo|Finitura decorativa|mq||Stucco, resina o carta da parati, su campione.`,
'Porte e serramenti': `
porte|Posa delle porte interne|pz|porte|Montaggio di anta, coprifili e maniglia. Porta esclusa.
*porte-forn|Fornitura delle porte interne|pz|porte|Modello da scegliere in showroom.
*porta-blindata|Porta blindata|pz|corpo|Fornitura e posa, classe 3.
*finestre|Nuovi serramenti|pz|finestre|Fornitura e posa con vetrocamera.
*zanzariere|Zanzariere|pz|finestre|Fornitura e posa.`,
'Pratiche e direzione lavori': `
cila|Pratica edilizia|corpo|corpo|CILA o SCIA, a seconda dei lavori. Diritti comunali esclusi.
direzione|Direzione dei lavori|corpo|corpo|Coordinamento delle squadre e controllo in cantiere.
*sicurezza|Coordinamento della sicurezza|corpo|corpo|Obbligatorio quando in cantiere lavora più di un’impresa.
*catasto|Aggiornamento catastale|corpo|corpo|Nuova planimetria a fine lavori.`
};
const VOCI_BASE = Object.entries(CATEGORIE).flatMap(([cat, t]) => t.trim().split('\n').map(r => {
  const [id, nome, um, reg, desc] = r.split('|');
  return { id: id.replace('*', ''), cat, nome, um, reg, desc, prezzo: null, solita: id[0] !== '*' };
})).map((v, i) => ({ ...v, n: i }));

/* Da dove può arrivare una quantità */
const REGOLE = {
  '': 'La scrivo io', corpo: 'Uno, a corpo', pav: 'Pavimenti, tutta la casa', pavAsciutti: 'Pavimenti, senza i bagni', pavBagni: 'Pavimenti dei bagni', esterno: 'Balconi e terrazzi',
  rivBagni: 'Rivestimento dei bagni', pareti: 'Pareti da imbiancare', soffitti: 'Soffitti', imbianco: 'Pareti e soffitti', battiscopa: 'Battiscopa',
  demolire: 'Pareti da demolire', mattoni: 'Pareti nuove in laterizio', intonaco: 'Laterizio, due facce', cartongesso: 'Pareti in cartongesso', controsoffitti: 'Controsoffitti',
  porte: 'Numero di porte', finestre: 'Numero di finestre', bagni: 'Numero di bagni'
};
const UNITA = ['mq', 'ml', 'mc', 'pz', 'cad', 'punto', 'corpo', 'ore'];

/* L'appartamento di esempio: pianta disegnata qui, misure identiche al disegno */
const ESEMPIO = (() => {
  const st = [['Soggiorno', 0, 0, 5.2, 4.2], ['Cucina', 5.3, 0, 2.6, 4.2, 'cucina'], ['Camera', 8, 0, 3, 4.2], ['Corridoio', 0, 4.3, 11, 1.1], ['Camera grande', 0, 5.5, 4.2, 3.4], ['Bagno', 4.3, 5.5, 1.9, 3.4, 'bagno'], ['Bagno di servizio', 6.3, 5.5, 1.5, 3.4, 'bagno'], ['Studio', 7.9, 5.5, 3.1, 3.4]];
  const M = 100, o = 90, W = 1280, H = 1070, k = v => +(v * M + o).toFixed(1), it = v => v.toFixed(2).replace('.', ',');
  const r = (x, y, w, h, f) => `<rect x="${k(x)}" y="${k(y)}" width="${w * M}" height="${h * M}" fill="${f}"/>`;
  // porte: [x, y del cardine, larghezza, verso x, verso y, orizzontale]
  const porte = [[1.2, 4.2, .8, 1, -1], [6.2, 4.2, .8, 1, -1], [9, 4.2, .8, 1, -1], [2, 5.4, .8, 1, 1], [4.9, 5.4, .8, 1, 1], [6.6, 5.4, .8, 1, 1], [9, 5.4, .8, 1, 1]];
  const fin = [[1.6, -.25, 2], [6, -.25, 1.2], [8.9, -.25, 1.2], [1.2, 8.9, 1.6], [4.9, 8.9, .7], [8.8, 8.9, 1.3]];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Mona Sans,Arial,sans-serif"><rect width="${W}" height="${H}" fill="#fff"/>
${r(-.25, -.25, 11.5, 9.4, '#111')}${st.map(s => r(s[1], s[2], s[3], s[4], '#fff')).join('')}
${r(5.2, 0, .1, 4.2, '#f2c400')}${r(6.2, 5.5, .1, 3.4, '#d9251c')}${r(0, 7.9, 2.1, .1, '#d9251c')}
${porte.map(([x, y, w, a, b]) => `${r(x, y, w, .1, '#fff')}<path d="M${k(x)} ${k(b > 0 ? y + .1 : y)}v${b * w * M}A${w * M} ${w * M} 0 0 ${b > 0 ? 0 : 1} ${k(x + w)} ${k(b > 0 ? y + .1 : y)}" fill="none" stroke="#777" stroke-width="2"/>`).join('')}
${fin.map(([x, y, w]) => `${r(x, y, w, .25, '#fff')}<path d="M${k(x)} ${k(y)}h${w * M}m0 12.5h${-w * M}m0 12.5h${w * M}" stroke="#111" stroke-width="2" fill="none"/>`).join('')}
${st.map(([n, x, y, w, h]) => { const cx = k(x + w / 2), cy = k(y + h * (h < 2 ? .5 : .56)), f = w < 2 ? 17 : 24, t = n.split(' di '); return `<g text-anchor="middle" fill="#111" font-size="${f}">${t.length > 1 ? `<text x="${cx}" y="${cy - 26}">${t[0]} di</text><text x="${cx}" y="${cy - 4}">${t[1]}</text>` : `<text x="${h < 2 ? cx - 120 : cx}" y="${h < 2 ? cy + 8 : cy - 6}">${n}</text>`}<text x="${h < 2 ? cx + 60 : cx}" y="${h < 2 ? cy + 8 : cy + 22}" fill="#555" font-size="${f - 2}">${it(w)} × ${it(h)}</text></g>`; }).join('')}
<g font-size="17" fill="#555"><text x="${k(5.38)}" y="${k(.5)}">demolire</text><text x="${k(.1)}" y="${k(8.25)}">cartongesso 2,10</text></g><text x="90" y="1045" font-size="19" fill="#555">Giallo: da demolire. Rosso: da costruire. Altezza 2,70 m</text></svg>`;
  const pin = (x, y) => ({ x: k(x) / W, y: k(y) / H });
  return { W, H, svg, misure: { h: 2.7, hRiv: 2.2, porte: 7, finestre: 6, scala: 1 / M,
    locali: st.map(([nome, x, y, w, h, tipo], i) => ({ id: 'l' + i, nome, tipo: tipo || 'stanza', lati: `${it(w)} × ${it(h)}`, mq: +(w * h).toFixed(2), per: +(2 * (w + h)).toFixed(2), cs: tipo === 'bagno' || nome === 'Corridoio', ...pin(x + w / 2, y + h / 2) })),
    muri: [{ id: 'm0', k: 'demolire', m: 4.2, ...pin(5.25, 2.1) }, { id: 'm1', k: 'mattoni', m: 3.4, ...pin(6.25, 7.2) }, { id: 'm2', k: 'cartongesso', m: 2.1, ...pin(1.05, 7.95) }] } };
})();
