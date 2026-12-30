"""Economy v2: tiers 15-85 and budget 500. Esecuzione: da motore/, python -m pytest tests/test_economy.py"""

from lib import rules as R


def test_budget_and_range():
    assert R.BUDGET == 500 and (R.PRICE_MIN, R.PRICE_MAX) == (15, 85)


def test_government_tiers_use_word_stems():
    t = R.price_tier
    assert t("GOVERNMENT", "Presidente del Consiglio dei ministri") == "PREMIER"
    assert t("GOVERNMENT", "Vicepresidente del Consiglio dei ministri") == "VICEPREMIER"
    assert t("GOVERNMENT", "Ministro dell'Economia e delle finanze") == "MINISTRO_CHIAVE"
    assert t("GOVERNMENT", "Ministro degli Affari esteri e della cooperazione internazionale") == "MINISTRO_CHIAVE"
    assert t("GOVERNMENT", "Ministra per le Riforme istituzionali") == "MINISTRO"
    assert t("GOVERNMENT", "Viceministro dell'Economia e delle finanze") == "VICEMINISTRO"  # not a key minister
    assert t("GOVERNMENT", "Vice Ministra del Lavoro") == "VICEMINISTRO"
    assert t("GOVERNMENT", "Sottosegretaria di Stato per la Cultura") == "SOTTOSEGRETARIO"


def test_parliament_tiers():
    assert R.price_tier("DEPUTY", None, is_leader=True) == "LEADER"
    assert R.price_tier("SENATOR", None, is_group_leader=True) == "CAPOGRUPPO"
    assert R.price_tier("DEPUTY", None, stakanovista=True) == "STAKANOVISTA"
    assert R.price_tier("SENATOR", None) == "GREGARIO"


def test_target_price_inside_bands():
    for tier, (lo, hi, _) in R.PRICE_TIERS.items():
        assert R.target_price(tier, 0) == lo and R.target_price(tier, 1) == hi and R.target_price(tier, 7) == hi
    assert R.target_price("GREGARIO", 0.5) in range(15, 27)


def test_eleven_tops_do_not_fit_the_budget():
    cheapest_top = min(lo for lo, _, label in R.PRICE_TIERS.values() if label == "Top")
    assert 11 * cheapest_top > R.BUDGET
    cheapest = {"Top": 65}
    two_big_plus_cheap = 85 + 74 + 2 * 28 + 28 + 7 * 15 + 4 * 15  # 2 big gov + 3 sottosegretari + gregari
    assert two_big_plus_cheap <= R.BUDGET and cheapest


def test_weekly_move_stays_in_range():
    assert R.next_price(85, 85, 100, 100) == 85
    assert R.next_price(15, 15, 0, 100) == 15
    assert abs(R.next_price(40, 15, 0, 100) - 40) <= R.PRICE_MAX_WEEKLY_MOVE
