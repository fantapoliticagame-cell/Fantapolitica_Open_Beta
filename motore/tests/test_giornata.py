"""Regressioni sugli errori trovati nel prototipo. Nessun accesso alla rete."""

from datetime import date

import pytest

from etl import camera_web as W
from etl import giornata as G
from etl import matching as M
from etl import opendata as O
from lib import scoring_engine as S

DAY = date(2026, 12, 29)
SEN = [{"id": f"sen-{i}", "senato_id": str(i), "senato_uri": f"http://dati.senato.it/senatore/{i}", "first_name": n, "last_name": c,
        "role": "SENATOR", "party_group": "A", "party_group_id": "g/1"} for i, n, c in ((1, "Anna", "Bianchi"), (2, "Ugo", "Verdi"), (3, "Ida", "Neri"))]


def sparql_row(typ, n, descr=None):
    return {"dep": "d1_19", "type": typ, "n": str(n), **({"descr": descr} if descr else {})}


# ---------------- Camera: missioni
def test_camera_mission_is_not_absence():
    c = O.camera_attendance([sparql_row("Favorevole", 2), sparql_row("Non ha votato", 8, "In missione")])["d1_19"]
    assert c == {"valid": 2, "attended": 2, "mission": 8}
    assert S.attendance_points("CAMERA", c["valid"], c["attended"]) == (6.0, "PRESENZA_90")


def test_camera_presiding_counts_as_present_and_absence_as_absence():
    c = O.camera_attendance([sparql_row("Non ha votato", 3, "Presidente di turno"), sparql_row("Non ha votato", 7, "Non ha partecipato")])["d1_19"]
    assert c == {"valid": 10, "attended": 3, "mission": 0}


# ---------------- Senato: legge definitiva e bilancio
@pytest.mark.parametrize("state,when,ok", [
    ("appr. def. non pubbl", "2026-12-29", True), ("appr. definit. Legge", "2026-12-29", True),
    ("appr. definit. Legge", "2027-02-10", False),  # definitiva in un'altra data: qui era solo una prima lettura
    ("approvato", "2026-12-29", False), ("assorbito", "2026-12-29", False), (None, None, False)])
def test_senato_definitive(state, when, ok):
    assert O.senato_definitive(state, when, DAY) is ok


def test_budget_from_bill_title_or_nature():
    f = M.is_budget_or_constitutional
    assert f("Bilancio di previsione dello Stato per l'anno finanziario 2027", "di approvazione di bilancio")
    assert f("Modifica all'articolo 12 della Costituzione in materia di inno nazionale", "costituzionale")
    assert not f("Disposizioni per l'assestamento del bilancio dello Stato", "di approvazione di bilancio")
    assert not f("Votazione finale", None)


# ---------------- gruppi
def test_group_rename_is_not_a_change():
    assert M.group_changes(SEN, [{**p, "party_group": "Nuovo nome"} for p in SEN]) == []
    assert M.group_changes(SEN, [{**SEN[0], "party_group_id": None}]) == []
    assert M.group_changes(SEN, [{**SEN[0], "party_group": "B", "party_group_id": "g/2"}]) == [{"politician_id": "sen-1", "from": "A", "to": "B"}]


# ---------------- guasti delle fonti
def giorno(source_rows, errors=(), incomplete=()):
    r = {"events": [], "actions": [], "attendance": [{"source_system": s, "politician_id": p} for s, p in source_rows]}
    return {"date": "2026-12-29", **r, "summary": {"camera": 1, "senato": 1, "errors": list(errors), "incomplete": list(incomplete)}}


@pytest.mark.parametrize("kind", ["errors", "incomplete"])
def test_failed_source_never_erases_saved_data(kind):
    old = giorno([("CAMERA", "dep-1"), ("SENATO", "sen-1")])
    new = giorno([("SENATO", "sen-2")], **{kind: ["CAMERA"]})
    assert {r["politician_id"] for r in G.unisci(old, new)["attendance"]} == {"dep-1", "sen-2"}


def test_healthy_source_replaces_saved_data():
    assert G.unisci(giorno([("SENATO", "sen-1")]), giorno([]))["attendance"] == []


async def _down(*_a, **_k):
    raise RuntimeError("503")


async def test_registry_survives_a_source_down(monkeypatch):
    monkeypatch.setattr(O, "fetch_deputies", _down)
    monkeypatch.setattr(W, "fetch_deputies", _down)
    monkeypatch.setattr(O, "fetch_government", _down)

    async def sens():
        return [{k: v for k, v in p.items() if k not in ("id", "role")} for p in SEN]
    monkeypatch.setattr(O, "fetch_senators", sens)
    old = [{"id": "dep-9", "first_name": "Leo", "last_name": "Gallo", "role": "DEPUTY"}, {**SEN[0], "role": "GOVERNMENT", "gov_title": "Ministro"}]
    r = await G.anagrafica(old)
    by = {p["id"]: p for p in r["politicians"]}
    assert set(by) == {"dep-9", "sen-1", "sen-2", "sen-3"} and by["sen-1"]["role"] == "GOVERNMENT"
    assert r["errors"] == ["CAMERA", "GOVERNO"]


async def test_senate_budget_day_end_to_end(monkeypatch):
    v = {"uri": "http://dati.senato.it/votazione/19-490-4", "title": "Votazione finale", "label": "Votazione finale", "approved": True, "final": True, "fiducia": False}
    u = [p["senato_uri"] for p in SEN]

    async def day(_d):
        return {"votazioni": [v], "attended": {u[0]: 1}, "mission": {u[1]: 1}, "special": {v["uri"]: {u[0]: "Favorevole"}}}

    async def bill(_u, _d):
        return {"url": "x", "title": "Bilancio di previsione dello Stato", "nature": None, "definitive": True, "relatori": ["sen-3"], "signers": [{"id": "sen-2"}]}
    monkeypatch.setattr(O, "fetch_camera_day", _down)
    monkeypatch.setattr(W, "fetch_camera_day", _down)
    monkeypatch.setattr(O, "fetch_senato_day", day)
    monkeypatch.setattr(O, "fetch_senato_bill", bill)
    r = await G.costruisci_giornata(DAY, SEN)
    ev = r["events"][0]
    rules = {a["politician_id"]: S.rule_for(ev, a["action_type"], "SENATOR") for a in r["actions"]}
    assert rules == {"sen-1": "VOTO_FINALE_BILANCIO", "sen-2": "LEGGE_DEFINITIVA", "sen-3": "RELATORE"}
    att = {a["politician_id"]: (a["valid"], a["attended"], a["mission"]) for a in r["attendance"]}
    assert att == {"sen-1": (1, 1, 0), "sen-2": (0, 0, 1), "sen-3": (1, 0, 0)}
    assert r["summary"]["errors"] == ["CAMERA"]
