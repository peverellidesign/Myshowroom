# Gli algoritmi di morethere

Scheda tecnica di tutti gli algoritmi dell'app: per spiegarli a un altro assistente o a uno sviluppatore e migliorarli.

**Regole comuni**
- Nessuna AI: sono tutte regole scritte da noi, cioè liste di parole, espressioni regolari e punteggi pesati.
- **Testo normalizzato:** prima di ogni confronto il testo passa in minuscolo, senza accenti (NFD, segni diacritici rimossi), e spesso con la punteggiatura ridotta a spazi. È la funzione `fold()`.
- **Dove girano:** quasi tutti nel telefono (file in `src/lib/`), solo sui dati dell'utente. Quelli che usano internet girano sul server (`preview.mjs`), che riceve solo l'argomento o la città, mai i contenuti dell'utente.
- **Test:** ogni algoritmo puro ha test automatici in `tests/*.test.mjs`. Comando: `npm run test:unit`.

---

## 1. «Da fare» nelle chat — `src/lib/todo.js` (+ `todos()` in `src/App.jsx`)

**Scopo:** dalle conversazioni, l'elenco delle cose che l'utente deve fare.

**Dati in ingresso:** la timeline di ogni chat, cioè messaggi, scoperte inviate e richieste di consiglio, ordinate per data. Ogni elemento ha la forma `{kind, from, at, m:{body, media_path, file_path}}`.

**Tipi di promemoria e priorità** (numero più alto = più in alto nella lista):

| Tipo | Quando compare | Priorità | Quando sparisce |
|---|---|---|---|
| Richiesta di consiglio | un amico ha chiesto un consiglio a cui non hai risposto | 5 | quando rispondi |
| Domanda aperta | dopo il tuo ultimo messaggio, l'amico ha fatto una domanda | 4 (+0,5 se non letta) | quando scrivi qualsiasi cosa |
| Appuntamento oggi/domani | piano con data entro 36 ore | 4,2 | finita la giornata o 3 h dopo l'ora fissata |
| Gruppo: domanda | ultimo messaggio di un gruppo non letto ed è una domanda | 3,8 | quando leggi |
| Promessa tua | hai scritto «ti mando…», «ti faccio sapere»… | 3,6 | quando la mantieni (vedi sotto) |
| Appuntamento più lontano | piano con data futura | 3,5 | come sopra |
| Scoperte ricevute | scoperte mandate dall'amico e non aperte | 3,2 | quando le apri |
| Messaggio nuovo | messaggi non letti senza domande | 3 | quando leggi |
| Gruppo: messaggio | ultimo messaggio di un gruppo non letto | 2,5 | quando leggi |
| Amico in viaggio | un amico «sta andando» in una città entro 14 giorni | 2 | quando torna |

**Regole di riconoscimento**

- **Domanda** (`isQuestion`):
  - un `?` nel testo, *esclusi i link*: gli URL vengono tolti prima del controllo;
  - oppure una di queste frasi: «fammi sapere», «che ne dici», «ci stai», «ti va», «confermi», «mi dici», «puoi dirmi»…
  - La domanda resta aperta finché l'utente non scrive qualcosa (`openQuestion` / `sinceMyLast`).
- **Piano / appuntamento** (`isPlan`):
  - serve un'espressione di tempo (`WHEN_RE`): oggi, stasera, domani, dopodomani, giorni della settimana, weekend, «alle 8», «alle otto», «12/1», «3 gennaio»;
  - e in più un orario o una data precisi (`EXACT_RE`), oppure una parola da incontro (`MEET_RE`): cena, aperitivo, cinema, ci vediamo, prenoto, riunione…
  - Esempio: «oggi sono stanco» non è un piano.
- **Quando** (`whenOf`): ricava la data reale partendo dal momento in cui è stato scritto il messaggio.
  - La data si cerca in quest'ordine: dd/mm → «3 gennaio» (anno successivo se è già passata da più di 30 giorni) → dopodomani → domani → oggi/stasera → giorno della settimana (lo stesso giorno = la settimana dopo) → weekend (sabato).
  - L'ora può essere «alle 21:30», «20.30», «alle 8» o «alle otto».
  - Un'ora da 1 a 7 diventa pomeriggio o sera (+12); un'ora da 8 a 11 diventa sera se c'è una parola serale (cena, aperitivo, cinema, stasera…), a meno che non ci sia scritto «di mattina».
  - Un'ora senza giorno è la prossima volta che quell'ora arriva: «alle otto» scritto alle 14 vuol dire le 20.
- **Etichetta** (`whenLabel`): «Oggi alle 20:00», «Domani», «Sab 28 dic alle 21:00».
- **Piano attivo** (`latestPlan`): il piano più recente che rispetta tutte queste condizioni:
  - è stato scritto negli ultimi 30 giorni;
  - non è stato annullato dopo («salta», «annulliamo», «rimandiamo», «non riesco», «un'altra volta», «spostiamo»…);
  - non è già passato.
  - Se il piano non ha una data leggibile, resta 4 giorni.
- **Promessa** (`openPromise`): un tuo messaggio con «ti mando», «te lo giro», «ti faccio sapere», «prenoto io», «ci penso io», «me ne occupo»… Sparisce se dopo:
  - mandi un link, una foto, un file o una scoperta;
  - oppure l'amico risponde «grazie», «perfetto», «ricevuto»;
  - oppure passano 3 giorni.
- **Raggruppamento** (`groupTodos`):
  - una riga per persona o gruppo: vince la cosa più urgente e le altre diventano «+N»;
  - le cose spuntate restano nascoste finché quel promemoria non cambia (firma = data del messaggio);
  - dopo 10 giorni tutto scade, tranne gli elementi `keep` (consigli, viaggi, appuntamenti).

**Limiti noti / da migliorare**
- Le frasi indirette («vediamo come va», «sentiamoci in settimana») non vengono capite.
- Ironia e negazioni complesse non vengono capite.
- Riconosce solo l'italiano.
- Non sa *chi* ha accettato un piano.

---

## 2. «Perché ti interessa» — `src/lib/why.js`, `src/lib/judge.js`, `src/lib/interests.js`

**Scopo:** sotto ogni scoperta, una spiegazione concreta del suo valore per l'utente.

### a) Segnali personali (`buildWhy`, `explainWhy`)

**Estrazione dei termini:**
- **nomi propri** (`namesIn`): parole con l'iniziale maiuscola; un titolo tutto in maiuscolo viene ignorato perché è «urlato»;
- **parole lunghe** (`termsIn`): almeno 6 lettere, con singolare e plurale uniti e una lista di parole vuote (STOP) esclusa.

**Segnali e punteggi:**

| Segnale | Punti |
|---|---|
| L'avevi già salvato (duplicato) | 15 |
| Utile per una tua richiesta di consiglio aperta | 12 |
| Si collega a scoperte precedenti con gli stessi termini (3 o più = «aggiorna quello che sai su X») | 6 + numero di scoperte collegate |
| Potresti aggiungerlo a uno spazio condiviso | 7 |
| Un amico ti aveva mandato qualcosa di simile | 6 |

Le due frasi con il punteggio più alto vengono mostrate. Le frasi generiche («ti piace la tecnologia», «da guardare») sono vietate: un filtro le scarta (`concreteWhy`).

### b) Giudizio sui fatti (`judge`)
- **Segnali positivi** (UP): record, attese superate, conti in crescita, IPO, accordi, premi, serie positive, lanci.
- **Segnali negativi** (DOWN): perdite, dimissioni, indagini…
- Contano solo le frasi che parlano del soggetto della scoperta: in «IPO record di Anthropic mentre Nvidia scende», il record vale per Anthropic e non per Nvidia.
- **Contesto:** la prima frase della voce di Wikipedia sull'argomento (`/api/context` sul server, salvata per 24 h).
- **Luoghi, eventi, prodotti e ricette:** il giudizio viene dai loro dati (indirizzo, prezzi, date).

### c) Temi (`interests.js`)
- I temi sono 9 (Economia, Tecnologia, Sport, Design, Viaggi, Cibo, Arte e cultura, Moda, Attualità), più Foto e Note per le tue foto e note. Ognuno ha le sue radici di parola.
- Una scoperta appartiene al tema con più corrispondenze tra titolo, punti chiave e campo Wikipedia.
- **I tuoi interessi** sono i temi che salvi di più, più quelli scritti nel profilo. Il motivo «ti interessa perché…» compare solo quando tema e interesse coincidono.
- **La fonte** (Instagram, TikTok, foto tua…) serve per i filtri.

### d) Collegati (`relatedItems`)
Sono le altre tue scoperte sullo stesso soggetto:
- prima quelle che condividono gli stessi nomi propri;
- nessuna copia identica;
- non conta un nome uguale in un contesto diverso.

---

## 3. «In breve»: parola evidenziata — `src/lib/keyword.js`

**Scopo:** in ogni punto elenco, la parola chiave in grassetto con l'evidenziatore giallo.

**Ordine di scelta:**
1. un numero: cifre, percentuali, voti, anni, date (anche «March 3, 2025»);
2. altrimenti un nome proprio all'interno della frase;
3. altrimenti il valore di un fatto «Etichetta: valore»;
4. altrimenti la parola significativa più lunga.

**Non si evidenziano:** gli hashtag. Le statistiche di Instagram («176 likes, 12 comments») diventano una riga di dettagli a parte.

---

## 4. «Per te»: il carosello della home — `src/lib/foryou.js` + `handleForYou` in `preview.mjs`

**Scopo:** suggerimenti nuovi ogni giorno, presi da internet, sui temi che l'utente salva.

**Argomenti dell'utente** (`topicsOf`, sul telefono):
- **soggetti** (`subjectsOf`): nomi propri (anche di più parole) e hashtag;
  - esclusi: parole vuote, mesi, e nomi comuni a inizio frase («Sport», «Hotel», «Ricetta»…);
  - di un nome di più parole, anche la prima parola (se ha almeno 4 lettere) conta da sola;
- **peso** di ogni scoperta: 1 / (1 + età in giorni / 30), quindi le recenti contano di più;
- **soglia:** un soggetto deve comparire in almeno 2 scoperte;
- **doppioni:** «Rolex» e «Rolex Daytona» si uniscono;
- **risultato:** i 4 argomenti più forti.

**Città:** dove l'utente ha detto di essere o di andare («Dove sei? Dove vai?»).

**Sul server** (riceve solo argomenti e città):
- **Notizie del giorno** (`newsToday`): Google News RSS con `"argomento" when:1d`. Tiene solo le notizie delle ultime 30 ore; salvate per 2 h.
- **Posti tipici** (`gemsIn` + `gemScore`): ristoranti entro 4 km dal centro della città, da OpenStreetMap (Overpass); salvati per 24 h. Punteggio:
  - catene, marchi e fast food: −99 (esclusi);
  - nome tipico (osteria, trattoria, bottega, cantina…): +3;
  - cucina regionale o del territorio: +2,5;
  - sito web: +0,6;
  - presenza su Wikidata o Wikipedia: −2,5 (troppo famosi);
  - attrazione turistica: −1,5;
  - si tengono solo i posti sopra 1,5.
- **Composizione:** prima un posto, poi notizie e posti alternati, al massimo 14 schede. Niente Wikipedia.

**Sul telefono:**
- si scartano le schede già salvate, quelle scartate con «Non mi interessa» e i titoli già presenti;
- **cache:** 1 giorno per ogni combinazione di argomenti e città.

---

## 5. Posti consigliati nelle storie della mappa — `tasteOf` in `src/App.jsx` + `suggestPlaces` in `preview.mjs`

**Scopo:** tocchi un amico sulla mappa e vedi posti nella sua città, scelti in base ai gusti tuoi (o suoi).

**Gusti** (`tasteOf`):
- **tipi di posto** (TASTE): ristorante, caffè, bar, dolci, musei, panorami, natura, librerie, mercati, luoghi storici, design, hotel;
- **gusti specifici** (CUES): sushi, ramen, pizza, pesce, vegano, caffè specialty, brunch, vino, cocktail, birra artigianale, gelato, rooftop, arte, storia, vintage;
- vengono cercati nelle parole delle scoperte salvate;
- **peso:** le scoperte recenti contano di più (1 + max(0, 1 − posizione/60)), quelle segnate «Provata» ×1,3;
- **risultato:** i primi 4 tipi e i primi 5 gusti specifici, con una tua scoperta come esempio per ciascuno.

**Ricerca** (server, OpenStreetMap entro 6 km). Punteggio di ogni posto:
- Wikidata: +3; Wikipedia: +1; sito web: +1; orari: +0,3; foto: +0,4;
- catena o marchio: −3;
- vicinanza al centro: fino a +1,2;
- ogni gusto specifico che corrisponde: +2,5;
- esclusi i posti chiusi o dismessi;
- se i risultati sono meno di 4, si aggiungono quelli di Nominatim.

**Scelta:**
- 9 posti, divisi tra i tipi in proporzione 4-3-2-1 (il tipo preferito ne ha di più);
- mai due posti a meno di 90 m l'uno dall'altro;
- l'ordine alterna i tipi;
- cache di 24 h.

**Spiegazione:** «Ami il sushi, come «Sushi B»», oppure «Ti piacciono i panorami».

---

## 6. Idee regalo — `src/lib/gifts.js`

**Scopo:** per un compleanno o per Natale, idee regalo adatte a ogni amico.

1. **Sfaccettature** (`facetsOf`): da ogni segnale sull'amico estrae luoghi, cucine, passioni e temi. Le parole deboli («tipico», «torta») contano solo se il resto del testo conferma l'ambito.
2. **Profilo** (`buildProfile`):
   - forza del segnale: richiesta di consiglio 4, desiderio 3,5, reazione 3, condivisione 2, profilo 1,5;
   - moltiplicatore delle reazioni: adoro 1, ci vado 1,1, prova 1, fame 0,9, mah −0,4, no −1,2;
   - decadimento: dimezzamento ogni 150 giorni, tranne un viaggio richiesto da meno di 60 giorni;
   - convergenza: se più segnali diversi indicano la stessa cosa, +35% per ogni segnale in più (fino a 3);
   - pesi normalizzati da 0 a 1.
3. **Catalogo:** concetti di regalo scritti da noi, legati a una o due sfaccettature. Le coppie insolite (la città in cui va + la cucina che ama) valgono di più, ma solo se entrambe sono davvero nel profilo. Anche le tue scoperte possono diventare idee, se toccano due sue sfaccettature.
4. **Scelta:** le idee vengono ordinate per punteggio e scelte una alla volta. Un'idea che ripete una sfaccettatura già usata perde peso, così la lista resta varia. Ogni idea porta con sé la prova («ha chiesto consigli su Lisbona»).

---

## 7. Raccolte suggerite — `src/lib/groups.js`

**Scopo:** capire che tipo di cosa è una scoperta, per proporre la raccolta giusta.
- **Gruppi:** Hotel, Case vacanza, Ristoranti, Bar e caffè, Ricette, Musei e mostre, Spiagge, Libri, Film e serie, Musica, Arredamento, Abbigliamento, Allenamento. Ognuno ha le sue parole chiave e i siti che contengono solo quel tipo (booking.com = Hotel).
- **Funzioni:** `groupOf` decide il gruppo; `suggestGroup` propone di raccogliere 2 o più scoperte simili non ancora in una raccolta.

---

## 8. Altri meccanismi
- **Ordina** (filtri): il mio ordine, più recenti, meno recenti, A–Z.
- **Combina raccolte:** le raccolte scelte nei filtri vengono mostrate in sequenza, nell'ordine di selezione. Serve a pianificare in fila: Idee → Alberghi → Ristoranti.
- **Ricerca:** testo normalizzato (minuscolo, senza accenti) su titolo, note, raccolta e fonte.
- **Notifiche:** quando apri una notifica, viene segnata come letta e il pallino rosso non torna.
- **Anteprima dei link** (`parsePreview`): titolo, immagine e descrizione presi da Open Graph / meta tag. Il server rifiuta gli indirizzi privati (protezione SSRF).

---

## Come chiedere miglioramenti

Per ogni algoritmo conviene dare all'altro assistente:
1. il codice del file (es. `src/lib/todo.js`);
2. i test (es. `tests/todo.test.mjs`);
3. esempi reali (senza dati personali) di frasi gestite male e del risultato atteso.

Vincoli da ricordare:
- niente AI esterna;
- funzioni pure e testabili;
- testo in italiano;
- nessun dato personale inviato a servizi esterni (solo argomento o città).
