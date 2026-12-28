// TUTTI I TESTI DEL SITO SI CAMBIANO QUI. Poi: node genera.mjs
export const azienda = {
  nome: 'Emmebi Ristrutturazioni',
  dominio: 'https://www.emmebiristrutturazioni.it', // indirizzo definitivo del sito nuovo: serve a Google
  dal: 1994,
  telefono: '335 827 3415', telefonoLink: '+393358273415',
  email: 'info@emmebiristrutturazioni.it',
  via: 'Via Carlo Ravizza, 40', cap: '20149', citta: 'Milano',
  facebook: 'https://www.facebook.com/EmmeBi-Ristrutturazioni-1966972076878092/',
  partitaIva: '', // obbligatoria per legge sul sito: da inserire prima della pubblicazione
  // Servizio che riceve il modulo e lo inoltra per email. Se vuoto, il modulo apre il programma di posta del cliente.
  invioModulo: ''
}

export const progetti = [
  {
    id: 'casa-amaranto', nome: 'Casa Amaranto', tipo: 'Ristrutturazione completa', colore: '#482e38', chiaro: true,
    titolo: 'Casa Amaranto: stucchi, boiserie e parquet a intarsio',
    breve: 'Soffitti a stucco, boiserie amaranto e un parquet a intarsio che disegna il soggiorno come un tappeto.',
    testo: ['Un appartamento d’epoca riportato al suo carattere e reso comodo per viverci oggi. Il soffitto a stucchi è tornato protagonista, mentre climatizzazione e faretti restano discreti nelle cornici.', 'Una boiserie amaranto unisce soggiorno, cucina e passaggi. A terra, rombi di legno in toni diversi con un bordo scuro. La cucina gira intorno a un’isola in pietra, e lo stesso colore delle pareti torna, pieno, nel bagno con la vasca ovale.'],
    scheda: [['Soffitti', 'Stucchi e cornici'], ['Pareti', 'Boiserie amaranto'], ['Pavimenti', 'Parquet a intarsio'], ['Cucina', 'Isola in pietra']],
    copertina: 'amaranto-soggiorno',
    foto: [['amaranto-soggiorno', 'Soggiorno con soffitto a stucchi, boiserie amaranto e parquet a intarsio'], ['amaranto-cucina', 'Cucina con isola in pietra e colonne scure a tutta altezza'], ['amaranto-bagno', 'Bagno amaranto con vasca ovale e rubinetteria color ottone'], ['amaranto-passaggio', 'Passaggio verso il soggiorno con parquet a rombi intarsiati']]
  },
  {
    id: 'casa-della-scala', nome: 'Casa della Scala', tipo: 'Ristrutturazione su due piani', colore: '#dad8d5',
    titolo: 'Casa della Scala: marmo, boiserie e spina di pesce',
    breve: 'Una scala in marmo scuro accesa gradino per gradino, boiserie chiare e parquet a spina di pesce.',
    testo: ['Due piani collegati da una scala in marmo scuro, con le luci incassate nel muro che la accompagnano fino in cima.', 'Nel salone le porte scompaiono nel disegno della boiserie: stesso colore, stesse cornici, nessuno stacco. Il parquet a spina di pesce corre in tutto il piano.'],
    scheda: [['Scala', 'Marmo scuro'], ['Luci', 'Segnapasso a parete'], ['Pareti', 'Boiserie e porte a filo'], ['Pavimenti', 'Parquet a spina di pesce']],
    copertina: 'scala-luci',
    foto: [['scala-salone', 'Salone con boiserie chiare, porte a filo e parquet a spina di pesce'], ['scala-marmo', 'Scala in marmo scuro con luci segnapasso'], ['scala-boiserie', 'Boiserie e parquet a spina di pesce, con la scala sullo sfondo'], ['scala-luci', 'Gradini in marmo illuminati da segnapasso incassati'], ['scala-soggiorno', 'Angolo del soggiorno con cornici a parete e parquet']]
  },
  {
    id: 'via-goldoni-milano', nome: 'Via Goldoni, Milano', tipo: 'Ristrutturazione completa', colore: '#6a4a3a', chiaro: true,
    titolo: 'Ristrutturazione completa in via Goldoni a Milano',
    breve: 'Bagni in piastrelle decorate, vasca freestanding e una libreria che occupa tutta la parete.',
    testo: ['Un appartamento affacciato sul verde, ripensato attorno a un grande soggiorno. La cucina si apre o si nasconde con due pannelli scorrevoli in listelli di legno.', 'La libreria occupa un’intera parete, la luce corre nel controsoffitto e ogni bagno ha il suo decoro. All’ingresso, un pavimento a motivi che richiama le case milanesi di una volta.'],
    scheda: [['Bagni', 'Piastrelle decorate'], ['Vasca', 'Freestanding'], ['Arredi', 'Libreria a tutta parete'], ['Ingresso', 'Pavimento a motivi']],
    copertina: 'goldoni-vasca',
    foto: [['goldoni-vasca', 'Bagno con vasca freestanding e pavimento a motivi geometrici'], ['goldoni-doccia', 'Bagno con doccia rivestita in piastrelle decorate, tutte diverse'], ['goldoni-ingresso', 'Ingresso con pavimento a motivi e porte vetrate'], ['goldoni-libreria', 'Libreria a tutta parete in legno e laccato bianco'], ['goldoni-cucina', 'Cucina bianca con tavolo in legno e finestra sul verde']]
  }
]
// Prima e dopo: ogni voce diventa un confronto a tutto schermo nella pagina iniziale e nella pagina del progetto.
// L'effetto è massimo con due foto scattate dallo stesso punto.
export const primaDopo = [
  { progetto: 'casa-della-scala', prima: 'scala-cantiere', dopo: 'scala-salone', parole: ['In cantiere', 'Finita'], altPrima: 'Casa della Scala durante i lavori, con la boiserie appena montata e il pavimento protetto', altDopo: 'Casa della Scala finita, con boiserie, porte a filo e parquet a spina di pesce' }
]
export const altriCantieri = ['Appartamento a Parigi', 'Chalet a Crans-Montana', 'Via Beatrice d’Este, Milano', 'Via Popoli Uniti, Milano', 'Via Giacomo Boni, Milano', 'Zona Washington, Milano', 'Milano 3', 'Varigotti, Liguria']

// La frase grande della pagina iniziale
export const frase = 'Dal 1994 ristrutturiamo case a Milano insieme ad artigiani che ci affiancano da anni. Curiamo ogni particolare, dal progetto alla consegna.'

export const competenze = [
  { id: 'ristrutturazioni-complete', nome: 'Ristrutturazioni complete', breve: 'Case e appartamenti, dalla demolizione alla consegna.', testo: 'Ripensiamo la casa da cima a fondo: demolizioni, murature, impianti, pavimenti e finiture. Coordiniamo gli artigiani e il calendario, così tu parli con un solo interlocutore. Lavoriamo anche in uffici e studi professionali.', cose: ['Case e appartamenti', 'Uffici e studi professionali', 'Costruzioni e opere murarie'], progetto: 'casa-amaranto' },
  { id: 'finiture-di-pregio', nome: 'Finiture di pregio', breve: 'Boiserie, stucchi, parquet e marmi.', testo: 'È la parte che si vede ogni giorno, e che deve durare. Posiamo parquet a spina di pesce e a intarsio, montiamo boiserie con porte a filo, realizziamo stucchi, cornici e scale in marmo.', cose: ['Boiserie e porte a filo', 'Stucchi e cornici', 'Parquet a spina e intarsiato', 'Scale e rivestimenti in marmo'], progetto: 'casa-della-scala' },
  { id: 'bagni-e-cucine', nome: 'Bagni e cucine', breve: 'Gli ambienti più complessi, risolti nei dettagli.', testo: 'Rifacciamo bagni e cucine anche come intervento singolo. Dalla vasca alla doccia, dal vecchio pavimento a uno senza gradini, con impianti e rivestimenti pensati insieme.', cose: ['Rifacimento del bagno', 'Da vasca a doccia', 'Cucine a isola e a scomparsa'], progetto: 'via-goldoni-milano' },
  { id: 'progettazione-interni', nome: 'Progettazione d’interni', breve: 'Spazi, materiali e luce decisi prima di iniziare.', testo: 'Partiamo da come vivi la casa. Definiamo insieme spazi, materiali, colori e luci, e descriviamo le lavorazioni prima di aprire il cantiere.', cose: ['Distribuzione degli spazi', 'Scelta dei materiali', 'Arredi su misura e luce'] },
  { id: 'pratiche-e-detrazioni', nome: 'Pratiche e detrazioni', breve: 'Catasto, conformità e certificazioni: ce ne occupiamo noi.', testo: 'Seguiamo la burocrazia al posto tuo: documenti di progetto, pratiche catastali, verifiche di conformità e certificazione energetica. Ti indichiamo la strada più adatta per le detrazioni fiscali disponibili.', cose: ['Pratiche catastali', 'Verifiche di conformità', 'Certificazione energetica', 'Detrazioni fiscali'] },
  { id: 'consulenza-e-compravendita', nome: 'Consulenza e compravendita', breve: 'Un occhio esperto prima di comprare o vendere.', testo: 'Prima di comprare, vendere o iniziare i lavori conviene sapere com’è messa la casa. Diamo consulenze tecniche e ti aiutiamo nella compravendita e nelle pratiche notarili.', cose: ['Consulenze tecniche', 'Assistenza alla compravendita', 'Pratiche notarili'] }
]

export const passi = [
  ['Ci racconti la casa', 'Al telefono o con il modulo. Ti richiamiamo e fissiamo un sopralluogo.'],
  ['Progetto e preventivo', 'Descriviamo le lavorazioni e scegliamo insieme i materiali, prima di iniziare.'],
  ['Cantiere', 'Coordiniamo gli artigiani e ti affianchiamo in ogni decisione.'],
  ['Consegna', 'Controlliamo ogni dettaglio e ti consegniamo la casa finita.']
]

export const team = {
  persone: [], // esempio: { nome: 'Nome Cognome', ruolo: 'Titolare', foto: 'nome-foto' }
  valori: [
    ['Ti affianchiamo in ogni scelta', 'Dal progetto alla descrizione delle lavorazioni, fino alla consegna. Le decisioni si prendono insieme.'],
    ['Artigiani di fiducia', 'Collaboriamo da anni con le stesse persone: ci conosciamo, e in cantiere si vede.'],
    ['Attenti ai dettagli e ai tempi', 'Curiamo ogni particolare e rispettiamo il calendario concordato.']
  ]
}

export const domande = [
  ['Come chiedo un preventivo?', 'Compila il modulo o chiamaci. Indica un numero di telefono: ti richiamiamo per capire il lavoro e fissare un sopralluogo.'],
  ['Quanto costa ristrutturare una casa?', 'Dipende dalla metratura, dallo stato degli impianti e dai materiali che scegli. Per questo partiamo da un sopralluogo e prepariamo un preventivo con le lavorazioni descritte.'],
  ['Lavorate solo a Milano?', 'Siamo a Milano e lavoriamo soprattutto in città, ma abbiamo seguito case anche in Liguria, a Parigi e in Svizzera.'],
  ['Vi occupate anche delle pratiche?', 'Sì: pratiche catastali, verifiche di conformità, certificazione energetica e indicazioni sulle detrazioni fiscali.'],
  ['Fate anche lavori singoli, come un bagno?', 'Sì, rifacciamo anche un solo bagno o una sola cucina, con la stessa cura di una casa intera.']
]
