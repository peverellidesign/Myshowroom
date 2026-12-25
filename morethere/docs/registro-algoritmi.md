# Registro del lavoro sugli algoritmi

Ramo: `claude/algoritmi-qualita` (solo locale). Punto di partenza: tag `algo-baseline` (copia in `bench/baseline/`).
Nessun deploy, push, accesso a dati reali o migrazione.

## Moduli verificati

| Area | Modulo | Scenari (prima → dopo) | Stato |
|---|---|---|---|
| 1 Da fare | `src/lib/todo.js`, `text.js`, `civil.js` | T01–T24, T-E1…E10, T-X1…X7: 18 → 41 / 41 | verificato |
| 2 Perché ti interessa | `why.js`, `judge.js` | W01–W08, W-X1…X3: 5 → 11 / 11 | verificato |
| 3 Parola evidenziata | `keyword.js` | K01–K06, HK01–HK12, K-X: 15 → 18 / 18 | verificato |
| 4 Per te | `foryou.js`, `preview.mjs` | F01–F08: 2 → 8 / 8 | verificato |
| 5 Mappa | `places.js`, `preview.mjs`, `api.js` | M01–M06: 4 → 6 / 6 | verificato |
| 6 Regali | `gifts.js` | G01–G08: 3 → 8 / 8 | verificato |
| 7 Raccolte | `groups.js` | R01–R06, HR01–HR16: 17 → 22 / 22 | verificato |
| 8 Ricerca, ordine, notifiche, anteprime | `library.js`, `preview.mjs` | A01–A10: 10 / 10 | verificato |
| Trasversali | tutti | X01–X04 (200 semi ciascuno) | verificato |
| Equivalenza ottimizzazioni | `text.js`, `foryou.js`, `civil.js` | P01–P03 | verificato |
| Integrazione | database locale, browser | 77 (`test:authz`) + 27 (`test:e2e`) | verificato |

## Difetti trovati dalle verifiche generative (X01–X04), corretti

- Doppio spazio («alle  10») perdeva l'ora.
- «??» da solo diventava una domanda vuota.
- «Salta il tennis» annullava il caffè.
- Il memo per chat poteva confondere due timeline con la stessa coda: ora l'impronta copre ogni messaggio.
- Testi non stringa facevano cadere `facetsOf`.

## Difetti trovati dai test end-to-end, corretti (`1ef43b8`)

- `pageHtml` (riassunti «In breve») chiamava una funzione rinominata durante il lavoro sull'area 8. Ora c'è un test puro (`tests/scenarios/preview-wiring.test.mjs`) che lo intercetta senza browser.
- **Già presente nella versione pubblicata:** con un evento in arrivo in elenco (compleanno, Capodanno entro 7 giorni), la schermata Notifiche si aggiornava all'infinito. L'evento ha come orario «adesso», ricalcolato a ogni render, e spostava «visto fino a». Corretto con `latestSeenable` (test A-E1). **Da portare in produzione.**
- Tre test end-to-end verificavano il vecchio comportamento: gusti inviati al server, argomenti ricavati dalle note senza link. Ora verificano la regola nuova.

## Aperti

- **H27** (insieme congelato): «Domenica brunch alle 11?» → «Forse». La domanda resta aperta: il «forse» viene preso come risposta al piano, non alla domanda. È una scelta difendibile (non c'è una risposta vera), ma l'insieme congelato si aspetta che si chiuda. Non corretto, per non adattare il codice all'insieme di verifica.
- **Prima apertura a freddo** circa 2 volte più lenta (100 elementi: +13 ms; 10k: +111 ms), una volta per sessione. Ad app aperta tutti i percorsi sono più veloci (vedi `docs/rapporto-algoritmi.md`).
- Nessuna misura su dispositivo reale: i numeri sono sintetici (Node, stessa macchina).

## Prossimo comando

```
TZ=Europe/Rome npm run -s test:unit && TZ=Europe/Rome node bench/quality.mjs && TZ=Europe/Rome node --expose-gc bench/run.mjs 30
```
