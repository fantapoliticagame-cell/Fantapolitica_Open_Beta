"""Prova una tabella di punteggio su dati reali e misura se favorisce maggioranza, opposizione o una Camera.

Uso (da motore/):
    python -m simulazione.simula fatti.json simulazione/tabelle/prototipo.json [altra.json ...]

fatti.json: lista di righe {id, nome, camera, parte, gruppo, data, fatti: {nome_fatto: numero}}; `parte` è
"maggioranza", "opposizione" o "altri". Una riga per persona e giorno; chi non ha fatti ha almeno una riga vuota.

Tabella: {"nome", "voci": [...]}. Due tipi di voce, entrambi con "camere" facoltativo:
  a unità  {"voce", "fatto", "punti", "tetto"?, "periodo"?, "gruppo_tetto"?}   punti x quantità
  a fasce  {"voce", "quota": ["presenti", "validi"], "fasce": [[90, 6], [70, 3], ["zero", -8], [0, -4]], "periodo"?}
"punti" e "tetto" sono un numero o {"CAMERA": n, "SENATO": m}. "periodo" è "giorno", "settimana" (predefinito), "mese" o
"totale": per le unità è la durata del tetto, per le fasce il periodo su cui si calcola la quota. Le voci con lo stesso
"gruppo_tetto" condividono il tetto. Nelle fasce vale la prima soglia raggiunta, in percentuale; "zero" vale per chi non
ha mai partecipato e va scritta prima della soglia 0.
"""

import collections
import json
import statistics
import sys
from datetime import date, timedelta
from pathlib import Path


def _per(valore, camera):
    return valore.get(camera) if isinstance(valore, dict) else valore


def _fascia(voce: dict, fatti: dict, camera: str) -> float:
    num, den = (fatti.get(k, 0) for k in voce["quota"])
    if den <= 0:
        return 0
    pct = 100 * num / den
    for soglia, punti in voce["fasce"]:
        if (soglia == "zero" and num == 0) or (soglia != "zero" and pct >= soglia):
            return _per(punti, camera) or 0
    return 0


def _periodo(giorno: str, tipo: str) -> str:
    if tipo == "settimana":
        d = date.fromisoformat(giorno)
        return (d - timedelta(days=d.weekday())).isoformat()
    return {"giorno": giorno, "mese": giorno[:7], "totale": ""}[tipo]


def dettaglio(righe: list[dict], tabella: dict) -> list[dict]:
    """Punti voce per voce: [{id, voce, data, punti}]. Per le fasce la data è l'inizio del periodo."""
    out: list[dict] = []
    camera = {r["id"]: r["camera"] for r in righe}
    usati: collections.Counter = collections.Counter()
    ordinate = sorted(righe, key=lambda r: r["data"])
    for v in tabella["voci"]:
        camere, tipo = v.get("camere", ("CAMERA", "SENATO")), v.get("periodo", "settimana")
        if "fasce" in v:
            somme: dict[tuple, collections.Counter] = collections.defaultdict(collections.Counter)
            for r in ordinate:
                if r["camera"] in camere:
                    somme[r["id"], _periodo(r["data"], tipo)].update({k: r["fatti"].get(k, 0) for k in v["quota"]})
            out += [{"id": pid, "voce": v["voce"], "data": d, "punti": _fascia(v, f, camera[pid])} for (pid, d), f in somme.items()]
            continue
        for r in ordinate:
            if r["camera"] not in camere:
                continue
            p = (_per(v["punti"], r["camera"]) or 0) * r["fatti"].get(v["fatto"], 0)
            tetto = _per(v.get("tetto"), r["camera"])
            if tetto is not None and p > 0:
                chiave = (r["id"], v.get("gruppo_tetto", v["voce"]), _periodo(r["data"], tipo))
                p = min(p, max(0, tetto - usati[chiave]))
                usati[chiave] += p
            out.append({"id": r["id"], "voce": v["voce"], "data": r["data"], "punti": p})
    return out


def punteggi(righe: list[dict], tabella: dict) -> dict[str, collections.Counter]:
    """{id: {voce: punti}} sull'intero periodo."""
    out: dict[str, collections.Counter] = {r["id"]: collections.Counter() for r in righe}
    for d in dettaglio(righe, tabella):
        out[d["id"]][d["voce"]] += d["punti"]
    return out


def riassunto(righe: list[dict], tabella: dict, primi: int = 50) -> dict:
    punti = punteggi(righe, tabella)
    chi = {r["id"]: r for r in righe}
    media = lambda xs: round(statistics.mean(xs), 1) if xs else None  # noqa: E731
    out = {"tabella": tabella["nome"], "camere": {}}
    for camera in ("CAMERA", "SENATO"):
        ids = [i for i in punti if chi[i]["camera"] == camera]
        if not ids:
            continue
        tot = {i: sum(punti[i].values()) for i in ids}
        parti = {p: [i for i in ids if chi[i]["parte"] == p] for p in ("maggioranza", "opposizione", "altri")}
        top = sorted(ids, key=lambda i: -tot[i])[:primi]
        out["camere"][camera] = {
            "media": media(list(tot.values())), "deviazione": round(statistics.pstdev(tot.values()), 1),
            "parti": {p: {"n": len(x), "media": media([tot[i] for i in x]), "mediana": statistics.median([tot[i] for i in x]) if x else None,
                          "a_zero": sum(tot[i] == 0 for i in x)} for p, x in parti.items()},
            "gruppi": {g: media([tot[i] for i in ids if chi[i]["gruppo"] == g]) for g in sorted({chi[i]["gruppo"] or "?" for i in ids})},
            "primi": dict(collections.Counter(chi[i]["parte"] for i in top)),
            "voci": {v["voce"]: {p: round(sum(punti[i][v["voce"]] for i in x) / len(x), 1) for p, x in parti.items() if x} for v in tabella["voci"]},
            "migliori": [(chi[i]["nome"], chi[i]["gruppo"], round(tot[i], 1)) for i in top[:10]],
        }
    return out


def stampa(r: dict) -> None:
    print(f"\n=== {r['tabella']}")
    for camera, c in r["camere"].items():
        print(f"\n{camera}: media {c['media']}, deviazione {c['deviazione']}; primi 50: {c['primi']}")
        for p, x in c["parti"].items():
            print(f"  {p:12} n={x['n']:3}  media {x['media']}  mediana {x['mediana']}  a zero {x['a_zero']}")
        print("  voci:")
        for v, x in c["voci"].items():
            print(f"    {v:34} " + "  ".join(f"{p[:4]} {n}" for p, n in x.items()))
        print("  gruppi:", c["gruppi"])
        print("  migliori:", c["migliori"])


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    dati = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    for f in sys.argv[2:]:
        stampa(riassunto(dati, json.loads(Path(f).read_text(encoding="utf-8"))))
