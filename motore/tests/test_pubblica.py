"""Dal dato del Senato ai file del sito, con senatori inventati. Nessun accesso alla rete."""

import json
from datetime import date
from pathlib import Path

import pubblica as P
from etl import senato_fatti as S

TABELLA = json.loads((Path(P.__file__).parent / "simulazione" / "tabelle" / "definitiva.json").read_text(encoding="utf-8"))
RUOLI = {"governo": {"sen-4": "D"}, "presidente_senato": {}}


def senatore(n, cognome, **extra):
    return {"senato_id": str(n), "first_name": "Nome", "last_name": cognome, "party_group": "G", "constituency": "Lazio", "is_group_leader": False, **extra}


SENATORI = [senatore(1, "Uno"), senatore(2, "Due"), senatore(3, "Tre"), senatore(4, "Quattro"), senatore(5, "Cinque", constituency="Senatore a vita")]
V = "http://dati.senato.it/votazione/19-1-"
VOTAZIONI = [{"v": V + "1", "l": "Em. 1.1, Tizio", "e": "respinto"},
             {"v": V + "2", "l": "Votazione finale", "e": "approvato", "t": "Legge di prova", "n": "ordinaria"},
             {"v": V + "3", "l": "Votazione questione di fiducia", "e": "approvato", "t": "Decreto di prova"}]
NOMI = {"favorevole": {"sen-1"}, "contrario": {"sen-2"}, "inCongedoMissione": {"sen-3"}}


def giorno(day="2026-12-01", ruoli=None):
    return S.componi_giorno(day, VOTAZIONI, ruoli or {v["v"]: NOMI for v in VOTAZIONI})


def componi(giorni, atti=()):
    return P.componi(giorni, list(atti), SENATORI, RUOLI, TABELLA, date(2026, 12, 1), date(2026, 12, 31))


def test_for_and_against_score_the_same():
    indice, schede = componi([giorno()])
    assert schede["sen-1"]["punti"] == schede["sen-2"]["punti"] == 3 + 1 + 2
    assert [s["posizione"] for s in indice["senatori"]] == [1, 1, 3]
    voto = next(x for x in schede["sen-1"]["dettaglio"] if x["voce"].startswith("Voto finale"))
    assert voto["atti"][0]["url"].startswith("https://dati.senato.it/votazione/")


def test_mission_is_neutral_and_absence_is_not():
    _, schede = componi([giorno()])
    assert schede["sen-3"]["punti"] == 0 and schede["sen-3"]["presenza"] is None
    senza = {v["v"]: {"favorevole": {"sen-1"}} for v in VOTAZIONI}
    assert componi([giorno(ruoli=senza)])[1]["sen-2"]["punti"] == -3


def test_day_without_names_is_left_out():
    g = giorno(ruoli={V + "1": NOMI})
    assert not g["completo"]
    indice, _ = componi([giorno("2026-12-01"), {**g, "data": "2026-12-02"}])
    assert indice["giornate"] == 1 and indice["ultima_seduta"] == "2026-12-01"


def test_government_and_life_senators_are_outside_the_ranking():
    indice, schede = componi([giorno()])
    assert {s["id"] for s in indice["fuori"]} == {"sen-4", "sen-5"} and schede["sen-4"]["fuori"] == "Membro del Governo"


def test_totals_match_between_index_sheet_and_weeks():
    atti = [{"id": "sen-2", "data": f"2026-12-{d:02}", "fatto": "ddl_presentati", "titolo": "T", "url": "https://x"} for d in (2, 9, 16)]
    indice, schede = componi([giorno()], atti)
    s = schede["sen-2"]
    assert s["voci"]["Disegno di legge presentato"] == 8  # tetto di due al mese
    assert s["punti"] == sum(s["voci"].values()) == sum(s["settimane"]) == sum(x["punti"] for x in s["dettaglio"]) == 14
    assert next(x for x in indice["senatori"] if x["id"] == "sen-2")["punti"] == 14


def test_new_senator_counts_from_the_day_after():
    nuovi = [*SENATORI, senatore(6, "Sei", start="2026-12-01")]
    giorni = [giorno("2026-12-01"), giorno("2026-12-02")]
    _, schede = P.componi(giorni, [], nuovi, RUOLI, TABELLA, date(2026, 12, 1), date(2026, 12, 31))
    assert schede["sen-6"]["punti"] == -3 and schede["sen-6"]["dal"] == "2026-12-01"


async def test_second_reading_is_neither_a_new_bill_nor_a_new_approval(monkeypatch):
    base = {"id": "9", "s": "http://dati.senato.it/senatore/1", "t": "Riforma", "st": "approvato"}
    letture = [{**base, "d": "http://x/ddl/1", "f": "S.1", "ds": "2026-05-01"}, {**base, "d": "http://x/ddl/2", "f": "S.1-B", "ds": "2026-12-05"},
               {**base, "d": "http://x/ddl/3", "f": "C.7", "ds": "2026-12-09"},
               # testo unificato che torna al Senato: il secondo firmatario viene da un disegno con un altro numero
               {**base, "d": "http://x/ddl/4", "f": "S.4-5-B", "ds": "2026-12-10", "s": "http://dati.senato.it/senatore/2"}]

    async def finta(query):
        return letture if "osr:idDdl" in query and "osr:relatore" not in query else []
    monkeypatch.setattr(S, "_q", finta)
    atti = await S.atti_periodo(date(2026, 12, 1), date(2026, 12, 31))
    assert [(x["fatto"], x["data"]) for x in atti] == [("ddl_approvato", "2026-12-09")]


def test_group_change_ignores_renewed_membership():
    u = "http://dati.senato.it/senatore/"
    adesioni = [{"s": u + "1", "g": "A", "da": "2022-10-18", "t": "Alfa"}, {"s": u + "1", "g": "B", "da": "2026-12-03", "t": "Beta"},
                {"s": u + "2", "g": "A", "da": "2022-10-18"}, {"s": u + "2", "g": "A", "da": "2026-12-03"}, {"s": u + "3", "g": "A", "da": "2026-12-29"}]
    cambi = S.cambi_gruppo(adesioni, date(2026, 12, 1), date(2026, 12, 31))
    assert [(c["id"], c["data"], c["titolo"]) for c in cambi] == [("sen-1", "2026-12-03", "Da Alfa a Beta")]


def test_weekly_categories_add_up_and_include_empty_weeks():
    atti = [{"id": "sen-1", "data": "2026-12-15", "fatto": "atti_ispettivi", "titolo": "Interrogazione", "url": "u"},
            {"id": "sen-1", "data": "2026-12-16", "fatto": "cambio_gruppo", "titolo": "Da A a B", "url": "u"}]
    indice, schede = componi([giorno("2026-12-01")], atti)
    uno = schede["sen-1"]
    assert indice["settimane"] == ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]
    assert list(uno["categorie"]) == ["Votazioni", "Leggi", "Interrogazioni", "Interventi", "Gruppo"]
    assert uno["categorie"]["Votazioni"] == [6, 0, 0, 0, 0] and uno["categorie"]["Interrogazioni"][2] == 2 and uno["categorie"]["Gruppo"][2] == -5
    assert [sum(x) for x in zip(*uno["categorie"].values())] == uno["settimane"]


async def test_speeches_of_presiding_senators_do_not_count(monkeypatch):
    u = "http://dati.senato.it/senatore/"

    async def finta(query):
        if "osr:presidente ?s" in query:
            return [{"s": u + "1"}]
        return [{"s": u + n, "d": "2026-12-02", "n": "3", "u": "http://x/1"} for n in "12"] if "osr:interviene" in query else []
    monkeypatch.setattr(S, "_q", finta)
    atti = await S.atti_periodo(date(2026, 12, 1), date(2026, 12, 31))
    assert [(x["id"], x["fatto"]) for x in atti] == [("sen-2", "giorno_intervento_aula")]
