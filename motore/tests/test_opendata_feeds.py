"""Unit tests for the new Open Data feeds: label parsing, conservative name matching, rule routing.
Esecuzione: da motore/, python -m pytest tests/test_opendata_feeds.py"""

from etl import matching as M
from lib import scoring_engine as S

EV = lambda et, outcome="APPROVED", src="CAMERA", **kw: {"event_type": et, "outcome": outcome, "source_system": src, **kw}  # noqa: E731

PEOPLE = [
    {"id": "sen-1", "first_name": "Barbara", "last_name": "Floridia"},
    {"id": "sen-2", "first_name": "Carmela", "last_name": "Bucalo"},
    {"id": "sen-3", "first_name": "Giulio", "last_name": "Terzi di Sant'Agata"},
    {"id": "sen-4", "first_name": "Mario", "last_name": "Rossi"},
    {"id": "sen-5", "first_name": "Luca", "last_name": "Rossi"},
    {"id": "dep-6", "first_name": "Lucrezia Maria Benedetta", "last_name": "Mantovani"},
]
GOV = [
    {"id": "g-meloni", "gov_title": "Presidente del Consiglio dei ministri"},
    {"id": "g-mef", "gov_title": "Ministro dell'economia e delle finanze"},
    {"id": "g-lav", "gov_title": "Ministro del lavoro e delle politiche sociali"},
    {"id": "g-sott", "gov_title": "Sottosegretario all'economia e alle finanze"},
]


# ---------------- parsing etichette
def test_senato_amendment_label():
    assert M.parse_senato_label("Em. 2.301, Barbara Floridia e altri") == ("EMENDAMENTO", "2.301", "Barbara Floridia")
    assert M.parse_senato_label("Em. 4.0.300 (testo 2) , Bucalo e Fallucchi") == ("EMENDAMENTO", "4.0.300 (testo 2)", "Bucalo")


def test_senato_odg_label_and_non_people():
    assert M.parse_senato_label("ODG G6.100, Pirondini e altri") == ("ODG", "G6.100", "Pirondini")
    assert M.parse_senato_label("Em. 1.500, il Relatore")[2] is None  # no person → no points
    assert M.parse_senato_label("Emm. 2.1 e 2.2") is None  # joint votes are not attributable
    assert M.parse_senato_label("Votazione finale") is None


def test_camera_amendment_needs_named_signer():
    assert M.parse_camera_amendment("Emendamento 2.1019 LOIZZO SIMONA (LEGA)") == ("2.1019", "LOIZZO SIMONA")
    assert M.parse_camera_amendment("EM 1.50") is None


def test_camera_odg_and_bill_numbers():
    assert M.parse_camera_odg("ODG 9/3189/12") == "9/03189/012"
    assert M.parse_camera_odg("ODG 9/3189-A/4") == "9/03189/004"
    assert M.parse_camera_bill("DDL 3189 - VOTO FINALE") == "3189"
    assert M.parse_camera_bill("PDL 2940-A - VOTO FINALE") == "2940"
    assert M.parse_camera_bill("DDL 3174-BIS - VOTO FINALE") == "3174-bis"


def test_relatori_header():
    assert M.parse_relatori("(Relatrice: MIELE ) NOTA: Il presente stampato") == ["MIELE"]
    assert M.parse_relatori("(Relatori: BATTISTONI e PIZZIMENTI, per la maggioranza; BRAGA, di minoranza)") == ["BATTISTONI", "PIZZIMENTI", "BRAGA"]


# ---------------- abbinamento nomi (prudente)
def test_name_matching_full_surname_and_compound():
    idx = M.NameIndex(PEOPLE)
    assert idx.match("Barbara Floridia") == "sen-1"
    assert idx.match("FLORIDIA BARBARA") == "sen-1"
    assert idx.match("Bucalo") == "sen-2"
    assert idx.match("Terzi di Sant'Agata") == "sen-3"
    assert idx.match("Lucrezia Mantovani") == "dep-6"


def test_name_matching_ambiguous_returns_none():
    idx = M.NameIndex(PEOPLE)
    assert idx.match("Rossi") is None  # two senators named Rossi: no guess
    assert idx.match("Luca Rossi") == "sen-5"
    assert idx.match("Sconosciuto") is None


def test_minister_for_comunicazioni():
    assert M.minister_for("Comunicazioni Pres. Cons. su Consiglio EU 15-16/10/2026, Proposta di risoluzione n. 6", GOV) == "g-meloni"
    assert M.minister_for("Comunicazioni Ministro economia e finanze su clausola di salvaguardia", GOV) == "g-mef"
    assert M.minister_for("Comunicazioni del Ministro del lavoro su sicurezza luoghi di lavoro", GOV) == "g-lav"
    assert M.minister_for("Proposta di risoluzione n. 3, Malan e altri", GOV) is None


# ---------------- instradamento regole
def test_new_rules_routing():
    assert S.rule_for(EV("EMENDAMENTO", src="SENATO"), "PROPONENTE", "SENATOR") == "EMENDAMENTO_APPROVATO"
    assert S.rule_for(EV("ODG"), "PROPONENTE", "DEPUTY") == "ODG_ACCOLTO"
    assert S.rule_for(EV("VOTO_FINALE"), "RELATORE", "DEPUTY") == "RELATORE"
    assert S.rule_for(EV("VOTO_FINALE", is_definitive=True), "PROPONENTE", "SENATOR") == "LEGGE_DEFINITIVA"
    assert S.rule_for(EV("VOTO_FINALE", is_definitive=False), "PROPONENTE", "SENATOR") is None
    assert S.rule_for(EV("QUESTION_TIME", src="SENATO"), "PROPONENTE", "GOVERNMENT") == "QUESTION_TIME"


def test_new_rules_points():
    assert S.points_for("EMENDAMENTO_APPROVATO", "DEPUTY") == 3
    assert S.points_for("ODG_ACCOLTO", "SENATOR") == 2
    assert S.points_for("RELATORE", "SENATOR") == 3
    assert S.points_for("LEGGE_DEFINITIVA", "DEPUTY") == 10
    assert S.points_for("QUESTION_TIME", "GOVERNMENT") == 8
    assert S.points_for("LEGGE_DEFINITIVA", "GOVERNMENT") == 0  # ministers score at the CdM
