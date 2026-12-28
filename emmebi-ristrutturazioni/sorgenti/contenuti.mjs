// TUTTI I TESTI DEL SITO SI CAMBIANO QUI. Poi: node genera.mjs
export const azienda = {
  nome: 'Emmebi Ristrutturazioni',
  dominio: 'https://www.emmebiristrutturazioni.it', // indirizzo definitivo del sito nuovo: serve a Google
  dal: 1994,
  telefono: '335 827 3415', telefonoLink: '+393358273415',
  email: 'info@emmebiristrutturazioni.it',
  via: 'Via Carlo Ravizza, 40', cap: '20149', citta: 'Milano',
  fisso: '02 8342 8435', fissoLink: '+390283428435',
  // dalla presentazione aziendale
  sedi: [
    { nome: 'Ufficio di Milano', via: 'Via Carlo Ravizza, 40', dove: '20149 Milano', paese: 'IT', tel: '02 8342 8435', link: '+390283428435' },
    { nome: 'Showroom di Milano', via: 'Via Morimondo, 26', dove: '20143 Milano', paese: 'IT', tel: '02 8342 8435', link: '+390283428435' },
    { nome: 'Ufficio di Dubai', via: 'Lake Central Tower, 9/2 Marasi Drive, ufficio 1201', dove: 'Business Bay, Dubai', paese: 'AE', tel: '+971 56 842 4955', link: '+971568424955', societa: 'Emmebi Technical Services L.L.C.' }
  ],
  facebook: 'https://www.facebook.com/EmmeBi-Ristrutturazioni-1966972076878092/',
  partitaIva: '', // obbligatoria per legge sul sito: da inserire prima della pubblicazione
  // Servizio che riceve il modulo e lo inoltra per email. Se vuoto, il modulo apre il programma di posta del cliente.
  invioModulo: ''
}

// nascosto: true toglie un progetto dal sito senza cancellarlo (qui: case con pareti verdi e rosse, fuori dalla gamma cromatica)
export const progetti = [
  {
    id: 'casa-petrolio', nascosto: true, nome: 'Casa Petrolio', tipo: 'Ristrutturazione completa', colore: '#000', chiaro: true,
    titolo: 'Casa Petrolio: archi, nicchie e parquet a spina',
    breve: 'Pareti color petrolio, nicchie ad arco e un parquet a spina che lega tutte le stanze.',
    testo: ['Un colore deciso, portato fino in fondo. Il petrolio avvolge il soggiorno e fa risaltare il bianco di cornici, archi e nicchie ricavate nel muro.', 'Lo stesso parquet attraversa la casa senza interruzioni. In sala da pranzo una parete decorata diventa il quadro della stanza; in bagno, piastrelle verdi lucide posate in corsi regolari.'],
    scheda: [['Pareti', 'Color petrolio'], ['Murature', 'Archi e nicchie'], ['Pavimenti', 'Parquet a spina'], ['Bagno', 'Piastrelle verdi lucide']],
    copertina: 'petrolio-sala',
    foto: [['petrolio-sala', 'Sala con parete decorata, tinte petrolio e parquet a spina'], ['petrolio-arco', 'Passaggio ad arco con cornice bianca'], ['petrolio-nicchie', 'Nicchie ad arco ricavate nella parete, a lavori quasi finiti'], ['petrolio-bagno', 'Bagno rivestito di piastrelle verdi lucide, con rubinetteria color ottone']]
  },
  {
    id: 'villa-del-lucernario', nome: 'Villa del Lucernario', tipo: 'Restauro di interni d’epoca', colore: '#f5f5f5',
    titolo: 'Villa del Lucernario: restauro di interni d’epoca',
    breve: 'Un lucernario ovale, una scala in ferro battuto e stucchi riportati alla luce.',
    testo: ['In una casa d’epoca il lavoro migliore è quello che sembra esserci sempre stato. Boiserie, cornici e portali sono tornati nitidi, stanza dopo stanza.', 'La scala con la ringhiera in ferro battuto sale verso il lucernario, che porta luce naturale nel cuore della casa. A terra, parquet a spina di pesce e pavimenti decorati.'],
    scheda: [['Scala', 'Ringhiera in ferro battuto'], ['Luce', 'Lucernario ovale'], ['Pareti', 'Stucchi e boiserie'], ['Pavimenti', 'Parquet a spina di pesce']],
    copertina: 'villa-scala',
    foto: [['villa-scala', 'Scala d’epoca con ringhiera in ferro battuto e pareti a riquadri'], ['villa-lucernario', 'Lucernario ovale incorniciato dagli stucchi'], ['villa-infilata', 'Porte a doppio battente e parquet a spina di pesce'], ['villa-ingresso', 'Boiserie dell’ingresso e portale in stucco'], ['villa-arco', 'Arco ribassato con cornici e boiserie'], ['villa-porte', 'Portali in stucco sopra le porte d’epoca'], ['villa-camino', 'Sala con camino in pietra e parquet']]
  },
  {
    id: 'casa-amaranto', nascosto: true, nome: 'Casa Amaranto', tipo: 'Ristrutturazione completa', colore: '#000', chiaro: true,
    titolo: 'Casa Amaranto: stucchi, boiserie e parquet a intarsio',
    breve: 'Soffitti a stucco, boiserie amaranto e un parquet a intarsio che disegna il soggiorno come un tappeto.',
    testo: ['Un appartamento d’epoca riportato al suo carattere e reso comodo per viverci oggi. Il soffitto a stucchi è tornato protagonista, mentre climatizzazione e faretti restano discreti nelle cornici.', 'Una boiserie amaranto unisce soggiorno, cucina e passaggi. A terra, rombi di legno in toni diversi con un bordo scuro. Nel bagno lo stesso colore sale fino al soffitto, su un pavimento chiaro e continuo.'],
    scheda: [['Soffitti', 'Stucchi e cornici'], ['Pareti', 'Boiserie amaranto'], ['Pavimenti', 'Parquet a intarsio'], ['Bagno', 'Pareti a tutto colore']],
    copertina: 'amaranto-soggiorno',
    foto: [['amaranto-soggiorno', 'Soggiorno con soffitto a stucchi, boiserie amaranto e parquet a intarsio'], ['amaranto-parquet', 'Parquet a rombi intarsiati, chiuso da un bordo scuro'], ['amaranto-pareti', 'Bagno con pareti amaranto fino al soffitto e pavimento chiaro continuo'], ['amaranto-passaggio', 'Passaggio verso il soggiorno, con il motivo del parquet che fa da guida']]
  },
  {
    id: 'casa-della-scala', nome: 'Casa della Scala', tipo: 'Ristrutturazione su due piani', colore: '#e8e8e8',
    titolo: 'Casa della Scala: marmo, boiserie e spina di pesce',
    breve: 'Una scala in marmo scuro accesa gradino per gradino, boiserie chiare e parquet a spina di pesce.',
    testo: ['Due piani collegati da una scala in marmo scuro, con le luci incassate nel muro che la accompagnano fino in cima.', 'Nel salone le porte scompaiono nel disegno della boiserie: stesso colore, stesse cornici, nessuno stacco. Il parquet a spina di pesce corre in tutto il piano.'],
    scheda: [['Scala', 'Marmo scuro'], ['Luci', 'Segnapasso a parete'], ['Pareti', 'Boiserie e porte a filo'], ['Pavimenti', 'Parquet a spina di pesce']],
    copertina: 'scala-luci',
    foto: [['scala-salone', 'Salone con boiserie chiare, porte a filo e parquet a spina di pesce'], ['scala-marmo', 'Scala in marmo scuro con luci segnapasso'], ['scala-boiserie', 'Boiserie e parquet a spina di pesce, con la scala sullo sfondo'], ['scala-luci', 'Gradini in marmo illuminati da segnapasso incassati'], ['scala-soggiorno', 'Angolo del soggiorno con cornici a parete e parquet']]
  },
  {
    id: 'via-goldoni-milano', nome: 'Via Goldoni, Milano', tipo: 'Ristrutturazione completa', colore: '#000', chiaro: true,
    titolo: 'Ristrutturazione completa in via Goldoni a Milano',
    breve: 'Docce rivestite di piastrelle decorate, un ingresso a motivi e la luce che corre nel controsoffitto.',
    testo: ['Un appartamento affacciato sul verde, ripensato da cima a fondo. Nelle docce ogni piastrella ha un decoro diverso, e le pareti grigie intorno le lasciano parlare.', 'All’ingresso, un pavimento a motivi richiama le case milanesi di una volta. Nelle stanze le porte spariscono nella parete e la luce corre nascosta nel controsoffitto.'],
    scheda: [['Docce', 'Piastrelle decorate'], ['Ingresso', 'Pavimento a motivi'], ['Porte', 'A filo parete'], ['Luce', 'Nascosta nel controsoffitto']],
    copertina: 'goldoni-mosaico',
    foto: [['goldoni-ingresso', 'Ingresso con pavimento a motivi e porte vetrate'], ['goldoni-mosaico', 'Doccia rivestita di piastrelle decorate, una diversa dall’altra'], ['goldoni-parete', 'Porte a filo, una nascosta nel motivo della parete'], ['goldoni-luce', 'Soggiorno con luce nascosta nel controsoffitto e pavimento continuo']]
  },
  {
    id: 'casa-pietra-e-rovere', nome: 'Casa Pietra e Rovere', tipo: 'Ristrutturazione di interni', colore: '#000', chiaro: true,
    titolo: 'Casa Pietra e Rovere: pareti in pietra e legno',
    breve: 'Una parete in pietra, legno a tutta altezza e luce radente che ne accende la materia.',
    testo: ['Due materiali, usati con coerenza. La pietra a spacco riveste la parete della sala; il legno sale fino al soffitto e nasconde ante e passaggi.', 'I faretti sono vicini alle pareti, così la luce scivola sulla superficie e ne mostra il rilievo. A terra, assi larghe in legno naturale.'],
    scheda: [['Parete', 'Pietra a spacco'], ['Rivestimenti', 'Legno a tutta altezza'], ['Pavimenti', 'Assi larghe in legno'], ['Luce', 'Faretti radenti']],
    copertina: 'pietra-soggiorno',
    foto: [['pietra-soggiorno', 'Soggiorno con parete in pietra e rivestimenti in legno'], ['pietra-parete', 'Parete in pietra a spacco con luce radente'], ['pietra-rovere', 'Parete in legno a tutta altezza con ante integrate']]
  }
]
// Ordine delle case nella pagina iniziale
export const inVetrina = ['villa-del-lucernario', 'casa-pietra-e-rovere', 'casa-della-scala', 'via-goldoni-milano']
// Foto di cantiere nella pagina Progetti
export const cantieri = [['cantiere-tetto', 'Un tetto nuovo: capriate in acciaio e legno a vista'], ['cantiere-travi', 'Il montaggio delle travi'], ['cantiere-corte', 'La corte interna, prima di togliere i ponteggi']]
// Prima e dopo: il cambio segue lo scorrimento, con il taglio del marchio. Con due foto dallo stesso punto usare stessoPunto
// (foto accanto al testo, come nei progetti); altrimenti le foto vanno a tutto schermo.
export const primaDopo = [
  { stessoPunto: true, nome: 'Bagno in via Beatrice d’Este, Milano', parole: ['Prima', 'Dopo'],
    prima: 'este-prima', altPrima: 'Il bagno prima dei lavori, con piastrelle beige decorate e un gradino a metà stanza', testoPrima: 'Piastrelle beige e un gradino a metà stanza.', colorePrima: '#e8e8e8',
    dopo: 'este-dopo', altDopo: 'Lo stesso bagno ristrutturato, con doccia in vetro, rivestimento scuro e pavimento effetto legno', testoDopo: 'Doccia in vetro, grandi lastre scure e un pavimento unico, senza gradino.', coloreDopo: '#000' },
  { nascosto: true, stessoPunto: true, nome: 'Sala da pranzo, Casa Petrolio', parole: ['Finita', 'Abitata'],
    prima: 'murale-prima', altPrima: 'La sala vuota a lavori finiti, con parete decorata e parquet a spina', testoPrima: 'La consegniamo così: pareti, luce e pavimento pronti.', colorePrima: '#e8e8e8',
    dopo: 'murale-dopo', altDopo: 'La stessa sala arredata e abitata', testoDopo: 'E così, quando chi ci vive la fa sua.', coloreDopo: '#000' },
  { soloProgetto: true, progetto: 'casa-della-scala', prima: 'scala-cantiere', dopo: 'scala-salone', parole: ['In cantiere', 'Finita'], altPrima: 'Boiserie appena montata e pavimento protetto, durante i lavori', altDopo: 'Casa della Scala finita, con boiserie, porte a filo e parquet a spina di pesce' }
]
export const altriCantieri = ['Appartamento a Parigi', 'Chalet a Crans-Montana', 'Via Beatrice d’Este, Milano', 'Via Popoli Uniti, Milano', 'Via Giacomo Boni, Milano', 'Zona Washington, Milano', 'Milano 3', 'Varigotti, Liguria']

// La frase grande della pagina iniziale
export const frase = 'Partiamo dalla ristrutturazione e arriviamo alle chiavi. Progetto, pratiche, cantiere e finiture li gestiamo noi. Tu parli con una persona sola.'

// Perché scegliere Emmebi: i primi quattro anche nella pagina iniziale (dalla presentazione aziendale)
export const motivi = [
  ['Sai quanto spendi', 'Il preventivo è diviso voce per voce. Se qualcosa cambia, ne parliamo prima, non a lavori finiti.'],
  ['Parli con una persona sola', 'Coordiniamo noi artigiani, fornitori e calendario, dall’idea alla consegna.'],
  ['Materiali scelti, posa controllata', 'Selezioniamo materiali che durano e verifichiamo ogni lavorazione prima di passare alla successiva.'],
  ['Lavorazioni su misura', 'Pietra, marmo, legno, stucco: le nostre squadre sanno trattare materiali difficili e disegni fatti per una casa sola.'],
  ['In regola, in sicurezza', 'Seguiamo norme, pratiche e certificazioni, così la casa vale anche sulla carta.'],
  ['Ti ascoltiamo', 'Ogni casa parte da chi la abita. Ti teniamo aggiornato e decidiamo insieme.']
]

export const competenze = [
  { id: 'ristrutturazioni-complete', lavoro: 'Chiavi in mano', nome: 'Ristrutturazione chiavi in mano', breve: 'Tutta la casa, un solo referente.', testo: 'Ci affidi la casa e la ritrovi finita. Progetto, pratiche, demolizioni, impianti, pavimenti e finiture: coordiniamo tutto noi, con un calendario e un preventivo chiari. Lavoriamo anche in uffici e studi professionali.', cose: ['Case e appartamenti', 'Uffici e studi professionali', 'Costruzioni e opere murarie'], progetto: 'casa-pietra-e-rovere' },
  { id: 'finiture-di-pregio', lavoro: 'Finiture', nome: 'Finiture di pregio', breve: 'Boiserie, stucchi, parquet e marmi.', testo: 'È la parte che si vede ogni giorno, e che deve durare. Posiamo parquet a spina di pesce e a intarsio, montiamo boiserie con porte a filo, realizziamo stucchi, cornici, pareti in pietra e scale in marmo. Nelle case d’epoca, restauriamo quello che c’è.', cose: ['Boiserie e porte a filo', 'Stucchi e cornici', 'Parquet a spina e intarsiato', 'Marmo e pietra', 'Restauro di interni d’epoca'], progetto: 'villa-del-lucernario' },
  { id: 'bagni-e-cucine', lavoro: 'Bagno o cucina', nome: 'Bagni e cucine', breve: 'Gli ambienti più complessi, risolti nei dettagli.', testo: 'Rifacciamo bagni e cucine anche come intervento singolo. Piastrelle, marmo, grandi lastre: dalla vasca alla doccia, dal vecchio pavimento a uno senza gradini, con impianti e rivestimenti pensati insieme.', cose: ['Rifacimento del bagno', 'Da vasca a doccia', 'Rivestimenti e grandi lastre'], progetto: 'via-goldoni-milano' },
  { id: 'strutture-e-coperture', lavoro: 'Chiavi in mano', nome: 'Strutture e coperture', breve: 'Tetti, travi e facciate, prima ancora delle finiture.', testo: 'Quando serve, partiamo dalla struttura: rifacciamo tetti in legno e acciaio, montiamo travi, sistemiamo facciate, corti e spazi esterni. Poi restiamo noi anche per gli interni.', cose: ['Tetti in legno e acciaio', 'Travi e rinforzi', 'Facciate e corti'] },
  { id: 'progettazione-interni', lavoro: 'Chiavi in mano', nome: 'Progettazione d’interni', breve: 'Spazi, materiali e luce decisi prima di iniziare.', testo: 'Partiamo da come vivi la casa. Definiamo insieme spazi, materiali, colori e luci, e descriviamo le lavorazioni prima di aprire il cantiere.', cose: ['Distribuzione degli spazi', 'Scelta dei materiali', 'Arredi su misura e luce'] },
  { id: 'pratiche-e-detrazioni', lavoro: 'Pratiche o consulenza', nome: 'Pratiche e detrazioni', breve: 'Catasto, conformità e certificazioni: ce ne occupiamo noi.', testo: 'Seguiamo la burocrazia al posto tuo: documenti di progetto, pratiche catastali, verifiche di conformità e certificazione energetica. Ti indichiamo la strada più adatta per le detrazioni fiscali disponibili.', cose: ['Pratiche catastali', 'Verifiche di conformità', 'Certificazione energetica', 'Detrazioni fiscali'] },
  { id: 'consulenza-e-compravendita', lavoro: 'Pratiche o consulenza', nome: 'Consulenza e compravendita', breve: 'Un occhio esperto prima di comprare o vendere.', testo: 'Prima di comprare, vendere o iniziare i lavori conviene sapere com’è messa la casa. Diamo consulenze tecniche e ti aiutiamo nella compravendita e nelle pratiche notarili.', cose: ['Consulenze tecniche', 'Assistenza alla compravendita', 'Pratiche notarili'] }
]

// Il percorso chiavi in mano: titolo, testo, foto, descrizione della foto
export const passi = [
  ['Sopralluogo', 'Vediamo la casa insieme e ascoltiamo come vuoi viverla.', 'villa-camino', 'Sala vuota con camino in pietra e parquet'],
  ['Progetto e preventivo', 'Definiamo spazi e materiali. Ricevi un preventivo diviso voce per voce.', 'goldoni-mosaico', 'Parete di piastrelle decorate'],
  ['Pratiche', 'Catasto, conformità e certificazioni: ci pensiamo noi.', 'cantiere-corte', 'Corte interna di un edificio in ristrutturazione'],
  ['Cantiere', 'Coordiniamo le squadre e ti aggiorniamo su lavori e costi.', 'cantiere-travi', 'Montaggio delle travi in acciaio'],
  ['Finiture', 'Parquet, marmi, stucchi e boiserie, controllati uno a uno.', 'pietra-rovere', 'Parete in legno a tutta altezza'],
  ['Chiavi', 'Ti consegniamo la casa finita. Entri e la vivi.', 'villa-infilata', 'Porte aperte su un’infilata di stanze con parquet a spina di pesce']
]

export const team = {
  persone: [], // esempio: { nome: 'Nome Cognome', ruolo: 'Titolare', foto: 'nome-foto' }
}

export const domande = [
  ['Cosa vuol dire chiavi in mano?', 'Che ci occupiamo noi di tutto il percorso: sopralluogo, progetto, pratiche, cantiere, finiture e consegna. Tu hai una persona sola con cui parlare e ricevi la casa finita.'],
  ['Come chiedo un preventivo?', 'Compila il modulo o chiamaci. Indica un numero di telefono: ti richiamiamo per capire il lavoro e fissare un sopralluogo.'],
  ['Quanto costa ristrutturare una casa?', 'Dipende dalla metratura, dallo stato degli impianti e dai materiali che scegli. Per questo partiamo da un sopralluogo e prepariamo un preventivo diviso voce per voce, così sai dove vanno i soldi.'],
  ['Lavorate solo a Milano?', 'Siamo a Milano e lavoriamo soprattutto in città, ma abbiamo seguito case anche in Liguria, a Parigi e in Svizzera. Abbiamo un ufficio anche a Dubai.'],
  ['E se durante i lavori cambia qualcosa?', 'Può succedere, soprattutto nelle case d’epoca. Te lo diciamo subito, con il costo e le alternative, e si va avanti solo quando hai deciso.'],
  ['Dove posso incontrarvi?', 'In ufficio in via Ravizza 40 o nello showroom di via Morimondo 26, a Milano. Chiamaci e troviamo un orario.'],
  ['Vi occupate anche delle pratiche?', 'Sì: pratiche catastali, verifiche di conformità, certificazione energetica e indicazioni sulle detrazioni fiscali.'],
  ['Fate anche lavori singoli, come un bagno?', 'Sì, rifacciamo anche un solo bagno o una sola cucina, con la stessa cura di una casa intera.']
]
