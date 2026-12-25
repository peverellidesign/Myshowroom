# Rapporto: algoritmi di morethere, prima e dopo

Ramo `claude/algoritmi-qualita` (solo locale, nessun push né deploy). Punto di partenza: tag `algo-baseline` = `f075a6a`, lo stesso commit oggi pubblicato.
Tutti i numeri sono **sintetici**: Node 22 in questo container, dati generati. Su dispositivo: **non misurato**. In uso reale: **non misurato** (vietato l'accesso a dati reali).

> **Difetto in produzione, da correggere subito.** La schermata Notifiche dell'app pubblicata va in un ciclo infinito di aggiornamenti quando in elenco c'è un evento in arrivo (compleanno, Natale, Capodanno entro 7 giorni). Quegli eventi hanno come orario «adesso», ricalcolato a ogni render, e ogni render spostava in avanti «visto fino a». Oggi Capodanno è entro 7 giorni, quindi chiunque abbia amici e apra le notifiche lo incontra. Trovato dai test end-to-end; corretto e testato in `1ef43b8` (A-E1), **non pubblicato**.

## 1. Sintesi

Le otto aree sono implementate con regole deterministiche in italiano: nessun modello AI, nessuna dipendenza nuova, nessun servizio esterno nuovo.

- **Da fare:** legge le chat come impegni (domande, promesse, appuntamenti) con stato, regola e ID stabile.
  - Una domanda si chiude solo con una risposta adatta.
  - Una promessa con più oggetti si chiude un oggetto alla volta.
  - Un appuntamento sa chi ha accettato, cosa è cambiato e cosa è stato annullato.
- **Privacy:**
  - dalla mappa esce solo la città;
  - da «Per te» esce solo un argomento ricavato dai link pubblici salvati, mai da note, nomi di amici o gusti.
- **Altre aree:**
  - la parola evidenziata è una posizione esatta nel testo;
  - «Perché ti interessa» non collega più cose diverse per un solo nome;
  - i regali capiscono le antipatie dette a parole;
  - le raccolte si astengono quando il caso è dubbio;
  - ricerca, ordine e notifiche sono funzioni pure, per account.
- **Prestazioni:** ad app aperta tutti i 15 percorsi misurati sono più veloci (da −15% a −89% di p95). Il più lento passa da 241 a 39 ms. La **prima apertura** a freddo invece è circa 2 volte più lenta: il motore legge tutta la conversazione, non solo la coda (vedi §5).

## 2. Tre esempi, prima e dopo

| ID | Situazione | Prima | Dopo |
|---|---|---|---|
| **T05** | Scrivi «Ti mando il contratto e il listino», poi mandi `contratto.pdf` | Nessuna promessa ricordata | Resta «manca: listino»; sparisce quando arriva il listino |
| **T09** | Il 25: «Cena domani alle 20», poi «Facciamo alle 21 invece» | Appuntamento il **25** alle 21: la correzione diventava un piano nuovo e perdeva il giorno | Il **26** alle 21: cambia solo l'ora, il giorno resta |
| **M06** | Tocchi un amico sulla mappa a Kyoto | `/api/suggest?city=X&kinds=restaurant&cues=sushi,vegan`: il profilo di gusto usciva dal telefono | `/api/suggest?city=X`: la scelta per gusto avviene sul telefono |

Altri esempi utili:
- **T17:** «31/02» non diventa più «Mer 3 mar».
- **W04:** «La Roma vince il derby» non si collega più alla guida dei musei di Roma.
- **G04:** dieci copie dello stesso post non decuplicano il peso.
- **R03:** un appartamento intero su booking.com è una casa vacanza, non un hotel.

## 3. Tabella dei risultati

**Scenari con ID** (`npm run bench:compare`: stessi input sulla versione di partenza e su quella nuova).

| Area | Metrica | Campione | Prima | Dopo | Diff |
|---|---|---|---|---|---|
| 1 Da fare | scenari superati | 41 (T01–T24, T-E1…E10, T-X1…X7) | 18 | 41 | +23 |
| 2 Perché ti interessa | scenari superati | 11 (W01–W08, W-X1…X3) | 5 | 11 | +6 |
| 3 Parola evidenziata | scenari superati | 18 (K01–K06, HK01–HK12) | 15 | 18 | +3 |
| 4 Per te | scenari superati | 8 (F01–F08) | 2 | 8 | +6 |
| 5 Mappa | scenari superati | 6 (M01–M06) | 4 | 6 | +2 |
| 6 Regali | scenari superati | 8 (G01–G08) | 3 | 8 | +5 |
| 7 Raccolte | scenari superati | 22 (R01–R06, HR01–HR16) | 17 | 22 | +5 |
| **Totale confronto** | scenari superati | 114 | **64** | **114** | +50 |
| 8 Ricerca, ordine, notifiche, anteprime | scenari superati | 11 (A01–A10, A-E1) | non misurabile (logica dentro App.jsx) | 11 | — |
| Trasversali | proprietà su semi casuali | X01–X04 × 200 semi | non misurato | 4/4 | — |
| Equivalenza delle ottimizzazioni | uscita identica al calcolo di riferimento | P01 (5.000 stringhe), P02, P03 (10 fusi, ogni minuto attorno ai cambi d'ora 2026–27) | — | 3/3 | — |

**Insieme congelato** (`node bench/quality.mjs`, scritto prima di cambiare le regole, mai usato per sviluppare).

| Area | Metrica | Campione | Prima | Dopo | Diff |
|---|---|---|---|---|---|
| Da fare | domande: precisione / richiamo / F1 | 30 conversazioni | 100% / 25% / 40% | 80% / 100% / 89% | F1 +49 pt |
| Da fare | promesse: precisione / richiamo / F1 | 30 | 40% / 67% / 50% | 100% / 100% / 100% | F1 +50 pt |
| Da fare | appuntamenti: precisione / richiamo / F1 | 30 | 88% / 88% / 88% | 100% / 100% / 100% | F1 +12 pt |
| Da fare | chiusure sbagliate (domande, promesse) | 30 | 4 | 0 | −4 |
| Da fare | appuntamenti dimenticati | 30 | 1 | 0 | −1 |
| Da fare | date esatte | 8 | 4 | 8 | +4 |
| Parola evidenziata | porzione esatta | 12 frasi | 10 | 12 | +2 |
| Raccolte | F1 macro per classe | 16 scoperte | 87% | 100% | +13 pt |
| Raccolte | astensioni corrette | 3 | 2 | 3 | +1 |

**Prestazioni, app aperta** (`node --expose-gc bench/run.mjs 30`: 30 esecuzioni, `gc()` prima di ognuna fuori dal tempo, uguale per prima e dopo). Valori in ms.

| Percorso | Carico | Prima med / p95 | Dopo med / p95 | Diff p95 |
|---|---|---|---|---|
| home | 100 / 1k / 10k | 0,75 / 1,16 · 5,16 / 6,68 · 50,1 / 54,3 | 0,63 / 0,85 · 4,27 / 5,23 · 40,3 / 46,3 | −27% · −22% · −15% |
| nuovo messaggio | 100 / 1k / 10k | 0,15 / 0,25 · 0,38 / 0,73 · 2,92 / 4,35 | 0,14 / 0,19 · 0,21 / 0,27 · 1,00 / 1,45 | −25% · −63% · −67% |
| **modifica di una scoperta** (il più lento) | 100 / 1k / 10k | 1,88 / 2,56 · 16,1 / 21,8 · **156,7 / 241,4** | 0,40 / 0,77 · 2,33 / 2,84 · **27,2 / 38,7** | −70% · −87% · **−84%** |
| ricerca mentre scrivi | 100 / 1k / 10k | 1,25 / 1,60 · 10,9 / 11,5 · 103,1 / 108,4 | 0,17 / 0,27 · 0,84 / 0,92 · 12,2 / 18,8 | −83% · −92% · −83% |
| riapertura | 100 / 1k / 10k | 0,11 / 0,19 · 0,39 / 0,59 · 3,85 / 4,63 | 0,01 / 0,02 · 0,06 / 0,09 · 1,19 / 1,48 | −89% · −85% · −68% |

**Prestazioni, prima apertura a freddo** (`node bench/cold.mjs 30`: un processo nuovo per ogni esecuzione, niente JIT caldo e nessuna cache). La memoria è l'heap usato durante il calcolo (mediana).

| Carico | Prima med / p95 | Dopo med / p95 | Diff p95 | Memoria prima → dopo |
|---|---|---|---|---|
| 100 | 11,7 / 13,3 | 24,6 / 27,3 | +105% | 0,9 → 1,8 MB |
| 1k | 21,1 / 24,4 | 42,4 / 48,3 | +98% | 2,5 → 6,2 MB |
| 10k | 80,7 / 115,9 | 192,2 / 241,3 | +108% | 2,4 → 27,1 MB |

## 4. File modificati e comandi

**Codice** (diff completo: `git diff algo-baseline -- morethere`):
- `src/lib/todo.js`: motore degli impegni, memo per chat, letture per testo.
- `src/lib/text.js` *(nuovo)*: `analyse`, `clauses`, `fold`.
- `src/lib/civil.js` *(nuovo)*: date nel fuso.
- `src/lib/places.js` *(nuovo)*: gusti, quote, scelta dei posti sul telefono.
- `src/lib/library.js` *(nuovo)*: ricerca, ordine, notifiche, dati per account.
- `src/lib/foryou.js`, `keyword.js`, `why.js`, `judge.js`, `gifts.js`, `groups.js`.
- `src/lib/api.js`: `suggestPlaces(city)`.
- `preview.mjs`: candidati per città, `guardHop`, `pageHtml`.
- `src/App.jsx`: collegamenti, spunte e dati per account, ciclo delle notifiche.

**Test:**
- `tests/scenarios/*` (nuovi): harness, casi per area, X01–X04, P01–P03, preview-wiring.
- `tests/fixtures/holdout/*` (insieme congelato).
- Adattati: `tests/foryou.test.mjs`, `tests/todo.test.mjs`, `tests/e2e.test.mjs`.

**Misure:** `bench/baseline/` (copia della versione di partenza), `bench/compare.mjs`, `bench/run.mjs`, `bench/cold.mjs`, `bench/quality.mjs`.

**Documenti:** `docs/algoritmi.md` (aggiornato), `docs/registro-algoritmi.md`, questo file.

**Comandi eseguiti, tutti verdi:**

```
TZ=Europe/Rome npm run -s test:unit                 # 164 pass, 0 fail (anche con TZ=America/New_York)
TZ=Europe/Rome node --test tests/why.test.mjs tests/judge.test.mjs tests/interests.test.mjs tests/preview.test.mjs tests/digest.test.mjs   # 31 pass
npm run test:authz                                  # 77 pass (database locale)
npm run test:e2e                                    # 27 pass (browser + database locale)
TZ=Europe/Rome node bench/compare.mjs all           # 64/114 → 114/114
TZ=Europe/Rome node bench/quality.mjs
TZ=Europe/Rome node --expose-gc bench/run.mjs 30
TZ=Europe/Rome node bench/cold.mjs 30
npx vite build                                      # ok
```

## 5. ID falliti e rischi residui

- **Scenari falliti: nessuno.** Su 114 scenari di confronto, 11 di area 8, X01–X04, P01–P03, 164 test unitari, 77 di integrazione e 27 end-to-end, nessuno fallisce.
- **H27** (insieme congelato), «Domenica brunch alle 11?» → «Forse»: la domanda resta aperta e l'insieme si aspetta che si chiuda. È l'unico errore sull'insieme (domande: precisione 80%). Non corretto, per non adattare il codice all'insieme di verifica.
- **Prima apertura più lenta, circa 2 volte** (§3). Il vecchio codice leggeva solo gli ultimi messaggi, e per questo sbagliava T01–T24; il nuovo li legge tutti una volta. Con 100 elementi sono +13 ms una volta per sessione, con 10k +111 ms. Indagato con profilo:
  - circa 40 ms di garbage collector;
  - circa 50 ms di lettura dei nomi propri per «Per te»;
  - il primo uso di `Intl` (11–15 ms, che l'app paga comunque appena mostra una data);
  - la compilazione a freddo.

  Le cache che rendono veloci i render successivi trattengono circa 6 MB per 10k messaggi e 8 MB per 10k scoperte.
- **Comportamenti cambiati di proposito**, con test di compatibilità o via di ritorno:
  - un «grazie» non chiude più una promessa: opzione `legacyThanks: true`;
  - le note senza link non generano argomenti per «Per te» (privacy);
  - il server dei posti ignora `kinds` e `cues`;
  - le spunte vecchie restano valide (T-E10).
- **Non misurato:** prestazioni su iPhone e iPad, qualità sulle chat reali, effetto sull'uso. Prima della pubblicazione serve una prova sul telefono, soprattutto per la prima apertura.
- **Solo italiano:** l'ironia e le negazioni lontane dal verbo restano fuori.

## 6. Ripristino mirato

Ogni area è in un commit a sé (`git log --oneline algo-baseline..claude/algoritmi-qualita`):

| Commit | Contenuto |
|---|---|
| `5b05b5a` | insieme congelato |
| `06ba81c` | Da fare |
| `8244a31` | mappa e Per te |
| `4d01f44` | parole chiave, perché, regali, raccolte |
| `28a7ebc` | area 8 e verifiche trasversali |
| `1ef43b8` | difetti trovati dai test end-to-end |
| `da4b53c` | prestazioni |

- **Tutto:** non fondere il ramo; oppure `git checkout algo-baseline -- morethere/src morethere/preview.mjs`.
- **Solo le prestazioni:** `git revert da4b53c`. I risultati restano identici (P01–P03); tornano i tempi della tabella precedente.
- **Solo un'area:** riporta i suoi file alla versione di partenza, per esempio `git checkout algo-baseline -- morethere/src/lib/groups.js` per le raccolte.
  - Da fare: anche `todo.js`, `text.js`, `civil.js` e le righe di `todos()` in `App.jsx`.
  - Mappa: `places.js`, `api.js` (`suggestPlaces`), `cityCandidates` / `handleSuggest` in `preview.mjs`, `fetchFor` in `App.jsx`.

  Poi `npm run test:unit` e `npm run bench:compare`: gli scenari di quell'area tornano ai valori «prima».
- **Il vecchio «grazie»** senza toccare il codice: `analyzeChat(tl, me, { legacyThanks: true })`.
- **Solo la correzione delle notifiche**, da portare subito in produzione: le 3 righe di `1ef43b8` in `src/App.jsx` più `latestSeenable` in `src/lib/library.js`.
