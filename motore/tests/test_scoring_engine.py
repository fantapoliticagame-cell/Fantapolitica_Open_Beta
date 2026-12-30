"""Unit tests for lib/scoring_engine.py (pure functions, no server needed).
Esecuzione: da motore/, python -m pytest tests/test_scoring_engine.py"""

from lib import scoring_engine as S

EV = lambda et, outcome="APPROVED", src="CAMERA", **kw: {"event_type": et, "outcome": outcome, "source_system": src, **kw}  # noqa: E731


def week(role, rules=None, valid=0, attended=0, mission=0):
    return S.politician_week(role, rules or {}, valid, attended, mission)


# ---------------- presenze
def test_attendance_90_camera():
    assert week("DEPUTY", valid=10, attended=9)["attendance_points"] == 6


def test_attendance_90_senato_higher_coefficient():
    assert week("SENATOR", valid=10, attended=10)["attendance_points"] == 8


def test_attendance_70_band():
    assert week("DEPUTY", valid=10, attended=7)["attendance_points"] == 3
    assert week("SENATOR", valid=10, attended=8)["attendance_points"] == 4


def test_absence_over_50():
    assert week("DEPUTY", valid=10, attended=4)["attendance_points"] == -4
    assert week("SENATOR", valid=10, attended=2)["attendance_points"] == -5


def test_total_absence():
    assert week("DEPUTY", valid=12, attended=0)["attendance_points"] == -8
    assert week("SENATOR", valid=12, attended=0)["attendance_points"] == -10


def test_between_50_and_70_is_neutral():
    assert week("DEPUTY", valid=10, attended=6)["attendance_points"] == 0


# ---------------- neutralità missioni
def test_mission_excluded_from_denominator():
    # 12 votazioni, 10 in missione: valid = 2, entrambe presenti → 100%
    w = week("SENATOR", valid=2, attended=2, mission=10)
    assert w["attendance_pct"] == 100 and w["attendance_points"] == 8


def test_full_mission_week_is_inactive_zero():
    w = week("DEPUTY", valid=0, attended=0, mission=15)
    assert w["total"] == 0 and w["inactive"] is True


def test_mission_action_awards_nothing():
    assert S.rule_for(EV("VOTO_FINALE"), "MISSIONE", "DEPUTY") is None


# ---------------- tetti voti ordinari
def test_cap_camera_ordinary_votes():
    assert week("DEPUTY", {"VOTO_FAVOREVOLE_APPROVATO": 9})["event_points"] == 5


def test_cap_senato_ordinary_votes():
    assert week("SENATOR", {"VOTO_FAVOREVOLE_APPROVATO": 14})["event_points"] == 6


def test_uncapped_rules_add_up():
    assert week("DEPUTY", {"VOTO_FAVOREVOLE_APPROVATO": 7, "FIDUCIA_SUPERATA": 4})["event_points"] == 9


# ---------------- regole sugli eventi
def test_vote_rules_parliament():
    assert S.rule_for(EV("VOTO_FINALE"), "FAVOREVOLE", "DEPUTY") == "VOTO_FAVOREVOLE_APPROVATO"
    assert S.rule_for(EV("VOTO_FINALE", "REJECTED"), "CONTRARIO", "SENATOR") == "VOTO_CONTRARIO_RESPINTO"
    assert S.rule_for(EV("VOTO_FINALE", "REJECTED"), "FAVOREVOLE", "DEPUTY") == "VOTO_FAVOREVOLE_BOCCIATO"
    assert S.rule_for(EV("VOTO_FINALE", is_budget_law=True), "FAVOREVOLE", "SENATOR") == "VOTO_FINALE_BILANCIO"
    assert S.points_for("VOTO_CONTRARIO_RESPINTO", "SENATOR") == 5


def test_fiducia_rules():
    assert S.rule_for(EV("FIDUCIA"), "FAVOREVOLE", "DEPUTY") == "FIDUCIA_SUPERATA"
    assert S.rule_for(EV("FIDUCIA", "REJECTED"), "FAVOREVOLE", "SENATOR") == "FIDUCIA_PERSA"
    assert S.rule_for(EV("FIDUCIA", "REJECTED"), "CONTRARIO", "DEPUTY") == "FIDUCIA_PERSA_OPPOSIZIONE"
    assert S.points_for("FIDUCIA_PERSA", "GOVERNMENT") == -25 and S.points_for("FIDUCIA_PERSA_OPPOSIZIONE", "SENATOR") == 10
    assert S.points_for("FIDUCIA_SUPERATA", "SENATOR") == 3


# ---------------- isolamento Governo
def test_government_ignores_chamber_votes():
    assert S.rule_for(EV("VOTO_FINALE"), "FAVOREVOLE", "GOVERNMENT") is None
    assert S.accept_attendance("GOVERNMENT", "CAMERA") is False
    assert S.accept_attendance("GOVERNMENT", "GOVERNO") is True
    assert S.accept_attendance("DEPUTY", "GOVERNO") is False


def test_government_cdm_and_fiducia_points():
    assert S.points_for(S.rule_for(EV("CDM_ATTO", src="GOVERNO"), "PROPONENTE", "GOVERNMENT"), "GOVERNMENT") == 4
    assert S.points_for(S.rule_for(EV("FIDUCIA"), "PROPONENTE", "GOVERNMENT"), "GOVERNMENT") == 5
    assert S.points_for(S.rule_for(EV("CDM_ATTO", "REJECTED", src="GOVERNO"), "PROPONENTE", "GOVERNMENT"), "GOVERNMENT") == -10


def test_government_has_no_absence_malus():
    assert week("GOVERNMENT", valid=3, attended=0)["attendance_points"] == 0
    assert week("GOVERNMENT", valid=2, attended=2)["attendance_points"] == 6


# ---------------- squadra: capitano e panchina
def M(pid, role, slot="STARTER", captain=False, order=None):
    return {"politician_id": pid, "role": role, "slot_type": slot, "role_slot": role, "is_captain": captain, "bench_order": order}


def test_captain_doubles_points():
    total, _ = S.squad_points([M("a", "DEPUTY", captain=True)], {"a": {"total": 7, "inactive": False}}, True)
    assert total == 14


def test_captain_doubles_malus():
    total, _ = S.squad_points([M("a", "DEPUTY", captain=True)], {"a": {"total": -8, "inactive": False}}, True)
    assert total == -16


def test_bench_sub_for_inactive_zero_starter():
    members = [M("a", "SENATOR"), M("b", "SENATOR", "BENCH", order=1)]
    scores = {"a": {"total": 0, "inactive": True}, "b": {"total": 9, "inactive": False}}
    total, det = S.squad_points(members, scores, consolidated=True)
    assert total == 9 and det[0]["sub_id"] == "b"


def test_no_sub_on_negative_malus():
    members = [M("a", "DEPUTY"), M("b", "DEPUTY", "BENCH", order=1)]
    scores = {"a": {"total": -8, "inactive": False}, "b": {"total": 9, "inactive": False}}
    total, det = S.squad_points(members, scores, consolidated=True)
    assert total == -8 and det[0]["sub_id"] is None


def test_sub_only_same_role_and_only_at_consolidation():
    members = [M("a", "DEPUTY"), M("s", "SENATOR", "BENCH", order=1)]
    scores = {"a": {"total": 0, "inactive": True}, "s": {"total": 9, "inactive": False}}
    assert S.squad_points(members, scores, True)[0] == 0
    members.append(M("d", "DEPUTY", "BENCH", order=2))
    scores["d"] = {"total": 4, "inactive": False}
    live_total, live_det = S.squad_points(members, scores, consolidated=False)
    assert live_total == 0 and live_det[0]["sub_ready"] is True
    assert S.squad_points(members, scores, True)[0] == 4


def test_bench_priority_order():
    members = [M("a", "DEPUTY"), M("d2", "DEPUTY", "BENCH", order=2), M("d1", "DEPUTY", "BENCH", order=1)]
    scores = {"a": {"total": 0, "inactive": True}, "d1": {"total": 3, "inactive": False}, "d2": {"total": 10, "inactive": False}}
    assert S.squad_points(members, scores, True)[1][0]["sub_id"] == "d1"


def test_captain_multiplier_not_transferred_to_sub():
    members = [M("a", "DEPUTY", captain=True), M("d", "DEPUTY", "BENCH", order=1)]
    scores = {"a": {"total": 0, "inactive": True}, "d": {"total": 5, "inactive": False}}
    assert S.squad_points(members, scores, True)[0] == 5


# ---------------- asta
def test_auction_highest_bid_wins_tie_earliest():
    bids = [{"politician_id": "x", "amount": 50, "created_at": "2"}, {"politician_id": "x", "amount": 70, "created_at": "3"},
            {"politician_id": "y", "amount": 40, "created_at": "5"}, {"politician_id": "y", "amount": 40, "created_at": "4"}]
    w = S.resolve_auction(bids)
    assert w["x"]["amount"] == 70 and w["y"]["created_at"] == "4"
