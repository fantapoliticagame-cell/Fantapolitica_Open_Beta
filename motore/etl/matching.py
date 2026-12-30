"""Pure parsing/matching helpers for the Open Data extractors (unit-tested, no network).

Every match is conservative: a name that fits more than one politician returns None (no points
rather than points to the wrong person).
"""

import re
import unicodedata

from lib.rules import BUDGET_LAW_KEYWORDS

_STOP = {"DE", "DI", "DA", "DEL", "DELLA", "DELLE", "DEI", "DEGLI", "LA", "LO", "LE", "D"}


def fold(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode()
    s = re.sub(r"['’`]", "", s).replace("-", " ")
    return " ".join(re.sub(r"[^A-Za-z ]", " ", s).upper().split())


class NameIndex:
    """Index of a politician pool (e.g. all Camera seats) by full-name token set and by surname."""

    def __init__(self, people: list[dict]):
        self.full: dict[frozenset, set[str]] = {}
        self.last: dict[str, set[str]] = {}
        for p in people:
            last, first = fold(p["last_name"]), fold(p["first_name"])
            self.full.setdefault(frozenset((first + " " + last).split()), set()).add(p["id"])
            if len(first.split()) > 1:  # "Lucrezia Maria Benedetta" is often written "Lucrezia"
                self.full.setdefault(frozenset((first.split()[0] + " " + last).split()), set()).add(p["id"])
            self.last.setdefault(last, set()).add(p["id"])

    def match(self, name: str) -> str | None:
        n = fold(name)
        if not n:
            return None
        hit = self.full.get(frozenset(n.split()))
        if hit and len(hit) == 1:
            return next(iter(hit))
        hit = self.last.get(n)  # surname only ("BUCALO", "TERZI DI SANTAGATA")
        if hit and len(hit) == 1:
            return next(iter(hit))
        return None


def first_signer(names: str) -> str | None:
    """'Barbara Floridia e altri' → 'Barbara Floridia'; 'Bucalo e Fallucchi' → 'Bucalo'; 'il Relatore' → None."""
    s = re.split(r"\s+e\s+altri\b|\s+e\s+|,|;", (names or "").strip(), maxsplit=1)[0].strip()
    s = re.sub(r"\(.*?\)", "", s).strip()
    if not s or re.match(r"(?i)^(il|la|i|le)\s", s) or s.lower() in ("governo", "relatore", "commissione"):
        return None
    return s


def parse_senato_label(label: str) -> tuple[str, str, str | None] | None:
    """Senato vote label → (kind, number, first-signer name). kind ∈ EMENDAMENTO | ODG. Joint votes ('Emm.') are skipped."""
    m = re.match(r"^\s*(Em|ODG|Odg)\.?\s+([\w.\-]+(?:\s*\(testo\s*\d+\))?)\s*,\s*(.+)$", label or "")
    if not m:
        return None
    kind = "EMENDAMENTO" if m.group(1) == "Em" else "ODG"
    return kind, m.group(2).strip(), first_signer(m.group(3))


def parse_camera_amendment(desc: str) -> tuple[str, str] | None:
    """'Emendamento 2.1019 LOIZZO SIMONA (LEGA)' → ('2.1019', 'LOIZZO SIMONA'). Number-only votes ('EM 1.50') → None."""
    m = re.match(r"^\s*(?:Emendamento|EMENDAMENTO|EM)\s+([\w.\-]+)\s+([A-ZÀ-Ý' ]{3,}?)\s*\(", desc or "")
    return (m.group(1), " ".join(m.group(2).split())) if m else None


def parse_camera_odg(desc: str) -> str | None:
    """'ODG 9/3189/12' or 'ODG 9/3189-A/12' → aic identifier '9/03189/012'."""
    m = re.match(r"^\s*ODG\s+9/(\d+)(?:-[A-Z])?/(\d+)", desc or "")
    return f"9/{int(m.group(1)):05d}/{int(m.group(2)):03d}" if m else None


def parse_camera_bill(desc: str) -> str | None:
    """'DDL 3189 - VOTO FINALE' / 'PDL 2940-A' → '3189'."""
    m = re.search(r"\b(?:DDL|PDL|PDLC|PDLCOST)\s*(?:N\.\s*)?(\d+(?:-(?:bis|ter|quater))?)", desc or "", re.I)
    return m.group(1).lower() if m else None  # "3174-bis" è un atto diverso da "3174"


def parse_relatori(page_text: str) -> list[str]:
    """Header of a Camera '-A' report: '(Relatrice: MIELE)' / 'Relatori: FOTI, per la maggioranza; BRAGA, di minoranza'."""
    m = re.search(r"Relat(?:ore|rice|ori|rici)\s*:\s*([^)]{2,300})\)", page_text or "")
    if not m:
        return []
    out = []
    for part in re.split(r"[;,]|\s+e\s+", m.group(1)):
        caps = re.findall(r"[A-ZÀ-Ý][A-ZÀ-Ý'’]+(?:\s+[A-ZÀ-Ý][A-ZÀ-Ý'’]+)*", part)
        for c in caps:
            if len(c) >= 3 and c not in out:
                out.append(c)
    return out


def minister_for(label: str, gov: list[dict]) -> str | None:
    """Senato 'Comunicazioni Ministro economia e finanze su …' / 'Comunicazioni Pres. Cons. su …' → government member id."""
    m = re.match(r"^\s*Comunicazioni\s+(?:del(?:la|l')?\s+)?(.+?)\s+su\s", label or "", re.I)
    if not m:
        return None
    who = m.group(1).lower()
    titles = [(p["id"], (p.get("gov_title") or "").lower()) for p in gov]
    if who.startswith("pres"):
        hits = [pid for pid, t in titles if t.startswith("presidente del consiglio")]
    else:
        words = [w for w in re.findall(r"[a-zàèéìòù]+", who) if len(w) > 3 and w not in ("ministro", "ministra", "della", "delle", "dello", "degli")]
        if not words:
            return None
        hits = [pid for pid, t in titles if t.startswith("ministr") and all(w[:6] in t for w in words)]
    return hits[0] if len(hits) == 1 else None


def is_budget_or_constitutional(title: str | None, nature: str | None) -> bool:
    """Legge di bilancio o riforma costituzionale, dal titolo e dalla natura ufficiale dell'atto (non dall'etichetta
    del voto, che al Senato è solo "Votazione finale"). Rendiconto e assestamento non contano."""
    t = (title or "").lower()
    return (nature or "").lower() == "costituzionale" or any(k in t for k in BUDGET_LAW_KEYWORDS)


def group_changes(old: list[dict], new: list[dict]) -> list[dict]:
    """Cambi di gruppo reali: si confronta l'identità del gruppo, non il nome. Un gruppo che cambia nome non
    genera eventi; un dato mancante nemmeno."""
    before = {p["id"]: p for p in old}
    out = []
    for p in new:
        a, b = (before.get(p["id"]) or {}).get("party_group_id"), p.get("party_group_id")
        if a and b and a != b:
            out.append({"politician_id": p["id"], "from": before[p["id"]].get("party_group"), "to": p.get("party_group")})
    return out
