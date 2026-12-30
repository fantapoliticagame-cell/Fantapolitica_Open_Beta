"""FantaPolitica — Regolamento ufficiale (Anno 1). SINGLE SOURCE OF TRUTH.

Edit this file to change season dates, squad composition, scoring points, caps or pricing.
The engine (services/engine.py), the API (/api/rules) and the frontend rules page all read from here.
"""

# ---------------------------------------------------------------- Stagione
SEASON = {
    "name": "Beta · Lega Nazionale 1–31 dicembre 2026",
    "legislature": 19,
    "camera_legislature_uri": "http://dati.camera.it/ocd/legislatura.rdf/repubblica_19",
    "government_label": "Meloni",  # Camera LOD dc:title filter for the government in office
    "history_start": "2026-10-05",  # Monday: weeks imported only to compute 4-week averages and prices
    "season_start": "2026-11-02",  # Monday: first playable gameweek (replay of real data)
    "is_preseason": True,  # official competition starts after the 2027 general election
    # Beta "Lega Nazionale · Dicembre": only acts and attendance dated within this window score (history before stays visible)
    "play_start": "2026-12-01",
    "play_end": "2026-12-31",
    "play_first_gw": "2026-11-30",  # game week containing play_start
    "play_last_gw": "2026-12-28",   # game week containing play_end
    "timezone": "Europe/Rome",
}

# ---------------------------------------------------------------- Squadra
BUDGET = 500  # economy v2 (beta dicembre): con 500 crediti non si possono schierare solo big
ROLES = ("GOVERNMENT", "DEPUTY", "SENATOR")
# 11 titolari: 3 Governo + 5 Deputati + 3 Senatori. Capitano scelto tra gli 11.
STARTER_SLOTS = {"GOVERNMENT": 3, "DEPUTY": 5, "SENATOR": 3}
BENCH_SLOTS = {"GOVERNMENT": 1, "DEPUTY": 2, "SENATOR": 1}
SQUAD_SIZE = sum(STARTER_SLOTS.values()) + sum(BENCH_SLOTS.values())  # 15
CAPTAIN_MULTIPLIER = 2
# Formazioni giornaliere: modifiche libere fino alle 23:59 (Europe/Rome), attive dalle 00:00 del giorno dopo.
# Eccezione: alla prima composizione completa (15) la Coalizione diventa subito la formazione attiva del giorno.
LINEUP_LOCK = "23:59"



# Chamber key per role (column of the scoring table)
CHAMBER = {"DEPUTY": "CAMERA", "SENATOR": "SENATO", "GOVERNMENT": "GOVERNO"}

# ---------------------------------------------------------------- Punteggi
# automated=False → rule is part of the regulation but its data feed is not yet wired (shown as "in arrivo").
SCORING = [
    {"key": "PRESENZA_90", "label": "Presenza settimanale ≥ 90% (escluse missioni)", "CAMERA": 6, "SENATO": 8, "GOVERNO": 6, "gov_note": "presenza CdM", "automated": True},
    {"key": "PRESENZA_70", "label": "Presenza settimanale 70%–89% (escluse missioni)", "CAMERA": 3, "SENATO": 4, "GOVERNO": 3, "automated": True},
    {"key": "ASSENZA_50", "label": "Assenza ingiustificata > 50% (escluse missioni)", "CAMERA": -4, "SENATO": -5, "GOVERNO": -4, "automated": True, "gov_note": "non applicato: i comunicati CdM non certificano le assenze"},
    {"key": "ASSENZA_TOTALE", "label": "Assenza totale ingiustificata (0% presenze)", "CAMERA": -8, "SENATO": -10, "GOVERNO": -8, "automated": True, "gov_note": "non applicato"},
    {"key": "VOTO_FAVOREVOLE_APPROVATO", "label": "Voto favorevole a legge/decreto approvato", "CAMERA": 1, "SENATO": 2, "GOVERNO": 4, "cap_note": "max +5/sett. Camera, +6/sett. Senato", "gov_note": "DL/DDL varato in CdM", "automated": True},
    {"key": "VOTO_CONTRARIO_RESPINTO", "label": "Voto contrario a legge/atto respinto", "CAMERA": 3, "SENATO": 5, "GOVERNO": None, "automated": True},
    {"key": "VOTO_FINALE_BILANCIO", "label": "Voto finale Legge di Bilancio / Riforma Cost.", "CAMERA": 5, "SENATO": 7, "GOVERNO": 8, "gov_note": "approvazione finale (Ministro dell'Economia)", "automated": True},
    {"key": "FIDUCIA_SUPERATA", "label": "Questione di Fiducia superata", "CAMERA": 2, "SENATO": 3, "GOVERNO": 5, "gov_note": "Ministro per i rapporti con il Parlamento", "automated": True},
    {"key": "EMENDAMENTO_APPROVATO", "label": "Emendamento approvato in Aula (primo firmatario)", "CAMERA": 3, "SENATO": 3, "GOVERNO": None, "cap_note": "solo emendamenti votati con firmatario indicato nella votazione", "automated": True},
    {"key": "ODG_ACCOLTO", "label": "Ordine del Giorno (OdG) approvato in Aula", "CAMERA": 2, "SENATO": 2, "GOVERNO": None, "cap_note": "OdG approvati con voto; gli OdG accolti dal Governo senza voto non sono negli Open Data", "automated": True},
    {"key": "RELATORE", "label": "Relatore di provvedimento approvato in Aula", "CAMERA": 3, "SENATO": 3, "GOVERNO": None, "automated": True},
    {"key": "LEGGE_DEFINITIVA", "label": "Primo firmatario di legge approvata in via definitiva", "CAMERA": 10, "SENATO": 10, "GOVERNO": None, "gov_note": "i ministri firmatari prendono punti al varo in CdM", "automated": True},
    {"key": "QUESTION_TIME", "label": "Informativa / Comunicazioni del Governo in Aula", "CAMERA": None, "SENATO": None, "GOVERNO": 8, "gov_note": "ministro che riferisce al Senato (voto sulle risoluzioni); il Question Time non è pubblicato negli Open Data", "automated": True},
    {"key": "CAMBIO_GRUPPO", "label": "Cambio di gruppo parlamentare", "CAMERA": -8, "SENATO": -8, "GOVERNO": None, "automated": True},
    {"key": "VOTO_FAVOREVOLE_BOCCIATO", "label": "Voto a favore di atto bocciato", "CAMERA": -4, "SENATO": -5, "GOVERNO": -10, "gov_note": "atto del CdM bocciato", "automated": True},
    {"key": "FIDUCIA_PERSA", "label": "Fiducia persa: Governo battuto", "CAMERA": -8, "SENATO": -8, "GOVERNO": -25, "gov_note": "tutti i membri del Governo", "cap_note": "deputati e senatori che hanno votato la fiducia", "automated": True},
    {"key": "FIDUCIA_PERSA_OPPOSIZIONE", "label": "Fiducia persa: voto contrario decisivo (opposizione)", "CAMERA": 10, "SENATO": 10, "GOVERNO": None, "automated": True},
]
POINTS = {r["key"]: {c: r[c] for c in ("CAMERA", "SENATO", "GOVERNO")} for r in SCORING}
WEEKLY_CAPS = {"VOTO_FAVOREVOLE_APPROVATO": {"CAMERA": 5, "SENATO": 6}}

# Government roles that receive institutional bonuses (matched on gov_title, lowercase substring)
GOV_ECONOMY_TITLE = "economia e delle finanze"
GOV_PARLIAMENT_TITLE = "rapporti con il parlamento"
BUDGET_LAW_KEYWORDS = ("bilancio di previsione", "legge di bilancio", "revisione costituzionale", "modifiche alla costituzione", "modifica della costituzione")


# attendance bonus/malus logic lives in lib/scoring_engine.py (pure, unit-tested)


# ---------------------------------------------------------------- Quotazioni
PRICE_MIN, PRICE_MAX = 15, 85
PRICE_MAX_WEEKLY_MOVE = 6
ECONOMY_VERSION = 2  # bump → one-off startup migration (services/economy.py): reprice all + reset squads

# Fasce di prezzo (min, max) per ruolo e rilevanza istituzionale. Dentro la fascia il prezzo dipende dal rendimento.
PRICE_TIERS = {
    "PREMIER": (85, 85, "Top"), "VICEPREMIER": (74, 82, "Top"), "MINISTRO_CHIAVE": (65, 75, "Top"), "LEADER": (65, 78, "Top"),
    "MINISTRO": (48, 60, "Alta"), "CAPOGRUPPO": (45, 58, "Alta"),
    "VICEMINISTRO": (34, 42, "Media"), "SOTTOSEGRETARIO": (28, 38, "Media"), "STAKANOVISTA": (28, 42, "Media"),
    "GREGARIO": (15, 26, "Economica"),
}
TIER_LABEL = {"PREMIER": "Presidente del Consiglio", "VICEPREMIER": "Vicepremier", "MINISTRO_CHIAVE": "Ministro di dicastero chiave",
              "LEADER": "Leader nazionale di partito", "MINISTRO": "Ministro", "CAPOGRUPPO": "Capogruppo parlamentare",
              "VICEMINISTRO": "Viceministro", "SOTTOSEGRETARIO": "Sottosegretario", "STAKANOVISTA": "Stakanovista", "GREGARIO": "Gregario"}
KEY_MINISTRIES = ("economia", "interno", "esteri", "giustizia", "difesa", "infrastrutture")
STAKANOVISTI_SHARE = 0.35  # quota più presente di ogni Camera (presenze ottobre-novembre, poi media mobile della stagione)
# Leader nazionali di partito in Parlamento (elenco curato: non è un dato Open Data). Nome Cognome.
PARTY_LEADERS = ("Elly Schlein", "Giuseppe Conte", "Carlo Calenda", "Matteo Renzi", "Nicola Fratoianni", "Angelo Bonelli", "Riccardo Magi", "Maurizio Lupi")
# I presidenti dei gruppi arrivano dai dati ufficiali di Camera e Senato (etl/opendata.py), non da un elenco a mano.


def price_tier(role: str, gov_title: str | None, is_leader: bool = False, is_group_leader: bool = False, stakanovista: bool = False) -> str:
    """Tier from institutional role (word stems: works for Ministra / Sottosegretaria / Viceministra too)."""
    if role == "GOVERNMENT":
        t = (gov_title or "").lower()
        if "presidente del consiglio" in t and not t.startswith("vice"):
            return "PREMIER"
        if "vicepresidente del consiglio" in t:
            return "VICEPREMIER"
        if "viceministr" in t or "vice ministr" in t:
            return "VICEMINISTRO"
        if "sottosegretari" in t:
            return "SOTTOSEGRETARIO"
        if "ministr" in t:
            return "MINISTRO_CHIAVE" if any(k in t for k in KEY_MINISTRIES) else "MINISTRO"
        return "SOTTOSEGRETARIO"
    if is_leader:
        return "LEADER"
    if is_group_leader:
        return "CAPOGRUPPO"
    return "STAKANOVISTA" if stakanovista else "GREGARIO"


def target_price(tier: str, position: float) -> int:
    """Fair value: tier band, placed by `position` in [0, 1] (performance / attendance rank)."""
    lo, hi, _ = PRICE_TIERS[tier]
    pos = max(0.0, min(1.0, position))
    return int(max(PRICE_MIN, min(PRICE_MAX, round(lo + (hi - lo) * pos))))


def performance_position(avg4: float) -> float:
    """Government, leaders, capigruppo: 4-week average mapped to [0, 1] (0 pts → bottom, +10 or more → top)."""
    return max(0.0, min(1.0, avg4 / 10))


def next_price(current: int, target: int, owners: int, total_squads: int) -> int:
    """Weekly re-pricing: drift toward fair value + small demand pressure, capped per week."""
    demand = 0
    if total_squads:
        share = owners / total_squads
        demand = 3 if share > 0.3 else 2 if share > 0.15 else 1 if share > 0.05 else 0
    raw = current + (target - current) * 0.5 + demand
    move = max(-PRICE_MAX_WEEKLY_MOVE, min(PRICE_MAX_WEEKLY_MOVE, raw - current))
    return int(max(PRICE_MIN, min(PRICE_MAX, round(current + move))))


# ---------------------------------------------------------------- Leghe private
LEAGUE_DURATIONS = {"MESE": ("1 mese", 4), "BILANCIO": ("Sessione di Bilancio", 10), "SEMESTRE": ("6 mesi", 26), "LEGISLATURA": ("Intera Legislatura", 260)}
MARKET_MODES = {"LISTONE": "Listone condiviso", "AUCTION": "Asta a buste chiuse"}
