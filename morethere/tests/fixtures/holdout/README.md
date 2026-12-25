# Insieme di valutazione congelato

Scritto **prima** di modificare regole e pesi (commit «holdout: frozen evaluation set»).
Non si usa per sviluppare: gli scenari del prompt (T01…X04) servono a quello.
Se un giorno servisse per correggere il codice, va dichiarato e sostituito con un insieme nuovo.

- `todo.json` — conversazioni intere, con gli impegni che devono restare aperti alla consultazione.
  Orario: Europe/Rome. Ogni messaggio è 1 minuto dopo il precedente, la consultazione 5 minuti dopo l'ultimo.
  `open`: tipi attesi (`question`, `promise`, `plan`); `when`: data e ora locali attese per il piano (null = piano senza data valida).
- `keyword.json` — frase → testo esatto da evidenziare (null = nessuna evidenziazione).
- `groups.json` — scoperta → raccolta attesa (null = astensione).
