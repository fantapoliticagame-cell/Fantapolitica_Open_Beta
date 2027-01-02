"""Genera i file che il sito legge: punti, classifica e schede dei senatori, elenco dei deputati.

Uso (da motore/):
    python pubblica.py --dal 2026-10-01 --al 2027-01-01 --tabella simulazione/tabelle/definitiva.json

Le giornate lette restano in archivio/senato: si rileggono solo quelle mancanti, incomplete o degli ultimi 7 giorni.
Se la fonte non risponde il comando si ferma senza toccare i file già pubblicati.
"""

import argparse
import asyncio
import collections
import json
from datetime import date, timedelta
from pathlib import Path

from etl import opendata as O
from etl import senato_fatti as S
from simulazione.simula import dettaglio

QUI = Path(__file__).parent
ARCHIVIO = QUI / "archivio" / "senato"
USCITA = QUI.parent / "interfaccia" / "public" / "dati"
RILEGGI = 7  # giorni entro cui la fonte può correggere i dati


def scrivi(path: Path, dati) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(dati, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp.replace(path)


async def raccogli(da: date, a: date) -> tuple[list[dict], list[dict], list[dict]]:
    giorni = []
    for d in await S.giorni_aula(da, a):
        f = ARCHIVIO / f"{d}.json"
        g = json.loads(f.read_text(encoding="utf-8")) if f.exists() else None
        if not g or not g["completo"] or date.fromisoformat(d) > a - timedelta(days=RILEGGI):
            g = await S.voti_giorno(d)
            scrivi(f, g)
        giorni.append(g)
    return giorni, await S.atti_periodo(da, a), await O.fetch_senators()


def lunedi(d: str) -> str:
    x = date.fromisoformat(d)
    return (x - timedelta(days=x.weekday())).isoformat()


def componi(giorni: list[dict], atti: list[dict], senatori: list[dict], ruoli: dict, tabella: dict, da: date, a: date) -> tuple[dict, dict[str, dict]]:
    """(indice, {id: scheda}). Le giornate senza i nomi dei votanti restano fuori: varrebbero come assenze."""
    giorni = [g for g in giorni if g["completo"]]
    chi, fuori = {}, {}
    inizio = {f"sen-{s['senato_id']}": s.get("start") for s in senatori}
    for s in senatori:
        i = f"sen-{s['senato_id']}"
        motivo = ("Presidente del Senato: di norma non vota" if i in ruoli["presidente_senato"] else "Membro del Governo" if i in ruoli["governo"]
                  else "Senatore a vita" if "vita" in (s["constituency"] or "").lower() else None)
        base = {"id": i, "nome": s["first_name"], "cognome": s["last_name"], "gruppo": s["party_group"] or "Senza gruppo", "regione": s["constituency"],
                "capogruppo": bool(s["is_group_leader"]), "url": f"https://dati.senato.it/senatore/{s['senato_id']}.html"}
        (fuori if motivo else chi)[i] = {**base, **({"fuori": motivo} if motivo else {})}
    righe = S.righe(giorni, atti, {i: {"camera": "SENATO", "inizio": inizio.get(i) or ""} for i in chi})
    fatto_di = {v["fatto"]: v["voce"] for v in tabella["voci"] if "fatto" in v}
    prove = collections.defaultdict(list)
    for x in [p for g in giorni for p in g["prove"]] + atti:
        if x["fatto"] in fatto_di:
            prove[x["id"], fatto_di[x["fatto"]], x["data"]].append({"titolo": x["titolo"], "url": x["url"], **({"nota": x["nota"]} if x.get("nota") else {})})
    presenze = {(r["id"], r["data"]): r["fatti"] for r in righe}
    righe_punti = collections.defaultdict(list)
    for d in dettaglio(righe, tabella):
        if d["punti"] or prove.get((d["id"], d["voce"], d["data"])):
            f = presenze[d["id"], d["data"]]
            extra = {"presenti": f.get("presenti", 0), "votazioni": f.get("validi", 0)} if d["voce"] not in fatto_di.values() else {}
            righe_punti[d["id"]].append({"data": d["data"], "voce": d["voce"], "punti": d["punti"], "atti": prove.get((d["id"], d["voce"], d["data"]), []), **extra})
    # tutte le settimane, anche senza sedute: la media settimanale divide sempre per 7
    primo = date.fromisoformat(lunedi(da.isoformat()))
    settimane = [(primo + timedelta(days=x)).isoformat() for x in range(0, (a - primo).days + 1, 7)]
    categoria = {v["voce"]: v["categoria"] for v in tabella["voci"]}
    categorie = list(dict.fromkeys(categoria.values()))
    punti_cat = {i: {c: [0] * len(settimane) for c in categorie} for i in chi}
    ultimo = giorni[-1]["data"] if giorni else None
    nuovi = {i for i in chi if (inizio.get(i) or "") >= da.isoformat()}
    for i, s in chi.items():
        p = righe_punti[i]
        if i in nuovi:
            s["dal"] = inizio[i]
        pres, val = (sum(f.get(k, 0) for (x, _), f in presenze.items() if x == i) for k in ("presenti", "validi"))
        per_sett = collections.Counter()
        for x in p:
            per_sett[lunedi(x["data"])] += x["punti"]
            punti_cat[i][categoria[x["voce"]]][settimane.index(lunedi(x["data"]))] += x["punti"]
        s.update(punti=sum(x["punti"] for x in p), presenza=round(100 * pres / val) if val else None, settimane=[per_sett[w] for w in settimane],
                 ultimo=sum(x["punti"] for x in p if x["data"] == ultimo))
    ordine = sorted(chi.values(), key=lambda s: (-s["punti"], s["cognome"], s["nome"]))
    for s in ordine:
        s["posizione"] = 1 + sum(x["punti"] > s["punti"] for x in ordine)
    schede = {i: {**s, "voci": {v["voce"]: sum(x["punti"] for x in p if x["voce"] == v["voce"]) for v in tabella["voci"] if any(x["voce"] == v["voce"] for x in p)},
                  "categorie": punti_cat[i], "dettaglio": sorted(p, key=lambda x: (x["data"], abs(x["punti"])), reverse=True)} for i, s in chi.items() for p in [righe_punti[i]]}
    schede |= {i: {**s, "voci": {}, "categorie": {}, "dettaglio": []} for i, s in fuori.items()}
    indice = {"dal": da.isoformat(), "al": a.isoformat(), "ultima_seduta": ultimo, "giornate": len(giorni), "votazioni": sum(g["votazioni"] for g in giorni),
              "settimane": settimane, "categorie": {c: [sum(punti_cat[i][c][n] for i in chi) for n in range(len(settimane))] for c in categorie}, "senatori": ordine, "fuori": sorted(fuori.values(), key=lambda s: s["cognome"]),
              "sedute": [{"data": g["data"], "votazioni": g["votazioni"], "eventi": g["eventi"]} for g in reversed(giorni)]}
    return indice, schede


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dal", type=date.fromisoformat, required=True)
    ap.add_argument("--al", type=date.fromisoformat, required=True)
    ap.add_argument("--tabella", type=Path, required=True)
    a = ap.parse_args()
    leggi = lambda f: json.loads(Path(f).read_text(encoding="utf-8"))  # noqa: E731
    giorni, atti, senatori = await raccogli(a.dal, a.al)
    if not giorni or not atti or len(senatori) < 150:
        raise SystemExit("dati incompleti dalla fonte: i file pubblicati restano quelli di prima")
    indice, schede = componi(giorni, atti, senatori, leggi(QUI / "config" / "ruoli_senato.json"), leggi(a.tabella), a.dal, a.al)
    for i, s in schede.items():
        scrivi(USCITA / "senatori" / f"{i}.json", s)
    scrivi(USCITA / "deputati.json", leggi(QUI / "config" / "deputati.json"))
    scrivi(USCITA / "indice.json", indice)
    print(f"{len(indice['senatori'])} senatori a punti, {len(indice['fuori'])} fuori classifica, {indice['giornate']} giornate, {indice['votazioni']} votazioni")


if __name__ == "__main__":
    asyncio.run(main())
