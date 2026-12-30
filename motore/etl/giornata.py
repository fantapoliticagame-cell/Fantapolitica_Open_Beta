"""Dati di una giornata: legge Camera e Senato e produce eventi, azioni e presenze per il motore dei punteggi.

Uso (da motore/):
    python -m etl.giornata anagrafica --out dati
    python -m etl.giornata giorno --data 2026-12-29 --out dati

Scrive file JSON. Se una fonte non risponde, i suoi dati già salvati restano dove sono (vedi `unisci`).
Derivato da backend/etl/worker.py del prototipo. Le presenze in Consiglio dei ministri non ci sono: nel prototipo
erano dedotte dai nomi citati nei comunicati, che non le certificano.
"""

import argparse
import asyncio
import json
import re
import sys
from datetime import date, datetime, timezone
from pathlib import Path

from etl import camera_web as W
from etl import opendata as O
from etl.matching import (NameIndex, group_changes, is_budget_or_constitutional, minister_for, parse_camera_amendment,
                          parse_camera_bill, parse_camera_odg, parse_senato_label)
from lib.rules import GOV_ECONOMY_TITLE, GOV_PARLIAMENT_TITLE

VOTE_TYPE = {"Favorevole": "FAVOREVOLE", "Contrario": "CONTRARIO", "Astensione": "ASTENUTO", "Astenuto": "ASTENUTO"}
SOURCES = ("CAMERA", "SENATO")


def dep_id(uri: str) -> str:
    return "dep-" + re.search(r"d(\d+)_", uri).group(1)


def sen_id(uri: str) -> str:
    return "sen-" + uri.rsplit("/", 1)[-1]


# ------------------------------------------------------------------ anagrafica
def _gov_key(first: str, last: str) -> str:
    return O.normalize_key(first.split()[0], last.split()[0])


async def _con_riserva(prima, riserva, nome: str):
    """Portale dati se risponde, altrimenti l'archivio web della Camera."""
    try:
        if r := await prima():
            return r, False
        raise RuntimeError("nessun dato")
    except Exception as exc:
        print(f"{nome}: portale dati non disponibile ({str(exc)[:80]}), uso l'archivio web", file=sys.stderr)
        return await riserva(), True


async def _deputati() -> list[dict]:
    return (await _con_riserva(O.fetch_deputies, W.fetch_deputies, "Camera, anagrafica"))[0]


async def anagrafica(precedente: list[dict]) -> dict:
    """Ogni fonte è indipendente: se una non risponde si tengono le schede precedenti di quella fonte.
    Senza l'elenco del Governo, resta valido il ruolo già noto; `errors` segnala che i ruoli vanno verificati."""
    res = await asyncio.gather(_deputati(), O.fetch_senators(), O.fetch_government(), return_exceptions=True)
    errors = []
    for name, r in zip(("CAMERA", "SENATO", "GOVERNO"), res):
        # una lista vuota è un guasto della fonte, mai "nessun parlamentare in carica"
        if isinstance(r, BaseException) or not r:
            print(f"ATTENZIONE anagrafica {name}: {str(r or "elenco vuoto")[:160]}", file=sys.stderr)
            errors.append(name)
    old = {p["id"]: p for p in precedente}
    deps, sens, gov = (None if n in errors else r for n, r in zip(("CAMERA", "SENATO", "GOVERNO"), res))
    by_persona = {g["persona_id"]: g for g in gov or []}
    by_key = {_gov_key(g["first_name"], g["last_name"]): g for g in gov or []}
    matched, docs = set(), []

    def add(pid: str, p: dict, seat: str, base_role: str, persona: str | None) -> None:
        g = by_persona.get(persona) or by_key.get(_gov_key(p["first_name"], p["last_name"]))
        if g:
            matched.add(g["persona_id"])
        role, title = ("GOVERNMENT", g["gov_title"]) if g else (base_role, None)
        if gov is None and pid in old:
            role, title = old[pid]["role"], old[pid].get("gov_title")
        docs.append({"id": pid, **p, "seat": seat, "role": role, "gov_title": title})

    if deps is None:
        docs += [p for p in precedente if p["id"].startswith("dep-")]
        matched |= {g["persona_id"] for g in gov or [] if any(p.get("camera_id") == g["persona_id"] for p in docs)}
    for d in deps or []:
        add(f"dep-{d['camera_id']}", d, "CAMERA", "DEPUTY", d["camera_id"])
    if sens is None:
        docs += [p for p in precedente if p["id"].startswith("sen-")]
        sen_keys = {_gov_key(p["first_name"], p["last_name"]) for p in docs if p["id"].startswith("sen-")}
        matched |= {g["persona_id"] for k, g in by_key.items() if k in sen_keys}
    for s in sens or []:
        add(f"sen-{s['senato_id']}", s, "SENATO", "SENATOR", None)
    if gov is None:
        docs += [p for p in precedente if p["id"].startswith("gov-")]
    for g in gov or []:
        if g["persona_id"] not in matched:
            docs.append({"id": f"gov-{g['persona_id']}", "first_name": g["first_name"], "last_name": g["last_name"], "seat": None,
                         "role": "GOVERNMENT", "gov_title": g["gov_title"], "party_group": None, "party_group_id": None})
    return {"politicians": docs, "group_changes": group_changes(precedente, docs), "errors": errors}


# ------------------------------------------------------------------ giornata
async def costruisci_giornata(day: date, registry: list[dict], massimo: int | None = None) -> dict:
    gov = [p for p in registry if p["role"] == "GOVERNMENT"]
    events, actions, attendance = [], [], []

    def minister(title: str) -> dict | None:
        return next((p for p in gov if title in (p.get("gov_title") or "").lower() and (p.get("gov_title") or "").lower().startswith("ministr")), None)

    eco, rap = minister(GOV_ECONOMY_TITLE), minister(GOV_PARLIAMENT_TITLE)
    idx = {"CAMERA": NameIndex([p for p in registry if p["id"].startswith("dep-")]),
           "SENATO": NameIndex([p for p in registry if p["id"].startswith("sen-")]),
           "ALL": NameIndex([p for p in registry if p["id"].startswith(("dep-", "sen-"))])}
    role_of = {p["id"]: p["role"] for p in registry}

    def act(pid: str | None, source: str, ext: str, kind: str) -> None:
        if pid and pid in role_of:
            actions.append({"politician_id": pid, "source_system": source, "external_event_id": ext, "action_type": kind})

    def event(source: str, ext: str, kind: str, title: str, url: str, approved: bool = True, **extra) -> None:
        events.append({"source_system": source, "external_event_id": ext, "event_date": day.isoformat(), "event_type": kind,
                       "title": title[:300], "outcome": "APPROVED" if approved else "REJECTED", "url": url, **extra})

    def signer_id(sig: dict, chamber: str) -> str | None:
        return sig.get("id") or idx[chamber].match(sig.get("name", "")) or idx["ALL"].match(sig.get("name", ""))

    def add_votes(source: str, v: dict, votes: dict[str, str], to_id, bill: dict | None) -> None:
        ext, bill = v["uri"].rsplit("/", 1)[-1], bill or {}
        title = bill.get("title") or v["title"]
        budget = v["final"] and is_budget_or_constitutional(title, bill.get("nature"))
        definitive = bool(bill.get("definitive") and v["final"] and v["approved"])
        event(source, ext, "FIDUCIA" if v["fiducia"] else "VOTO_FINALE", title, v["uri"], v["approved"], is_budget_law=budget, is_definitive=definitive)
        if v["final"] and v["approved"]:
            for pid in bill.get("relatori", []):
                act(pid, source, ext, "RELATORE")
            if definitive:
                for sig in bill["signers"]:
                    pid = signer_id(sig, source)
                    if role_of.get(pid) != "GOVERNMENT":
                        act(pid, source, ext, "PROPONENTE")
            if budget and eco:
                act(eco["id"], source, ext, "PROPONENTE")
        for uri, typ in votes.items():
            if typ in VOTE_TYPE:
                act(to_id(uri), source, ext, VOTE_TYPE[typ])
        if v["fiducia"] and v["approved"] and rap:
            act(rap["id"], source, ext, "PROPONENTE")

    errors: list[str] = []
    try:
        cam, dal_web = await _con_riserva(lambda: O.fetch_camera_day(day), lambda: W.fetch_camera_day(day, registry, massimo), "Camera, voti")
    except Exception as exc:
        print(f"ATTENZIONE Camera {day}: {str(exc)[:160]}", file=sys.stderr)
        cam, dal_web, errors = {"votazioni": [], "counts": {}, "special": {}}, False, errors + ["CAMERA"]
    for uri, c in cam["counts"].items():
        attendance.append({"politician_id": dep_id(uri), "source_system": "CAMERA", **c})
    for v in cam["votazioni"]:
        ext = v["uri"].rsplit("/", 1)[-1]
        try:
            if v["uri"] in cam["special"]:
                bill, n = None, parse_camera_bill(v["title"]) if v["final"] else None
                if n and dal_web:
                    bill = await O.fetch_camera_bill_senato(n, day)
                    bill["relatori"] = [x for x in (idx["CAMERA"].match(nm) for nm in bill["relatori_nomi"]) if x]
                elif n:
                    bill = await O.fetch_camera_bill(n, day)
                    names = await O.fetch_camera_relatori(bill["report_url"]) if bill["report_url"] and v["approved"] else []
                    bill["relatori"] = [x for x in (idx["CAMERA"].match(nm) for nm in names) if x]
                add_votes("CAMERA", v, cam["special"][v["uri"]], dep_id, bill)
            elif v["approved"] and not dal_web:  # i titoli dell'archivio web non hanno i firmatari
                em, odg = parse_camera_amendment(v["title"]), parse_camera_odg(v["title"])
                pid = idx["CAMERA"].match(em[1]) if em else (await O.fetch_camera_odg_signer(odg) if odg else None)
                if pid:
                    event("CAMERA", ext, "EMENDAMENTO" if em else "ODG", v["title"], v["uri"])
                    act(pid, "CAMERA", ext, "PROPONENTE")
        except Exception as exc:  # atto incompleto: la giornata della fonte non sostituisce quella già salvata
            print(f"ATTENZIONE Camera {ext}: {str(exc)[:160]}", file=sys.stderr)
            errors.append("CAMERA")

    try:
        sen = await O.fetch_senato_day(day)
    except Exception as exc:
        print(f"ATTENZIONE Senato {day}: {str(exc)[:160]}", file=sys.stderr)
        sen, errors = {"votazioni": [], "special": {}, "mission": {}, "attended": {}}, errors + ["SENATO"]
    n_sen = len(sen["votazioni"])
    if n_sen and sen["attended"]:  # chi non compare in nessun elenco non ha partecipato
        for p in registry:
            if uri := p.get("senato_uri"):
                mission = min(sen["mission"].get(uri, 0), n_sen)
                valid = n_sen - mission
                attendance.append({"politician_id": p["id"], "source_system": "SENATO", "valid": valid,
                                   "attended": min(sen["attended"].get(uri, 0), valid), "mission": mission})
    comunicazioni = set()
    for v in sen["votazioni"]:
        ext = v["uri"].rsplit("/", 1)[-1]
        try:
            if v["uri"] in sen["special"]:
                add_votes("SENATO", v, sen["special"][v["uri"]], sen_id, await O.fetch_senato_bill(v["uri"], day) if v["final"] else None)
                continue
        except Exception as exc:
            print(f"ATTENZIONE Senato {ext}: {str(exc)[:160]}", file=sys.stderr)
            errors.append("SENATO")
            continue
        parsed = parse_senato_label(v["label"])
        if parsed and v["approved"] and parsed[2] and (pid := idx["SENATO"].match(parsed[2])):
            event("SENATO", ext, parsed[0], v["label"], v["uri"])
            act(pid, "SENATO", ext, "PROPONENTE")
        who = minister_for(v["label"], gov) if v["label"].lower().startswith("comunicazioni") else None
        if who and who not in comunicazioni:  # una comunicazione per ministro al giorno
            comunicazioni.add(who)
            subject = re.split(r"[.,]\s*Prop", v["label"])[0][len("Comunicazioni "):]
            event("SENATO", f"com-{ext}", "QUESTION_TIME", "Comunicazioni del Governo in Aula: " + subject, v["uri"])
            act(who, "SENATO", f"com-{ext}", "PROPONENTE")

    # I portali pubblicano prima l'elenco dei voti e poi i nomi: fino ad allora la fonte è incompleta.
    incomplete = [s for s, src, who in (("CAMERA", cam, cam["counts"]), ("SENATO", sen, sen["attended"])) if src["votazioni"] and not who]
    return {"date": day.isoformat(), "events": events, "actions": actions, "attendance": attendance,
            "summary": {"camera": len(cam["votazioni"]), "senato": n_sen, "errors": sorted(set(errors)), "incomplete": incomplete,
                        "checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}}


def unisci(old: dict | None, new: dict) -> dict:
    """Giornata da salvare. Per ogni fonte in errore o incompleta restano i dati già salvati: un guasto non può
    cancellare punti già assegnati. Le fonti lette bene sostituiscono le precedenti (rettifiche comprese)."""
    if not old:
        return new
    keep = {s for s in SOURCES if s in new["summary"]["errors"] or s in new["summary"]["incomplete"]}
    out = {**new, "summary": dict(new["summary"])}
    for k in ("events", "actions", "attendance"):
        out[k] = [r for r in old[k] if r["source_system"] in keep] + [r for r in new[k] if r["source_system"] not in keep]
    for s in keep:
        out["summary"][s.lower()] = old["summary"].get(s.lower(), 0)
    return out


# ------------------------------------------------------------------ riga di comando
def _leggi(path: Path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default


def _scrivi(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(path)  # sostituzione atomica: mai un file scritto a metà


async def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("comando", choices=["anagrafica", "giorno"])
    ap.add_argument("--data", type=date.fromisoformat)
    ap.add_argument("--out", type=Path, default=Path("dati"))
    ap.add_argument("--massimo", type=int, help="archivio web della Camera: votazioni ordinarie da leggere al massimo (predefinito: tutte)")
    a = ap.parse_args()
    reg_path = a.out / "anagrafica.json"
    reg = _leggi(reg_path, {"politicians": []})
    if a.comando == "anagrafica":
        new = await anagrafica(reg["politicians"])
        _scrivi(reg_path, new)
        print(f"{len(new['politicians'])} politici, {len(new['group_changes'])} cambi di gruppo, fonti in errore: {new['errors'] or 'nessuna'}")
        return
    if not a.data:
        ap.error("serve --data")
    if not reg["politicians"]:
        ap.error("manca l'anagrafica: esegui prima il comando 'anagrafica'")
    path = a.out / "giorni" / f"{a.data}.json"
    day = unisci(_leggi(path, None), await costruisci_giornata(a.data, reg["politicians"], a.massimo))
    _scrivi(path, day)
    print(json.dumps(day["summary"], ensure_ascii=False))


if __name__ == "__main__":
    asyncio.run(main())
