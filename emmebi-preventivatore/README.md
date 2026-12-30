# Preventivatore Emmebi

Pagina statica con la grafica del sito Emmebi. Pubblicata come artifact privato su Claude, che le dà lettura delle piante, archivio condiviso e salvataggio dei file. Aperta altrove funziona lo stesso, ma senza Claude e con i dati solo su quel dispositivo.

- `voci.js`: voci di partenza, regole delle quantità, appartamento di esempio. Nessun prezzo: il repository è pubblico, i prezzi stanno nell'archivio della pagina.
- `motore.js`: conti, archivio, lettura dei file, richieste a Claude, PDF ed Excel
- `app.js`: le viste e i gesti
- `lib/`: jsPDF 2.5.2, pdf.js 3.11.174, SheetJS 0.18.5, mammoth 1.8.0

Le pareti sono contate vuoto per pieno. Per provarlo: `python3 -m http.server` in questa cartella.

## Su Railway

`server.mjs` lo rende indipendente da Claude.ai: accesso con password, archivio e piante su volume, lettura con la chiave API dell'azienda. `ponte.js` si carica solo lì.

Variabili: `PASSWORD` (almeno 12 caratteri), `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`. Senza le ultime due tutto funziona tranne la lettura con Claude. Mai nel codice.
