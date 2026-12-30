import json
from pathlib import Path

from simulazione import simula as S


def riga(i, camera, data="2026-12-01", parte="maggioranza", **fatti):
    return {"id": i, "nome": i, "camera": camera, "parte": parte, "gruppo": "G", "data": data, "fatti": fatti}


PROTOTIPO = json.loads((Path(S.__file__).parent / "tabelle" / "prototipo.json").read_text(encoding="utf-8"))


def totale(righe, tabella):
    return {i: sum(c.values()) for i, c in S.punteggi(righe, tabella).items()}


def test_prototype_examples_from_the_rules_document():
    comune = {"presenti": 95, "validi": 100}
    assert totale([riga("a", "SENATO", **comune, finale_si_approvato=4, fiducia_si=1), riga("b", "SENATO", **comune, finale_no_approvato=4, fiducia_no=1)],
                  PROTOTIPO) == {"a": 17, "b": 8}


def test_attendance_brackets():
    p = lambda pres, val: totale([riga("a", "CAMERA", presenti=pres, validi=val)], PROTOTIPO)["a"]  # noqa: E731
    assert [p(9, 10), p(7, 10), p(5, 10), p(4, 10), p(0, 10), p(0, 0)] == [6, 3, 0, -4, -8, 0]


def test_attendance_period():
    righe = [riga("a", "SENATO", "2026-12-01", pres=1, val=1), riga("a", "SENATO", "2026-12-02", pres=0, val=1)]
    voce = {"voce": "P", "quota": ["pres", "val"], "fasce": [[90, 3], [50, 1], ["zero", -3], [0, 0]]}
    assert totale(righe, {"voci": [{**voce, "periodo": "giorno"}]})["a"] == 0
    assert totale(righe, {"voci": [voce]})["a"] == 1


def test_caps_by_week_by_period_and_shared():
    righe = [riga("a", "SENATO", "2026-12-01", x=5, y=5), riga("a", "SENATO", "2026-12-08", x=5)]
    voce = {"voce": "X", "fatto": "x", "punti": 1, "tetto": 3}
    assert totale(righe, {"voci": [voce]})["a"] == 6
    assert totale(righe, {"voci": [{**voce, "periodo": "totale"}]})["a"] == 3
    assert totale([*righe, riga("a", "SENATO", "2026-12-02", x=5)], {"voci": [{**voce, "periodo": "giorno"}]})["a"] == 9
    assert totale(righe, {"voci": [{**voce, "gruppo_tetto": "g"}, {"voce": "Y", "fatto": "y", "punti": 1, "tetto": 4, "gruppo_tetto": "g"}]})["a"] == 7


def test_item_limited_to_one_chamber():
    t = {"voci": [{"voce": "X", "fatto": "x", "punti": 2, "camere": ["SENATO"]}]}
    assert totale([riga("a", "SENATO", x=1), riga("b", "CAMERA", x=1)], t) == {"a": 2, "b": 0}


def test_summary_by_side():
    r = S.riassunto([riga("a", "SENATO", x=4), riga("b", "SENATO", parte="opposizione", x=2)], {"nome": "T", "voci": [{"voce": "X", "fatto": "x", "punti": 1}]})
    s = r["camere"]["SENATO"]
    assert s["parti"]["maggioranza"]["media"] == 4 and s["parti"]["opposizione"]["media"] == 2 and "CAMERA" not in r["camere"]
