# Fantapolitica, open beta

Fantasy game sul Parlamento italiano: si compone una squadra di politici che fa punti in base ad atti ufficiali.

| Cartella | Contenuto | Stato |
|---|---|---|
| `motore/` | Regole, calcolo dei punti, lettura dei dati di Camera e Senato (Python) | Senato funzionante; Camera dall'archivio web, lenta |
| `interfaccia/` | App web (React) dal prototipo, senza i componenti di Emergent | Online in sola consultazione; il gioco si compila ma manca il backend |

Ogni modifica che arriva su `main` va online: Cloudflare compila `interfaccia/` e pubblica solo file statici (`wrangler.jsonc`). Backend e database vanno ancora riscritti.

## Motore

```bash
cd motore
pip install -r requirements.txt
python -m pytest -q
python -m etl.giornata anagrafica --out dati
python -m etl.giornata giorno --data 2026-12-29 --out dati
python -m simulazione.simula fatti.json simulazione/tabelle/prototipo.json   # formato dei file in simulazione/simula.py
```

### Aggiornare i dati del sito

```bash
cd motore
python pubblica.py --dal 2026-10-01 --al 2027-01-01 --tabella simulazione/tabelle/definitiva.json
```

Rilegge le giornate mancanti e gli ultimi sette giorni, poi riscrive `interfaccia/public/dati/`. Se il Senato non risponde si ferma e i dati pubblicati restano com'erano. Le giornate lette stanno in `motore/archivio/senato/`.

`motore/config/ruoli_senato.json` (senatori al governo) è scritto a mano: va aggiornato a ogni cambio di incarico. `motore/config/deputati.json` viene dal voto del 23 dicembre 2026.

Regole che non si vedono dai dati: una legge che torna in una Camera che l'aveva già approvata non dà altri punti; chi entra in carica durante la legislatura fa punti dal giorno dopo; gli interventi di chi presiede l'Aula (chi ha presieduto almeno una votazione nel periodo o nei 90 giorni prima) non si contano, perché la fonte non dice se parla da senatore.

## Interfaccia

```bash
cd interfaccia
npm ci
npm run typecheck && npm run build
npm run dev   # sito di consultazione; con VITE_MODO=gioco parte il gioco completo. http://localhost:3000, le richieste /api vanno a :8001
```

## Correzioni rispetto al prototipo

- Camera: missioni e turni di presidenza non contano più come assenze.
- Una fonte che non risponde non cancella più i dati già salvati, né blocca l'anagrafica dell'altra Camera.
- Senato: il voto sul bilancio, le riforme costituzionali e le leggi definitive si riconoscono dai dati ufficiali dell'atto.
- I capigruppo del Senato arrivano dai dati ufficiali, non da un elenco a mano.
- Un gruppo che cambia nome non genera un cambio di gruppo.

## Da fare

- I punti definitivi (`simulazione/tabelle/definitiva.json`, approvati il 2 gennaio 2027) valgono per il sito. Il motore del gioco usa ancora quelli del prototipo; mancano i punti dei ministri.
- Togliere `noindex` da `interfaccia/index.html` all'apertura al pubblico.
- Camera: finché `dati.camera.it/sparql` è chiuso (riapertura annunciata entro il 25 gennaio 2027) si legge l'archivio web, una pagina per votazione. Il sito rifiuta una parte delle richieste automatiche anche a ritmo lento: `--massimo` limita le votazioni ordinarie lette, quelle finali e di fiducia si leggono sempre. Qui emendamenti, ordini del giorno e cambi di gruppo non si attribuiscono.
- Elenco dei ministri: arriva dalla stessa API della Camera. Finché è chiusa, i senatori al governo risultano semplici senatori.
- Atti della domenica e dati in ritardo: la chiusura della settimana va definita nel nuovo backend.
- Ritratti dei politici: esclusi in attesa della verifica legale. L'interfaccia mostra le iniziali.

Dati: Senato della Repubblica (CC BY 3.0), Camera dei deputati (CC BY-SA 4.0).
