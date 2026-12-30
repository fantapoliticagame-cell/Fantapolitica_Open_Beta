"""Open Data extractors: dati.camera.it (SPARQL), dati.senato.it (SPARQL).

Pure fetch + parse, no database access. Each function returns plain dicts consumed by etl/giornata.py.
Swap or extend a source here without touching the game engine.
"""

import asyncio
import html as htmllib
import logging
import re
from datetime import date

import httpx

from lib.rules import SEASON

log = logging.getLogger("etl")

CAMERA_SPARQL = "https://dati.camera.it/sparql"
SENATO_SPARQL = "https://dati.senato.it/sparql"
# User-agent dichiarato: provato con il Senato il 30/12/2026.
UA = "fantapolitica-etl/1.0"
LEG = SEASON["legislature"]
CAM_LEG = SEASON["camera_legislature_uri"]


async def _sparql(endpoint: str, query: str, retries: int = 4) -> list[dict]:
    params = {"query": query, "format": "json"} if endpoint == SENATO_SPARQL else {"query": query}
    last: Exception | None = None
    for attempt in range(retries):
        try:
            async with httpx.AsyncClient(timeout=120, headers={"User-Agent": UA, "Accept": "application/sparql-results+json"}) as c:
                r = await c.get(endpoint, params=params)
                r.raise_for_status()
                rows = r.json()["results"]["bindings"]
                return [{k: v["value"] for k, v in row.items()} for row in rows]
        except Exception as exc:  # network hiccups on public endpoints are common
            last = exc
            if endpoint == CAMERA_SPARQL and isinstance(exc, httpx.HTTPStatusError) and exc.response.status_code == 403:
                break  # portale chiuso per manutenzione: riprovare non serve
            await asyncio.sleep((3, 8, 20, 30)[min(attempt, 3)])  # public endpoints often 503 for a few seconds
    raise RuntimeError(f"SPARQL {endpoint} failed: {last}")


def _title(s: str) -> str:
    return " ".join(w.capitalize() if not w.isupper() or len(w) > 1 else w for w in s.lower().split()).replace("'", "'")


def normalize_key(first: str, last: str) -> str:
    raw = f"{last}_{first}".lower()
    raw = re.sub(r"[àá]", "a", raw); raw = re.sub(r"[èé]", "e", raw); raw = re.sub(r"[ìí]", "i", raw)
    raw = re.sub(r"[òó]", "o", raw); raw = re.sub(r"[ùú]", "u", raw)
    return re.sub(r"[^a-z_]", "", raw.replace(" ", ""))


# ------------------------------------------------------------------ Anagrafiche
async def fetch_deputies() -> list[dict]:
    q = f"""PREFIX ocd: <http://dati.camera.it/ocd/> PREFIX dc: <http://purl.org/dc/elements/1.1/> PREFIX foaf: <http://xmlns.com/foaf/0.1/>
    SELECT DISTINCT ?d ?nome ?cognome ?foto ?g ?sigla ?collegio WHERE {{
      ?d a ocd:deputato; ocd:rif_leg <{CAM_LEG}>; ocd:rif_mandatoCamera ?m; foaf:firstName ?nome; foaf:surname ?cognome.
      OPTIONAL{{?d foaf:depiction ?foto}} FILTER NOT EXISTS {{?m ocd:endDate ?e}}
      OPTIONAL{{?m ocd:rif_elezione ?el. ?el dc:coverage ?collegio}}
      OPTIONAL{{ ?d ocd:aderisce ?a. ?a ocd:rif_gruppoParlamentare ?g. ?g <http://purl.org/dc/terms/alternative> ?sigla. FILTER NOT EXISTS {{?a ocd:endDate ?ae}} }} }}"""
    out: dict[str, dict] = {}
    for r in await _sparql(CAMERA_SPARQL, q):
        pid = re.search(r"d(\d+)_", r["d"]).group(1)
        out.setdefault(r["d"], {
            "camera_uri": r["d"], "camera_id": pid, "first_name": _title(r["nome"]), "last_name": _title(r["cognome"]),
            "party_group": r.get("sigla"), "party_group_id": r.get("g"), "constituency": r.get("collegio"),
            "photo_url": r.get("foto"), "official_url": f"https://www.camera.it/deputati/elenco/{pid}",
        })
    return list(out.values())


async def fetch_senators() -> list[dict]:
    q = f"""PREFIX ocd: <http://dati.camera.it/ocd/> PREFIX osr: <http://dati.senato.it/osr/> PREFIX foaf: <http://xmlns.com/foaf/0.1/>
    SELECT DISTINCT ?s ?nome ?cognome ?regione ?tipo ?inizio WHERE {{ ?s a osr:Senatore; foaf:firstName ?nome; foaf:lastName ?cognome; osr:mandato ?m.
      ?m a ocd:mandatoSenato; osr:legislatura {LEG}. FILTER NOT EXISTS {{?m osr:fine ?f}} OPTIONAL{{?m osr:regioneElezione ?regione}} OPTIONAL{{?m osr:tipoMandato ?tipo}} OPTIONAL{{?m osr:inizio ?inizio}} }}"""
    qg = f"""PREFIX ocd: <http://dati.camera.it/ocd/> PREFIX osr: <http://dati.senato.it/osr/>
    SELECT DISTINCT ?s ?g ?t ?car WHERE {{ ?s ocd:aderisce ?a. OPTIONAL{{?a osr:carica ?car}} ?a osr:legislatura {LEG}; osr:gruppo ?g. FILTER NOT EXISTS {{?a osr:fine ?f}}
      ?g osr:denominazione ?dn. ?dn osr:titoloBreve ?t. FILTER NOT EXISTS {{?dn osr:fine ?df}} }}"""
    rows, groups = await asyncio.gather(_sparql(SENATO_SPARQL, q), _sparql(SENATO_SPARQL, qg))
    gmap = {g["s"]: g for g in groups}
    leaders = {g["s"] for g in groups if g.get("car") == "Presidente"}  # non i vicepresidenti
    out: dict[str, dict] = {}
    for r in rows:
        sid = r["s"].rsplit("/", 1)[-1]
        tipo = (r.get("tipo") or "").lower()
        out.setdefault(r["s"], {
            "senato_uri": r["s"], "senato_id": sid, "first_name": r["nome"], "last_name": r["cognome"],
            "party_group": gmap.get(r["s"], {}).get("t"), "party_group_id": gmap.get(r["s"], {}).get("g"),
            "is_group_leader": r["s"] in leaders, "start": r.get("inizio"),
            "constituency": "Senatore a vita" if "vita" in tipo else (r.get("regione") or "").title() or None,
            "photo_url": f"https://www.senato.it/leg/{LEG}/BGT/Schede/Attsen/Foto/{int(sid):08d}.jpg" if sid.isdigit() else None,
            "official_url": f"https://www.senato.it/legislature/{LEG}/composizione/senatori/elenco-alfabetico/scheda-attivita?did={sid}",
        })
    return list(out.values())


async def fetch_government() -> list[dict]:
    q = f"""PREFIX ocd: <http://dati.camera.it/ocd/> PREFIX dc: <http://purl.org/dc/elements/1.1/> PREFIX foaf: <http://xmlns.com/foaf/0.1/>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    SELECT DISTINCT ?p ?nome ?cognome ?inc ?start WHERE {{ ?m a ocd:membroGoverno; ocd:rif_governo ?g; ocd:rif_persona ?p; ocd:startDate ?start.
      ?g dc:title ?gt. FILTER(CONTAINS(?gt,"{SEASON['government_label']}")) FILTER NOT EXISTS {{?m ocd:endDate ?e}}
      ?p foaf:surname ?cognome; foaf:firstName ?nome. OPTIONAL{{?m rdfs:label ?inc}} }}"""
    out: dict[str, dict] = {}
    for r in await _sparql(CAMERA_SPARQL, q):
        title = re.sub(r"\s*\(.*$", "", r.get("inc", "")).strip()
        cur = out.get(r["p"])
        # A person may hold several current offices: keep the most senior (Presidente > Ministro > ...)
        if cur is None or _gov_rank(title) > _gov_rank(cur["gov_title"]):
            pid = re.search(r"p(\d+)", r["p"]).group(1)
            out[r["p"]] = {"persona_uri": r["p"], "persona_id": pid, "first_name": _title(r["nome"]), "last_name": _title(r["cognome"]), "gov_title": title}
    return list(out.values())


def _gov_rank(t: str) -> int:
    t = t.lower()
    for i, k in enumerate(["sottosegretario", "vice ministro", "viceministro", "ministro", "vicepresidente", "presidente del consiglio"]):
        if k in t:
            best = i
    return locals().get("best", -1)


# ------------------------------------------------------------------ Camera: votazioni del giorno
def camera_attendance(rows: list[dict]) -> dict[str, dict[str, int]]:
    """Righe (deputato, tipo, descrizione, n) → {deputato: {valid, attended, mission}}.
    Missione: fuori dal denominatore. Presidente di turno: presente. Solo "Non ha partecipato" è una mancata partecipazione."""
    out: dict[str, dict[str, int]] = {}
    for r in rows:
        c = out.setdefault(r["dep"], {"valid": 0, "attended": 0, "mission": 0})
        n, descr = int(r["n"]), (r.get("descr") or "").strip().lower()
        if r["type"] == "Non ha votato" and descr == "in missione":
            c["mission"] += n
            continue
        c["valid"] += n
        if r["type"] != "Non ha votato" or descr == "presidente di turno":
            c["attended"] += n
    return out


async def fetch_camera_day(day: date) -> dict:
    d = day.strftime("%Y%m%d")
    qv = f"""PREFIX ocd: <http://dati.camera.it/ocd/> PREFIX dc: <http://purl.org/dc/elements/1.1/>
    SELECT DISTINCT ?v ?t ?desc ?appr ?fin ?fid WHERE {{ ?v a ocd:votazione; ocd:rif_leg <{CAM_LEG}>; dc:date "{d}".
      OPTIONAL{{?v dc:title ?t}} OPTIONAL{{?v dc:description ?desc}} OPTIONAL{{?v ocd:approvato ?appr}} OPTIONAL{{?v ocd:votazioneFinale ?fin}} OPTIONAL{{?v ocd:richiestaFiducia ?fid}} }}"""
    votazioni = {}
    for r in await _sparql(CAMERA_SPARQL, qv):
        votazioni.setdefault(r["v"], {
            "uri": r["v"], "title": (r.get("desc") or r.get("t") or "Votazione").strip()[:300],
            "approved": r.get("appr") == "1", "final": r.get("fin") == "1", "fiducia": r.get("fid") == "1",
        })
    if not votazioni:
        return {"votazioni": [], "counts": {}, "special": {}}
    # dc:type "Non ha votato" comprende missioni e turni di presidenza: la distinzione è in dc:description.
    qc = f"""PREFIX ocd: <http://dati.camera.it/ocd/> PREFIX dc: <http://purl.org/dc/elements/1.1/>
    SELECT ?dep ?type ?descr (COUNT(DISTINCT ?v) AS ?n) WHERE {{ ?v a ocd:votazione; ocd:rif_leg <{CAM_LEG}>; dc:date "{d}".
      ?x a ocd:voto; ocd:rif_votazione ?v; ocd:rif_deputato ?dep; dc:type ?type. OPTIONAL {{ ?x dc:description ?descr }} }} GROUP BY ?dep ?type ?descr"""
    counts = camera_attendance(await _sparql(CAMERA_SPARQL, qc))
    special = {}
    for v in votazioni.values():
        if v["final"] or v["fiducia"]:
            qs = f"""PREFIX ocd: <http://dati.camera.it/ocd/> PREFIX dc: <http://purl.org/dc/elements/1.1/>
            SELECT DISTINCT ?dep ?type WHERE {{ ?x a ocd:voto; ocd:rif_votazione <{v['uri']}>; ocd:rif_deputato ?dep; dc:type ?type }}"""
            special[v["uri"]] = {r["dep"]: r["type"] for r in await _sparql(CAMERA_SPARQL, qs)}
    return {"votazioni": list(votazioni.values()), "counts": counts, "special": special}


# ------------------------------------------------------------------ Senato: votazioni del giorno
async def fetch_senato_day(day: date) -> dict:
    d = day.isoformat()
    base = f"""?v a osr:Votazione; osr:legislatura {LEG}; osr:seduta ?se. ?se osr:dataSeduta "{d}"^^xsd:date."""
    pre = "PREFIX osr: <http://dati.senato.it/osr/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>"
    qv = f"""{pre} SELECT DISTINCT ?v ?label ?esito ?ogg WHERE {{ {base} OPTIONAL{{?v rdfs:label ?label}} OPTIONAL{{?v osr:esito ?esito}} OPTIONAL{{?v osr:oggetto ?ogg}} }}"""
    votazioni = {}
    for r in await _sparql(SENATO_SPARQL, qv):
        label = (r.get("label") or "").strip()
        ogg = (r.get("ogg") or "").strip()
        text = f"{label} {ogg}".lower()
        votazioni.setdefault(r["v"], {
            "uri": r["v"], "title": (ogg if ogg and not ogg.startswith("http") else label or "Votazione")[:300],
            "approved": (r.get("esito") or "").lower().startswith("approvat"),
            "final": "finale" in label.lower(), "fiducia": "fiducia" in text, "label": label,
        })
    if not votazioni:
        return {"votazioni": [], "attended": {}, "mission": {}, "special": {}}
    qa = f"""{pre} SELECT ?s (COUNT(DISTINCT ?v) AS ?n) WHERE {{ {base} {{ ?v osr:presente ?s }} UNION {{ ?v osr:presenteNonVotante ?s }} }} GROUP BY ?s"""
    qm = f"""{pre} SELECT ?s (COUNT(DISTINCT ?v) AS ?n) WHERE {{ {base} ?v osr:inCongedoMissione ?s }} GROUP BY ?s"""
    att_rows = await _sparql(SENATO_SPARQL, qa)
    mis_rows = await _sparql(SENATO_SPARQL, qm)
    special = {}
    for v in votazioni.values():
        if v["final"] or v["fiducia"]:
            qs = f"""{pre} SELECT DISTINCT ?s ?p WHERE {{ <{v['uri']}> ?p ?s. FILTER(?p IN (osr:favorevole, osr:contrario, osr:astenuto)) }}"""
            special[v["uri"]] = {r["s"]: r["p"].rsplit("/", 1)[-1].capitalize() for r in await _sparql(SENATO_SPARQL, qs)}
    return {
        "votazioni": list(votazioni.values()),
        "attended": {r["s"]: int(r["n"]) for r in att_rows},
        "mission": {r["s"]: int(r["n"]) for r in mis_rows},
        "special": special,
    }


# ------------------------------------------------------------------ Camera: atti, OdG, relazioni
CAM_P = "PREFIX ocd: <http://dati.camera.it/ocd/> PREFIX dc: <http://purl.org/dc/elements/1.1/> PREFIX foaf: <http://xmlns.com/foaf/0.1/>"


async def fetch_camera_bill(number: str, day: date) -> dict:
    """Atto Camera n. `number`: approved definitively on `day`? first signers (deputy ids or names), '-A' report URL."""
    atto = f"http://dati.camera.it/ocd/attocamera.rdf/ac{LEG}_{number}"
    d = day.strftime("%Y%m%d")
    qs = f"""{CAM_P} SELECT DISTINCT ?t WHERE {{ <{atto}> ocd:rif_statoIter ?s. ?s dc:title ?t; dc:date "{d}" }}"""
    qf = f"""{CAM_P} SELECT DISTINCT ?dep ?fn ?sn WHERE {{ <{atto}> ocd:primo_firmatario ?b. OPTIONAL {{ ?b ocd:rif_deputato ?dep }}
      OPTIONAL {{ ?b ocd:rif_persona ?per. OPTIONAL {{ ?per foaf:firstName ?fn }} OPTIONAL {{ ?per foaf:surname ?sn }} }} }}"""
    qr = f"""SELECT DISTINCT ?v ?u ?d WHERE {{ <{atto}> <http://dati.camera.it/ocd/rif_versioneTestoAtto> ?v. ?v ?p ?u; <http://purl.org/dc/elements/1.1/date> ?d.
      FILTER(CONTAINS(STR(?p), "isReferencedBy") && CONTAINS(STR(?v), ".{number}_A.")) }} ORDER BY DESC(?d)"""
    qt = f"""{CAM_P} SELECT DISTINCT ?t WHERE {{ <{atto}> dc:title ?t }}"""
    st, fs, rep, tit = await asyncio.gather(_sparql(CAMERA_SPARQL, qs), _sparql(CAMERA_SPARQL, qf), _sparql(CAMERA_SPARQL, qr), _sparql(CAMERA_SPARQL, qt))
    signers = []
    for r in fs:
        if r.get("dep"):
            m = re.search(r"d(\d+)_", r["dep"])
            signers.append({"id": f"dep-{m.group(1)}"} if m else {})
        elif r.get("sn"):
            signers.append({"name": f"{r.get('fn', '')} {r['sn']}".strip()})
    return {"url": atto, "title": tit[0]["t"] if tit else None, "nature": None,
            "definitive": any("definitiv" in r["t"].lower() for r in st), "signers": [x for x in signers if x],
            "report_url": rep[0]["u"] if rep else None}


async def fetch_camera_relatori(report_url: str) -> list[str]:
    """Surnames printed in the header of the Commission's '-A' report ('Relatrice: MIELE')."""
    from etl.matching import parse_relatori
    try:
        page = await _get_html(report_url, attempts=2)
    except Exception:
        return []
    return parse_relatori(_text(page))


async def fetch_camera_odg_signer(identifier: str) -> str | None:
    """Camera OdG '9/03189/012' → first signer deputy id (Senato OdG share the numbering: excluded)."""
    q = f"""{CAM_P} SELECT DISTINCT ?pf ?ramo WHERE {{ ?a a ocd:aic; dc:identifier "{identifier}"; ocd:primo_firmatario ?pf; ocd:rif_leg <{CAM_LEG}>.
      OPTIONAL {{ ?a ocd:ramo ?ramo }} }}"""
    for r in await _sparql(CAMERA_SPARQL, q):
        m = re.search(r"deputato\.rdf/d(\d+)_", r["pf"])
        if m and "senato" not in (r.get("ramo") or "").lower():
            return f"dep-{m.group(1)}"
    return None


async def fetch_camera_group_leaders() -> set[str]:
    """Current presidents of the Camera parliamentary groups (incarico label without an end date) → deputy ids."""
    q = f"""{CAM_P} PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> SELECT DISTINCT ?l ?x WHERE {{ ?i a ocd:incarico; rdfs:label ?l. ?i ?q ?g.
      ?g a ocd:gruppoParlamentare; ocd:rif_leg <{CAM_LEG}>. ?x ocd:rif_incarico ?i. FILTER(STRSTARTS(?l, "PRESIDENTE del gruppo") && CONTAINS(STR(?x), "deputato.rdf")) }}"""
    out = set()
    for r in await _sparql(CAMERA_SPARQL, q):
        m = re.search(r"d(\d+)_", r["x"])
        if m and re.search(r"\(\d{2}\.\d{2}\.\d{4}\)\s*$", r["l"]):  # "(dd.mm.yyyy)" = still in office
            out.add(f"dep-{m.group(1)}")
    return out


# ------------------------------------------------------------------ Senato: ddl collegato a un voto finale
def senato_definitive(state: str | None, state_date: str | None, day: date) -> bool:
    """Approvazione definitiva avvenuta proprio in `day`. Il Senato scrive "appr. def. non pubbl" fino alla
    pubblicazione in Gazzetta e poi "appr. definit. Legge": valgono entrambi. La data evita di premiare
    una prima lettura quando la legge viene approvata più avanti."""
    return (state or "").lower().startswith("appr. def") and state_date == day.isoformat()


async def fetch_senato_bill(vote_uri: str, day: date) -> dict:
    """Ddl voted by `vote_uri`: definitive approval, rapporteurs in Assemblea (senator ids), first signers."""
    pre = "PREFIX osr: <http://dati.senato.it/osr/>"
    qd = f"""{pre} SELECT ?ddl ?st ?ds ?nat ?ti WHERE {{ <{vote_uri}> osr:oggetto ?o. ?o osr:relativoA ?ddl. OPTIONAL {{ ?ddl osr:statoDdl ?st }}
      OPTIONAL {{ ?ddl osr:dataStatoDdl ?ds }} OPTIONAL {{ ?ddl osr:natura ?nat }} OPTIONAL {{ ?ddl osr:titolo ?ti }} }}"""
    rows = await _sparql(SENATO_SPARQL, qd)
    if not rows:
        return {"url": None, "title": None, "nature": None, "definitive": False, "relatori": [], "signers": []}
    ddl = rows[0]["ddl"]
    qr = f"""{pre} SELECT DISTINCT ?s WHERE {{ <{ddl}> osr:relatore ?r. ?r osr:organo ?org; osr:senatore ?s FILTER(STR(?org) = "assemblea") }}"""
    qi = f"""{pre} SELECT DISTINCT ?i ?p ?o WHERE {{ <{ddl}> osr:iniziativa ?i. ?i osr:primoFirmatario ?pf. ?i ?p ?o FILTER(STR(?pf) = "1") }}"""
    rel, ini = await asyncio.gather(_sparql(SENATO_SPARQL, qr), _sparql(SENATO_SPARQL, qi))
    signers: dict[str, dict] = {}
    for r in ini:
        o, prop = r["o"], r["p"].rsplit("/", 1)[-1]
        if o.startswith("http://dati.senato.it/senatore/"):
            signers[r["i"]] = {"id": "sen-" + o.rsplit("/", 1)[-1]}
        elif prop == "presentatore" and r["i"] not in signers:
            signers[r["i"]] = {"name": re.sub(r"\(.*$", "", o).strip()}
    return {"url": ddl, "title": rows[0].get("ti"), "nature": rows[0].get("nat"),
            "definitive": senato_definitive(rows[0].get("st"), rows[0].get("ds"), day),
            "relatori": ["sen-" + r["s"].rsplit("/", 1)[-1] for r in rel], "signers": list(signers.values())}


# ------------------------------------------------------------------ Camera senza dati.camera.it
# L'API del Senato pubblica anche gli atti della Camera e il codice dei deputati che li hanno firmati.
async def fetch_camera_ids() -> dict[str, str]:
    """Nome e cognome come scritti dal Senato → codice Camera, per chi ha firmato almeno un atto in questa legislatura."""
    q = f"""PREFIX osr: <http://dati.senato.it/osr/> SELECT DISTINCT ?u ?n WHERE {{ ?i <http://dati.camera.it/ocd/rif_deputato> ?u; osr:presentatore ?n.
      FILTER(STRENDS(STR(?u), "_{LEG}")) }}"""
    out = {}
    for r in await _sparql(SENATO_SPARQL, q):
        m = re.search(r"d(\d+)_", r["u"])
        if m:
            out[re.sub(r"^On\.\s*|\s*\(.*$", "", r["n"]).strip()] = m.group(1)
    return out


async def fetch_camera_bill_senato(number: str, day: date) -> dict:
    """Come `fetch_camera_bill`, ma dall'API del Senato. Relatori: solo quelli per l'Aula, non di minoranza."""
    pre = "PREFIX osr: <http://dati.senato.it/osr/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>"
    rows = await _sparql(SENATO_SPARQL, f"""{pre} SELECT DISTINCT ?ddl ?ti ?nat ?st ?ds WHERE {{ ?ddl a osr:Ddl; osr:legislatura {LEG}; osr:fase ?f.
      FILTER(STR(?f) = "C.{number}") OPTIONAL {{ ?ddl osr:titolo ?ti }} OPTIONAL {{ ?ddl osr:natura ?nat }}
      OPTIONAL {{ ?ddl osr:statoDdl ?st }} OPTIONAL {{ ?ddl osr:dataStatoDdl ?ds }} }}""")
    if not rows:
        raise RuntimeError(f"atto C.{number} non trovato nell'API del Senato")
    b = rows[0]
    rel, ini = await asyncio.gather(
        _sparql(SENATO_SPARQL, f"""{pre} SELECT DISTINCT ?n WHERE {{ <{b['ddl']}> osr:relatore ?r. ?r osr:organo ?o; rdfs:label ?n. FILTER(STR(?o) = "assemblea")
          FILTER NOT EXISTS {{ ?r osr:diMinoranza ?m. FILTER(STR(?m) = "1") }} }}"""),
        _sparql(SENATO_SPARQL, f"""{pre} SELECT DISTINCT ?n ?u ?s WHERE {{ <{b['ddl']}> osr:iniziativa ?i. ?i osr:primoFirmatario ?pf; osr:presentatore ?n.
          FILTER(STR(?pf) = "1") OPTIONAL {{ ?i <http://dati.camera.it/ocd/rif_deputato> ?u }} OPTIONAL {{ ?i osr:senatore ?s }} }}"""))
    signers = []
    for r in ini:
        m = re.search(r"d(\d+)_", r.get("u") or "")
        signers.append({"id": f"dep-{m.group(1)}"} if m else {"id": "sen-" + r["s"].rsplit("/", 1)[-1]} if r.get("s")
                       else {"name": re.sub(r"^\S+\.\s*|\s*\(.*$", "", r["n"]).strip()})
    return {"url": b["ddl"], "title": b.get("ti"), "nature": b.get("nat"), "definitive": senato_definitive(b.get("st"), b.get("ds"), day),
            "relatori_nomi": [re.sub(r"^On\.\s*", "", r["n"]).strip() for r in rel], "signers": signers}


# ------------------------------------------------------------------ pagine web
async def _get_html(url: str, attempts: int = 3) -> str:
    for i in range(attempts):
        try:
            async with httpx.AsyncClient(timeout=60, headers={"User-Agent": UA}, follow_redirects=True) as c:
                r = await c.get(url)
                r.raise_for_status()
                return r.text
        except httpx.HTTPError:
            if i == attempts - 1:
                raise
            await asyncio.sleep(4 * (i + 1))
    raise RuntimeError("unreachable")


def _text(page: str) -> str:
    page = re.sub(r"<script.*?</script>|<style.*?</style>", " ", page, flags=re.S)
    return re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", page)))
