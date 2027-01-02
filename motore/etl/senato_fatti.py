"""Fatti dei senatori giorno per giorno, dall'API del Senato, nella forma usata da simulazione/simula.py.

`voti_giorno` legge le votazioni d'Aula di un giorno; `atti_periodo` disegni di legge, relatori, atti ispettivi e
interventi. Ogni fatto porta con sé titolo e pagina ufficiale. L'API rifiuta le richieste fitte: una alla volta.
"""

import asyncio
import collections
import re
from datetime import date, timedelta

from etl.matching import is_budget_or_constitutional
from etl.opendata import LEG, SENATO_SPARQL, _sparql, senato_definitive

PAUSA = 2.0
PRE = """PREFIX osr: <http://dati.senato.it/osr/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#> """
VOTI = ("favorevole", "contrario", "astenuto")
RUOLI = (*VOTI, "presente", "presenteNonVotante", "richiedenteNonVotante", "inCongedoMissione")
LIMITE = 9999  # oltre 10.000 righe l'API tronca senza avvisare


async def _q(query: str) -> list[dict]:
    await asyncio.sleep(PAUSA)
    rows = await _sparql(SENATO_SPARQL, f"{PRE}{query} LIMIT {LIMITE}")
    if len(rows) >= LIMITE:
        raise RuntimeError("risposta troncata dall'API del Senato: serve un periodo più corto")
    return rows


def pid(uri: str) -> str:
    return "sen-" + uri.rsplit("/", 1)[-1]


def pagina(uri: str) -> str:
    """Pagina leggibile di una risorsa del portale dati."""
    return uri.replace("http://", "https://", 1) + ".html"


async def giorni_aula(da: date, a: date) -> list[str]:
    rows = await _q(f"""SELECT DISTINCT ?d WHERE {{ ?v a osr:Votazione; osr:legislatura {LEG}; osr:seduta ?s. ?s osr:dataSeduta ?d.
      FILTER(?d >= "{da}"^^xsd:date && ?d <= "{a}"^^xsd:date) }}""")
    return sorted(r["d"] for r in rows)


async def voti_giorno(day: str) -> dict:
    base = f'?v a osr:Votazione; osr:legislatura {LEG}; osr:seduta ?se. ?se a osr:SedutaAssemblea; osr:dataSeduta "{day}"^^xsd:date.'
    votazioni = {}
    for r in await _q(f"""SELECT DISTINCT ?v ?l ?e ?t ?n WHERE {{ {base} OPTIONAL {{ ?v rdfs:label ?l }} OPTIONAL {{ ?v osr:esito ?e }}
      OPTIONAL {{ ?v osr:oggetto ?o. ?o osr:relativoA ?a. OPTIONAL {{ ?a osr:titolo ?t }} OPTIONAL {{ ?a osr:natura ?n }} }} }}"""):
        votazioni.setdefault(r["v"], r)
    ruoli: dict[str, dict[str, set]] = {v: {} for v in votazioni}
    for ruolo in RUOLI:
        for r in await _q(f"SELECT DISTINCT ?v ?s WHERE {{ {base} ?v osr:{ruolo} ?s }}"):
            ruoli[r["v"]].setdefault(ruolo, set()).add(pid(r["s"]))
    return componi_giorno(day, list(votazioni.values()), ruoli)


def componi_giorno(day: str, votazioni: list[dict], ruoli: dict[str, dict[str, set]]) -> dict:
    """Presenze e voti di un giorno. "completo" è falso se una votazione non ha ancora i nomi pubblicati."""
    speciali, eventi, prove = [], [], []
    presenze: dict[str, collections.Counter] = collections.defaultdict(collections.Counter)
    for v in votazioni:
        r = ruoli.get(v["v"], {})
        presenti = set().union(*(r.get(k, set()) for k in RUOLI if k != "inCongedoMissione"))
        for s in presenti:
            presenze[s]["presenti"] += 1
        for s in r.get("inCongedoMissione", set()) - presenti:
            presenze[s]["missioni"] += 1
        label = v.get("l", "")
        fiducia, finale = "fiducia" in label.lower(), "finale" in label.lower()
        if not (fiducia or finale):
            continue
        titolo = v.get("t") or label
        speciale = fiducia or is_budget_or_constitutional(v.get("t"), v.get("n"))
        ev = {"titolo": f"Fiducia: {titolo}" if fiducia else titolo, "url": pagina(v["v"]), "esito": v.get("e")}
        eventi.append(ev)
        speciali.append(v["v"])
        for modo in VOTI:
            prove += [{"id": s, "data": day, "fatto": "voto_speciale" if speciale else "voto_finale", "nota": modo, **ev} for s in r.get(modo, ())]
    completo = all(ruoli.get(v["v"]) for v in votazioni)
    return {"data": day, "votazioni": len(votazioni), "completo": completo, "eventi": eventi,
            "presenze": {s: dict(c) for s, c in presenze.items()}, "prove": sorted(prove, key=lambda p: (p["id"], p["url"]))}


def cambi_gruppo(adesioni: list[dict], da: date, a: date) -> list[dict]:
    """Passaggi a un gruppo diverso. Una nuova adesione allo stesso gruppo (per esempio un cambio di carica) non conta."""
    per = collections.defaultdict(set)
    for r in adesioni:
        per[r["s"]].add((r["da"], r["g"], r.get("t") or "altro gruppo"))
    out = []
    for s, x in per.items():
        x = sorted(x)
        out += [{"id": pid(s), "data": dopo[0], "fatto": "cambio_gruppo", "titolo": f"Da {prima[2]} a {dopo[2]}", "url": pagina(s)}
                for prima, dopo in zip(x, x[1:]) if prima[1] != dopo[1] and str(da) <= dopo[0] <= str(a)]
    return out


async def atti_periodo(da: date, a: date) -> list[dict]:
    """[{id, data, fatto, titolo, url, nota?}] per disegni di legge, relatori, atti ispettivi e interventi in Aula."""
    fra = lambda x: f'FILTER(STR({x}) >= "{da}" && STR({x}) <= "{a}")'  # noqa: E731
    out = []
    ddl = "?d a osr:Ddl; osr:legislatura %d; osr:fase ?f." % LEG
    primo = '?d osr:iniziativa ?i. ?i osr:primoFirmatario ?pf; osr:senatore ?s. FILTER(STR(?pf) = "1")'
    tit = "OPTIONAL { ?d osr:titolo ?t }"
    # ogni passaggio di Camera è una nuova scheda con una nuova data: vale come presentazione solo quella d'origine
    for r in await _q(f'SELECT DISTINCT ?d ?s ?t ?dp WHERE {{ {ddl} ?d osr:dataPresentazione ?dp; osr:presentatoTrasmesso ?p. FILTER(STR(?p) = "presentato") {fra("?dp")} {primo} {tit} }}'):
        out.append({"id": pid(r["s"]), "data": r["dp"], "fatto": "ddl_presentati", "titolo": r.get("t", ""), "url": pagina(r["d"])})
    # Approvazioni e nomine si leggono dall'inizio della legislatura: le riforme costituzionali e gli atti che tornano
    # da una Camera all'altra passano più volte, e conta solo la prima volta per ciascuna Camera.
    prime: dict[tuple, dict] = {}
    for r in await _q(f"SELECT DISTINCT ?d ?id ?f ?s ?t ?st ?ds WHERE {{ {ddl} ?d osr:idDdl ?id; osr:statoDdl ?st; osr:dataStatoDdl ?ds. {primo} {tit} }}"):
        if r["st"].lower().startswith("appr"):
            legge = senato_definitive(r["st"], r["ds"], date.fromisoformat(r["ds"]))
            if not legge and re.search(r"-[B-Z]$", r["f"]):
                continue  # "-B", "-C": testo tornato in una Camera che l'aveva già approvato, anche se allora era diviso in più disegni
            k = (r["id"], r["s"], "legge" if legge else r["f"][0])
            if k not in prime or r["ds"] < prime[k]["ds"]:
                prime[k] = r
    for (_, s, tipo), r in prime.items():
        if str(da) <= r["ds"] <= str(a):
            out.append({"id": pid(s), "data": r["ds"], "fatto": "legge_definitiva" if tipo == "legge" else "ddl_approvato", "titolo": r.get("t", ""), "url": pagina(r["d"])})
    out += cambi_gruppo(await _q(f"""PREFIX ocd: <http://dati.camera.it/ocd/>
      SELECT DISTINCT ?s ?g ?da ?t WHERE {{ ?s a osr:Senatore; ocd:aderisce ?a. ?a osr:legislatura {LEG}; osr:gruppo ?g; osr:inizio ?da.
        OPTIONAL {{ ?g osr:denominazione ?dn. ?dn osr:titoloBreve ?t. FILTER NOT EXISTS {{ ?dn osr:fine ?df }} }} }}"""), da, a)
    # relatori al Senato: una nomina e un'approvazione per atto, in commissione o in Aula
    nomine: dict[tuple, dict] = {}
    approvati: dict[tuple, dict] = {}
    for r in await _q(f"""SELECT DISTINCT ?d ?id ?s ?t ?st ?ds ?x ?o WHERE {{ {ddl} FILTER(STRSTARTS(STR(?f), "S.")) ?d osr:idDdl ?id; osr:relatore ?r.
      ?r osr:dataNomina ?x; osr:organo ?o; osr:senatore ?s. {tit} OPTIONAL {{ ?d osr:statoDdl ?st; osr:dataStatoDdl ?ds }} }}"""):
        k = (r["id"], r["s"])
        if k not in nomine or r["x"] < nomine[k]["x"]:
            nomine[k] = r
        if r["o"] == "assemblea" and (r.get("st") or "").lower().startswith("appr") and (k not in approvati or r["ds"] < approvati[k]["ds"]):
            approvati[k] = r
    for fatto, insieme, quando in (("relatore_nomina", nomine, "x"), ("relatore_approvato", approvati, "ds")):
        out += [{"id": pid(r["s"]), "data": r[quando], "fatto": fatto, "titolo": r.get("t", ""), "url": pagina(r["d"])}
                for r in insieme.values() if str(da) <= r[quando] <= str(a)]
    # il primo firmatario è l'iniziativa con suffisso "-1"
    for r in await _q(f"""SELECT DISTINCT ?x ?l ?d ?s WHERE {{ ?x a osr:SindacatoIspettivo; osr:legislatura {LEG}; rdfs:label ?l; osr:dataPresentazione ?d; osr:iniziativa ?i.
      ?i osr:senatore ?s. FILTER(STRENDS(STR(?i), "-1")) {fra("?d")} }}"""):
        out.append({"id": pid(r["s"]), "data": r["d"], "fatto": "atti_ispettivi", "titolo": re.sub(r"\s*\(.*$", "", r["l"]), "url": pagina(r["x"])})
    # I dati non dicono se chi parla sta presiedendo: per chi presiede l'Aula (presidente e vicepresidenti) gli interventi
    # aprono quasi sempre la discussione, quindi non si contano. Si riconoscono dalle votazioni che hanno presieduto.
    presiede = {r["s"] for r in await _q(f"""SELECT DISTINCT ?s WHERE {{ ?v a osr:Votazione; osr:presidente ?s; osr:seduta ?se. ?se osr:dataSeduta ?d.
      FILTER(STR(?d) >= "{da - timedelta(days=90)}" && STR(?d) <= "{a}") }}""")}
    for r in await _q(f"""SELECT ?s ?d (COUNT(DISTINCT ?x) AS ?n) (MIN(STR(?x)) AS ?u) WHERE {{ ?s osr:interviene ?x. ?x osr:seduta ?se. ?se a osr:SedutaAssemblea; osr:dataSeduta ?d.
      {fra("?d")} }} GROUP BY ?s ?d"""):
        if r["s"] in presiede:
            continue
        n = int(r["n"])
        out.append({"id": pid(r["s"]), "data": r["d"], "fatto": "giorno_intervento_aula", "titolo": "1 intervento" if n == 1 else f"{n} interventi", "url": pagina(r["u"])})
    return sorted(out, key=lambda x: (x["data"], x["id"], x["fatto"], x["url"]))


def righe(giorni: list[dict], atti: list[dict], senatori: dict[str, dict]) -> list[dict]:
    """Righe per il calcolo dei punti: una per senatore e giorno. Chi non compare in nessun elenco è assente.
    Chi entra a legislatura iniziata ("inizio") si conta dal giorno dopo: quel giorno può essere stato proclamato a seduta aperta."""
    fatti: dict[tuple, collections.Counter] = collections.defaultdict(collections.Counter)
    for g in giorni:
        for s in senatori:
            if g["data"] <= senatori[s].get("inizio", ""):
                continue
            c = g["presenze"].get(s, {})
            fatti[s, g["data"]].update({"presenti": c.get("presenti", 0), "validi": g["votazioni"] - c.get("missioni", 0)})
        for p in g["prove"]:
            if g["data"] > senatori.get(p["id"], {}).get("inizio", ""):
                fatti[p["id"], g["data"]][p["fatto"]] += 1
    for x in atti:
        fatti[x["id"], x["data"]][x["fatto"]] += 1
    return [{"id": s, **senatori[s], "data": d, "fatti": dict(c)} for (s, d), c in sorted(fatti.items()) if s in senatori]
