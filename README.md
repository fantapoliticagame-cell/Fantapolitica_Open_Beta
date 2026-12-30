# Fantapolitica, open beta

Fantasy game sul Parlamento italiano: si compone una squadra di politici che fa punti in base ad atti ufficiali.

| Cartella | Contenuto | Stato |
|---|---|---|
| `motore/` | Regole, calcolo dei punti, lettura dei dati di Camera e Senato (Python) | Senato funzionante; Camera dall'archivio web, lenta |
| `interfaccia/` | App web (React) dal prototipo, senza i componenti di Emergent | Si compila; senza backend non è ancora giocabile |

Backend e database vanno riscritti per Cloudflare. Fino ad allora il repository non pubblica nulla.

## Motore

```bash
cd motore
pip install -r requirements.txt
python -m pytest -q
python -m etl.giornata anagrafica --out dati
python -m etl.giornata giorno --data 2026-12-29 --out dati
python -m simulazione.simula fatti.json simulazione/tabelle/prototipo.json   # formato dei file in simulazione/simula.py
```

## Interfaccia

```bash
cd interfaccia
npm ci
npm run typecheck && npm run build
npm run dev   # http://localhost:3000, le richieste /api vanno a :8001
```

## Correzioni rispetto al prototipo

- Camera: missioni e turni di presidenza non contano più come assenze.
- Una fonte che non risponde non cancella più i dati già salvati, né blocca l'anagrafica dell'altra Camera.
- Senato: il voto sul bilancio, le riforme costituzionali e le leggi definitive si riconoscono dai dati ufficiali dell'atto.
- I capigruppo del Senato arrivano dai dati ufficiali, non da un elenco a mano.
- Un gruppo che cambia nome non genera un cambio di gruppo.

## Da fare

- **I valori dei punti sono ancora quelli del prototipo** e favoriscono la maggioranza: vanno rivisti con una simulazione.
- Camera: finché `dati.camera.it/sparql` è chiuso (riapertura annunciata entro il 25 gennaio 2027) si legge l'archivio web, una pagina per votazione. Il sito rifiuta una parte delle richieste automatiche anche a ritmo lento: `--massimo` limita le votazioni ordinarie lette, quelle finali e di fiducia si leggono sempre. Qui emendamenti, ordini del giorno e cambi di gruppo non si attribuiscono.
- Elenco dei ministri: arriva dalla stessa API della Camera. Finché è chiusa, i senatori al governo risultano semplici senatori.
- Atti della domenica e dati in ritardo: la chiusura della settimana va definita nel nuovo backend.
- Ritratti dei politici: esclusi in attesa della verifica legale. L'interfaccia mostra le iniziali.

Dati: Senato della Repubblica (CC BY 3.0), Camera dei deputati (CC BY-SA 4.0).
