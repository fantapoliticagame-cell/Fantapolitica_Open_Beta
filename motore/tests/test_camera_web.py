"""Archivio web della Camera. Pagine d'esempio con nomi inventati, stessa struttura delle vere. Nessun accesso alla rete."""

from datetime import date

import httpx
import pytest

from etl import camera_web as W
from etl import giornata as G
from etl import opendata as O

DAY = date(2026, 12, 23)
IDS = {"Mario De Rossi": "10", "Anna Lucia Bianchi": "11", "Ugo Verdi": "12", "Ida Neri": "13"}
VOTI = [("DE ROSSI MARIO", "A", "Favorevole"), ("BIANCHI ANNA LUCIA", "A", "In missione"), ("VERDI UGO", "B", "Non ha partecipato"),
        ("NERI IDA", "B", "Presidente di turno")]


def scheda(n=1, titolo="ODG 9/1/1", favorevoli=200, voti=VOTI, seduta=767):
    righe = "".join(f'<tr><td>{a}</td><td>{b}</td><td><span class="x">{c}</span></td></tr>\r\n' for a, b, c in voti)
    return f"""<h1>Votazione nominale n.{n}</h1><h2>del <strong>23/12/2026</strong> seduta n. <strong>{seduta}</strong></h2>
    <h4> {titolo} <span>(titolo provvisorio)</span> </h4> {{ name: "maggioranza", data: [144] }} {{ name: "favorevoli", data: [{favorevoli}] }}
    <table><thead><tr><th>Nominativo</th></tr></thead><tbody>{righe}</tbody></table>"""


def elenco(tot, refs):
    return f"Trovate <strong>{tot}</strong> schede" + "".join(f'<a href="schedaVotazione.asp?RifVotazione={r}&tipo=dettaglio">' for r in refs)


def test_sheet():
    s = W.leggi_scheda(scheda(74, "DDL 3217 - VOTO FINALE"))
    assert (s["ref"], s["date"], s["title"], s["approved"], s["final"]) == ("767_74", "2026-12-23", "DDL 3217 - VOTO FINALE", True, True)
    assert s["votes"][0] == {"name": "DE ROSSI MARIO", "group": "A", "type": "Favorevole"}
    assert W.leggi_scheda(scheda(favorevoli=117))["approved"] is False


def test_broken_or_unknown_pages_are_errors_not_absences():
    for page in ("<h2>Error 403 - Forbidden</h2>", scheda(voti=[]), scheda(voti=[("VERDI UGO", "B", "Boh")])):
        with pytest.raises(ValueError):
            W.leggi_scheda(page)
    with pytest.raises(ValueError):
        W.leggi_elenco("<h2>Error 403 - Forbidden</h2>")
    assert W.leggi_elenco("Non esistono votazioni elettroniche") == (0, [])


def test_attendance():
    c = W.presenze([W.leggi_scheda(scheda())] * 2)
    assert c["BIANCHI ANNA LUCIA"] == {"valid": 0, "attended": 0, "mission": 2}
    assert c["NERI IDA"]["attended"] == 2 and c["VERDI UGO"] == {"valid": 2, "attended": 0, "mission": 0}


def test_names_get_their_code_or_nothing():
    voti = [{"name": n, "group": g} for n, g, _ in VOTI] + [{"name": "GIALLI PIA", "group": "B"}]
    out, senza = W.abbina(voti, {**IDS, "Verdi Ugo": "99"})
    assert [(p["camera_id"], p["first_name"], p["last_name"]) for p in out] == [("10", "Mario", "De Rossi"), ("11", "Anna Lucia", "Bianchi"), ("13", "Ida", "Neri")]
    assert senza == ["VERDI UGO", "GIALLI PIA"]  # omonimo ambiguo e nome senza codice


def test_names_shortened_in_the_chamber():
    ids = {"Giuseppe Luca Rossi": "1", "Elena Pia Blu": "2", "Sara Gialli": "3", "Silvia Gialli": "4", "Ugo Neri": "5"}
    out, senza = W.abbina([{"name": n, "group": "A"} for n in ("ROSSI GIUSEPPE", "BLU ELLY", "GIALLI SUSANNA", "NERI LEA")], ids)
    assert [p["camera_id"] for p in out] == ["1", "2"] and out[1]["nome_aula"] == "BLU ELLY"
    assert senza == ["GIALLI SUSANNA", "NERI LEA"]


def test_sample_is_spread_over_the_day():
    assert W.campiona(list("abcdefghij"), 2) == ["c", "h"]
    assert W.campiona(["a"], 5) == ["a"] and W.campiona(list("abc"), None) == list("abc")


def archivio(risposte):
    """Archivio con rete finta: `risposte(url)` → (codice, pagina)."""
    def rispondi(r):
        codice, pagina = risposte(str(r.url))
        return httpx.Response(codice, text=pagina)
    return W.Archivio(pausa=0, rete=httpx.MockTransport(rispondi))


async def test_day_retries_403_and_always_reads_finals():
    chiamate = []

    def rete(url):
        chiamate.append(url)
        if len(chiamate) == 1:
            return 403, "Forbidden"
        if "CDDNATURA=FINALE" in url:
            return 200, elenco(1, ["767_12"])
        if "CDDNATURA=FIDUCIA" in url:
            return 200, "Non esistono votazioni"
        if "risultatiDB" in url:
            return 200, elenco(12, [f"767_{n}" for n in range(12, 2, -1)])
        return 200, scheda(int(url.rsplit("_", 1)[1]))

    r = await archivio(rete).giorno(DAY, massimo=2)
    assert r["total"] == 12 and [s["ref"] for s in r["schede"]] == ["767_3", "767_9", "767_12"]
    assert [s["final"] for s in r["schede"]] == [False, False, True]


async def test_wrong_sheet_is_refused():
    a = archivio(lambda u: (200, scheda(5)) if "scheda" in u.split("?")[0] else (200, elenco(1, ["767_1"])))
    with pytest.raises(ValueError):
        await a.giorno(DAY)


async def test_day_falls_back_to_the_archive(monkeypatch):
    reg = [{"id": f"dep-{p['camera_id']}", "role": "DEPUTY", **p} for p in W.abbina([{"name": n, "group": g} for n, g, _ in VOTI], IDS)[0]]

    async def giu(*_a, **_k):
        raise RuntimeError("403")

    async def web(day, registry, massimo):
        return W.giornata([W.leggi_scheda(scheda(74, "DDL 3217 - VOTO FINALE")), W.leggi_scheda(scheda(3))], registry)

    async def atto(n, day):
        assert n == "3217"
        return {"title": "Conversione in legge", "nature": "di conversione di decreto-legge", "definitive": True, "relatori_nomi": ["Ida Neri"], "signers": [{"id": "dep-12"}]}

    async def senato(day):
        return {"votazioni": [], "attended": {}, "mission": {}, "special": {}}
    monkeypatch.setattr(O, "fetch_camera_day", giu)
    monkeypatch.setattr(W, "fetch_camera_day", web)
    monkeypatch.setattr(O, "fetch_camera_bill_senato", atto)
    monkeypatch.setattr(O, "fetch_senato_day", senato)
    g = await G.costruisci_giornata(DAY, reg)
    assert g["summary"]["errors"] == [] and g["summary"]["camera"] == 2
    assert {(a["politician_id"], a["action_type"]) for a in g["actions"]} == {("dep-10", "FAVOREVOLE"), ("dep-13", "RELATORE"), ("dep-12", "PROPONENTE")}
    assert g["events"][0]["is_definitive"] and g["events"][0]["external_event_id"] == "vs19_767_074"
    assert {a["politician_id"]: (a["valid"], a["attended"], a["mission"]) for a in g["attendance"]} == {
        "dep-10": (2, 2, 0), "dep-11": (0, 0, 2), "dep-12": (2, 0, 0), "dep-13": (2, 2, 0)}
