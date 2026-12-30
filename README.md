# Fantapolitica, open beta

Fantasy game sul Parlamento italiano: si compone una squadra di politici che fa punti in base ad atti ufficiali.

| Cartella | Contenuto | Stato |
|---|---|---|
| `motore/` | Regole, calcolo dei punti, lettura dei dati di Camera e Senato (Python) | Senato funzionante; Camera in attesa della fonte |
| `interfaccia/` | App web (React) dal prototipo, senza i componenti di Emergent | Si compila; senza backend non è ancora giocabile |

Backend e database vanno riscritti per Cloudflare. Fino ad allora il repository non pubblica nulla.

## Motore

```bash
cd motore
pip install -r requirements.txt
python -m pytest -q
python -m etl.giornata anagrafica --out dati
python -m etl.giornata giorno --data 2026-12-29 --out dati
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
- Lettore della Camera dall'archivio web delle votazioni: l'API ufficiale è chiusa per manutenzione, riapertura annunciata entro il 25 gennaio 2027. Le correzioni per la Camera sono provate solo con dati di esempio.
- Elenco dei ministri: arriva dalla stessa API della Camera. Finché è chiusa, i senatori al governo risultano semplici senatori.
- Atti della domenica e dati in ritardo: la chiusura della settimana va definita nel nuovo backend.
- Ritratti dei politici: esclusi in attesa della verifica legale. L'interfaccia mostra le iniziali.

Dati: Senato della Repubblica (CC BY 3.0), Camera dei deputati (CC BY-SA 4.0).
