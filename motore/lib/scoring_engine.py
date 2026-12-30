"""Motore di calcolo deterministico Anno 1 — funzioni PURE (nessun I/O, nessun database).

Input normalizzati (dal webhook /api/jobs/daily-sync) → regole/punti → punteggi settimanali → punteggi squadra.
Ogni valore numerico viene da lib/rules.py. Coperto da tests/test_scoring_engine.py.
"""

from lib import rules as R

ATTENDED = {"FAVOREVOLE", "CONTRARIO", "ASTENUTO", "PRESENTE"}
GOV_EVENT_TYPES = {"FIDUCIA", "QUESTION_TIME"}  # Governo: solo eventi GOVERNO + fiducie + question time


def chamber(role: str) -> str:
    return R.CHAMBER[role]


def accept_attendance(role: str, source_system: str) -> bool:
    """Isolamento Governo: le presenze d'Aula (dove i membri dell'Esecutivo risultano in missione) non contano."""
    return source_system == "GOVERNO" if role == "GOVERNMENT" else source_system != "GOVERNO"


def rule_for(event: dict, action_type: str, role: str) -> str | None:
    """Regola del regolamento attivata da un'azione su un evento (None = nessun punto)."""
    et, ok = event["event_type"], event["outcome"] == "APPROVED"
    budget = bool(event.get("is_budget_law"))
    if action_type in ("MISSIONE", "ASSENTE"):
        return None  # neutralità missioni; le assenze pesano solo nel bonus/malus presenze
    if role == "GOVERNMENT":
        if event["source_system"] != "GOVERNO" and et not in GOV_EVENT_TYPES and action_type != "PROPONENTE":
            return None
        if action_type != "PROPONENTE":
            return None
        if et == "CDM_ATTO":
            return "VOTO_FAVOREVOLE_APPROVATO" if ok else "VOTO_FAVOREVOLE_BOCCIATO"
        if et == "FIDUCIA":
            return "FIDUCIA_SUPERATA" if ok else "FIDUCIA_PERSA"
        if et == "QUESTION_TIME":
            return "QUESTION_TIME"
        if et == "EMENDAMENTO" and ok:
            return "EMENDAMENTO_APPROVATO"
        if et == "VOTO_FINALE" and budget and ok:
            return "VOTO_FINALE_BILANCIO"
        return None
    if et == "CAMBIO_GRUPPO":
        return "CAMBIO_GRUPPO"
    if et == "FIDUCIA" and action_type == "FAVOREVOLE":
        return "FIDUCIA_SUPERATA" if ok else "FIDUCIA_PERSA"
    if et == "FIDUCIA" and action_type == "CONTRARIO" and not ok:
        return "FIDUCIA_PERSA_OPPOSIZIONE"
    if et == "VOTO_FINALE":
        if action_type == "FAVOREVOLE":
            return ("VOTO_FINALE_BILANCIO" if budget else "VOTO_FAVOREVOLE_APPROVATO") if ok else "VOTO_FAVOREVOLE_BOCCIATO"
        if action_type == "CONTRARIO" and not ok:
            return "VOTO_CONTRARIO_RESPINTO"
        if action_type == "PROPONENTE" and ok and event.get("is_definitive"):
            return "LEGGE_DEFINITIVA"
        if action_type == "RELATORE" and ok:
            return "RELATORE"
        return None
    if action_type == "PROPONENTE" and ok and et == "EMENDAMENTO":
        return "EMENDAMENTO_APPROVATO"
    if action_type == "PROPONENTE" and ok and et == "ODG":
        return "ODG_ACCOLTO"
    if action_type == "RELATORE":
        return "RELATORE"
    if action_type == "PROPONENTE" and et == "QUESTION_TIME":
        return "QUESTION_TIME"
    return None


def points_for(rule: str, role: str) -> float:
    return float(R.POINTS[rule][chamber(role)] or 0)


def attendance_points(ch: str, valid: int, attended: int) -> tuple[float, str | None]:
    """Bonus/malus settimanale. `valid` esclude già le votazioni in missione."""
    if valid <= 0:
        return 0.0, None
    pct = attended / valid * 100
    if pct >= 90:
        return float(R.POINTS["PRESENZA_90"][ch]), "PRESENZA_90"
    if pct >= 70:
        return float(R.POINTS["PRESENZA_70"][ch]), "PRESENZA_70"
    if ch == "GOVERNO":  # i comunicati CdM non certificano le assenze → nessun malus
        return 0.0, None
    if attended == 0:
        return float(R.POINTS["ASSENZA_TOTALE"][ch]), "ASSENZA_TOTALE"
    if pct < 50:
        return float(R.POINTS["ASSENZA_50"][ch]), "ASSENZA_50"
    return 0.0, None


def politician_week(role: str, rule_points: dict[str, float], valid: int, attended: int, mission: int) -> dict:
    """Punteggio settimanale di un politico: eventi (con tetti) + bonus/malus presenze."""
    ch = chamber(role)
    base = 0.0
    for rule, pts in rule_points.items():
        cap = R.WEEKLY_CAPS.get(rule, {}).get(ch)
        base += min(pts, cap) if cap is not None else pts
    att_pts, att_rule = attendance_points(ch, valid, attended)
    return {
        "valid": valid, "attended": attended, "mission": mission,
        "attendance_pct": round(attended / valid * 100, 2) if valid else None,
        "event_points": base, "attendance_points": att_pts, "attendance_rule": att_rule,
        "total": base + att_pts, "inactive": valid == 0 and base == 0,
    }


def squad_points(members: list[dict], scores: dict[str, dict], consolidated: bool) -> tuple[float, list[dict]]:
    """Punti dei titolari (Capitano x2 su tutto, malus compresi). Solo al consolidamento: un titolare a 0,00 pt
    e inattivo (missione integrale / nessuna seduta) è sostituito dalla prima riserva attiva dello stesso ruolo.
    I malus negativi non vengono mai sostituiti. Il x2 non passa alla riserva subentrata."""
    bench = sorted([m for m in members if m["slot_type"] == "BENCH"], key=lambda m: m.get("bench_order") or 0)
    used: set[str] = set()
    total, details = 0.0, []
    for m in [m for m in members if m["slot_type"] == "STARTER"]:
        sc = scores.get(m["politician_id"], {})
        pts, inactive = sc.get("total", 0.0), sc.get("inactive", True)
        sub = None
        if inactive and pts == 0:
            sub = next((b for b in bench if b["role"] == m["role"] and b["politician_id"] not in used
                        and not scores.get(b["politician_id"], {}).get("inactive", True)), None)
        mult = R.CAPTAIN_MULTIPLIER if m.get("is_captain") else 1
        eff = pts
        if sub and consolidated:
            used.add(sub["politician_id"])
            eff, mult = scores.get(sub["politician_id"], {}).get("total", 0.0), 1
        total += eff * mult
        details.append({"politician_id": m["politician_id"], "points": pts, "effective": eff * mult, "captain": bool(m.get("is_captain")),
                        "sub_id": sub["politician_id"] if sub and consolidated else None, "sub_ready": bool(sub) and not consolidated})
    return total, details


def resolve_auction(bids: list[dict]) -> dict[str, dict]:
    """Asta a buste chiuse: per ogni politico vince l'offerta più alta (parità: la busta depositata prima)."""
    winners: dict[str, dict] = {}
    for b in sorted(bids, key=lambda b: (-b["amount"], b["created_at"])):
        winners.setdefault(b["politician_id"], b)
    return winners


# ---------------------------------------------------------------- formazioni giornaliere (blocco 23:59 → attive dalle 00:00)
def capped_day_points(role: str, rules_by_day: dict[str, dict[str, float]]) -> dict[str, float]:
    """Punti evento giorno per giorno. I tetti settimanali (WEEKLY_CAPS) si consumano in ordine cronologico, quindi la somma
    dei giorni è identica al punteggio settimanale di `politician_week` (stessa regola, solo ripartita sui giorni)."""
    ch = chamber(role)
    cum: dict[str, float] = {}
    out: dict[str, float] = {}
    for d in sorted(rules_by_day):
        tot = 0.0
        for rule, pts in rules_by_day[d].items():
            cap = R.WEEKLY_CAPS.get(rule, {}).get(ch)
            if cap is None:
                tot += pts
                continue
            before = cum.get(rule, 0.0)
            cum[rule] = before + pts
            tot += min(cum[rule], cap) - min(before, cap)
        out[d] = tot
    return out


def squad_week_daily(lineups: dict[str, list[dict]], day_pts: dict[str, dict[str, float]], day_active: dict[str, dict[str, bool]],
                     att_pts: dict[str, float], n_days: int) -> tuple[float, list[dict]]:
    """Punti settimanali di una Coalizione dalle formazioni giornaliere (snapshot delle 00:00 di ogni giorno).
    - Eventi del giorno D: solo i titolari dello snapshot di D (Capitano x2, malus compresi).
    - Subentro giorno per giorno: un titolare inattivo in D (nessuna seduta / missione integrale) e a 0,00 pt in D è sostituito
      dalla prima riserva attiva in D dello stesso ruolo (ordine panchina). I malus non vengono sostituiti; il x2 non passa.
    - Bonus/malus presenze settimanale: ripartito pro-rata sui giorni in cui il politico è stato titolare (1/n_days per giorno,
      x2 nei giorni da Capitano)."""
    total = 0.0
    det: dict[str, dict] = {}

    def rec(pid: str) -> dict:
        return det.setdefault(pid, {"politician_id": pid, "points": 0.0, "sub_points": 0.0, "effective": 0.0, "days": 0, "captain_days": 0,
                                    "captain": False, "sub_id": None, "sub_ready": False})

    for d in sorted(lineups):
        members = lineups[d]
        bench = sorted([m for m in members if m["slot_type"] == "BENCH"], key=lambda m: m.get("bench_order") or 0)
        used: set[str] = set()
        for m in [m for m in members if m["slot_type"] == "STARTER"]:
            pid = m["politician_id"]
            pts = day_pts.get(pid, {}).get(d, 0.0)
            mult = R.CAPTAIN_MULTIPLIER if m.get("is_captain") else 1
            share = (att_pts.get(pid, 0.0) / n_days) if n_days else 0.0
            r = rec(pid)
            r["days"] += 1
            if m.get("is_captain"):
                r["captain_days"] += 1
                r["captain"] = True
            own = share * mult
            if not day_active.get(pid, {}).get(d, False) and pts == 0:
                sub = next((b for b in bench if b["role"] == m["role"] and b["politician_id"] not in used
                            and day_active.get(b["politician_id"], {}).get(d, False)), None)
                if sub:
                    used.add(sub["politician_id"])
                    sp = day_pts.get(sub["politician_id"], {}).get(d, 0.0)
                    rec(sub["politician_id"])["sub_points"] += sp
                    total += sp
            else:
                own += pts * mult
            r["points"] += own
            total += own
    for r in det.values():
        r["effective"] = r["points"] + r["sub_points"]
    return total, list(det.values())
