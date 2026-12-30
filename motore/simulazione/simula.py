"""Prova una tabella di punteggio su dati reali e misura se favorisce maggioranza, opposizione o una Camera.

Uso (da motore/):
    python -m simulazione.simula fatti.json simulazione/tabelle/prototipo.json [altra.json ...]

fatti.json: lista di righe {id, nome, camera, parte, gruppo, settimana, fatti: {nome_fatto: numero}}; `parte` è
"maggioranza", "opposizione" o "altri". Una riga per persona e settimana.

Tabella: {"nome", "voci": [...]}. Due tipi di voce:
  a unità  {"voce", "fatto", "punti", "tetto"?, "periodo"?, "gruppo_tetto"?, "camere"?}   punti x quantità
  a fasce  {"voce", "quota": ["presenti", "validi"], "fasce": [[90, 6], [70, 3], [0, -4]], "camere"?}
"punti" e "tetto" sono un numero o {"CAMERA": n, "SENATO": m}. "tetto" limita i punti del periodo ("settimana",
predefinito, o "totale"); le voci con lo stesso "gruppo_tetto" lo condividono. Nelle fasce vale la prima soglia
raggiunta, in percentuale; la soglia "zero" si applica a chi non ha mai partecipato.
"""

import collections
import json
import statistics
import sys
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


def punteggi(righe: list[dict], tabella: dict) -> dict[str, collections.Counter]:
    """{id: {voce: punti}} sull'intero periodo."""
    out: dict[str, collections.Counter] = {r["id"]: collections.Counter() for r in righe}
    usati: collections.Counter = collections.Counter()
    for r in sorted(righe, key=lambda r: r["settimana"]):
        for v in tabella["voci"]:
            if r["camera"] not in v.get("camere", ("CAMERA", "SENATO")):
                continue
            if "fasce" in v:
                p = _fascia(v, r["fatti"], r["camera"])
            else:
                p = (_per(v["punti"], r["camera"]) or 0) * r["fatti"].get(v["fatto"], 0)
                tetto = _per(v.get("tetto"), r["camera"])
                if tetto is not None and p > 0:
                    chiave = (r["id"], v.get("gruppo_tetto", v["voce"]), r["settimana"] if v.get("periodo", "settimana") == "settimana" else None)
                    p = min(p, max(0, tetto - usati[chiave]))
                    usati[chiave] += p
            if p:
                out[r["id"]][v["voce"]] += p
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
