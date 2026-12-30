"""Voti nominali della Camera dall'archivio web ufficiale (documenti.camera.it), finché dati.camera.it/sparql è chiuso.

Il sito rifiuta con 403 le richieste ravvicinate: qui si scarica una pagina alla volta, con pausa e nuovi tentativi.
Ogni votazione è una pagina, quindi una seduta da 200 voti richiede circa un'ora. `massimo` limita le
votazioni ordinarie lette in un giorno (scelte a distanza regolare); quelle finali e di fiducia si leggono sempre.

I titoli sono provvisori: non dicono chi firma emendamenti e ordini del giorno, che quindi qui non si attribuiscono.
"""

import asyncio
import html
import re
import sys
from datetime import date

import httpx

from etl.matching import fold
from etl.opendata import LEG, UA, fetch_camera_ids

BASE = "https://documenti.camera.it/apps/votazioni/votazionitutte/"
PAUSA = 15.0  # secondi tra una richiesta e la successiva: con 4-5 i rifiuti aumentano fino a bloccare quasi tutto
TIPI = {"favorevole": "Favorevole", "contrario": "Contrario", "astenuto": "Astensione", "astensione": "Astensione",
        "in missione": "In missione", "non ha partecipato": "Non ha partecipato", "presidente di turno": "Presidente di turno",
        "ha votato": "Ha votato"}  # "Ha votato": scrutinio segreto


def _testo(s: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def leggi_elenco(page: str) -> tuple[int, list[str]]:
    """Pagina dei risultati → (votazioni trovate, riferimenti "seduta_numero" elencati in questa pagina)."""
    if "Non esistono votazioni" in page:
        return 0, []
    m = re.search(r"Trovat[ae]\s*(?:<[^>]+>\s*)*(\d+)", page)
    if not m:
        raise ValueError("elenco votazioni non riconosciuto")
    return int(m.group(1)), list(dict.fromkeys(re.findall(r"RifVotazione=(\d+_\d+)", page)))


def leggi_scheda(page: str) -> dict:
    """Scheda di dettaglio → titolo, data, esito e voto di ogni deputato. Errore se la pagina non è completa."""
    num = re.search(r"Votazione nominale n\.\s*(\d+)", page)
    seduta = re.search(r"del\s*<strong>(\d\d)/(\d\d)/(\d{4})</strong>\s*seduta n\.\s*<strong>(\d+)", page)
    titolo = re.search(r"<h4>(.*?)</h4>", page, re.S)
    righe = re.findall(r"<tr>\s*<td>(.*?)</td>\s*<td>(.*?)</td>\s*<td>(.*?)</td>\s*</tr>", page, re.S)
    magg = re.search(r'name: "maggioranza", data: \[(\d+)\]', page)
    favore = re.search(r'name: "favorevoli", data: \[(\d+)\]', page)
    if not (num and seduta and titolo and righe and magg and favore):
        raise ValueError("scheda votazione non riconosciuta")
    voti = []
    for nome, gruppo, voto in righe:
        tipo = TIPI.get(_testo(voto).lower())
        if not tipo:
            raise ValueError(f"tipo di voto sconosciuto: {_testo(voto)[:40]}")
        voti.append({"name": _testo(nome), "group": _testo(gruppo), "type": tipo})
    g, m, a, s = seduta.groups()
    t = re.sub(r"\s*\(titolo provvisorio\)", "", _testo(titolo.group(1)))
    return {"ref": f"{s}_{num.group(1)}", "date": f"{a}-{m}-{g}", "title": t, "votes": voti,
            "approved": int(favore.group(1)) >= int(magg.group(1)) > 0,
            "final": "voto finale" in t.lower(), "fiducia": "fiducia" in t.lower()}


def presenze(schede: list[dict]) -> dict[str, dict[str, int]]:
    """{nome: {valid, attended, mission}}: missione fuori dal conto, presidente di turno presente."""
    out: dict[str, dict[str, int]] = {}
    for s in schede:
        for v in s["votes"]:
            c = out.setdefault(v["name"], {"valid": 0, "attended": 0, "mission": 0})
            if v["type"] == "In missione":
                c["mission"] += 1
                continue
            c["valid"] += 1
            c["attended"] += v["type"] != "Non ha partecipato"
    return out


def campiona(refs: list[str], massimo: int | None) -> list[str]:
    if massimo is None or len(refs) <= massimo:
        return refs
    return [refs[int((i + .5) * len(refs) / massimo)] for i in range(massimo)]


DIMINUTIVI = {"AMICH ENZO": "Vincenzo Amich"}  # nome in Aula → nome negli atti, quando nemmeno le iniziali coincidono


def _solo_cognome(riga: str, ids: dict[str, str]) -> set[tuple[str, str]]:
    """Per "PROVENZANO GIUSEPPE" / "Giuseppe Luciano Calogero Provenzano" e "SCHLEIN ELLY" / "Elena Ethel Schlein":
    stesso cognome e almeno un'iniziale dei nomi in comune."""
    out = set()
    for nome, pid in ids.items():
        parti = fold(nome).split()
        for k in range(1, len(parti)):
            cognome = " ".join(parti[k:]) + " "
            if riga.startswith(cognome) and {x[0] for x in parti[:k]} & {x[0] for x in riga[len(cognome):].split()}:
                out.add((pid, nome))
    return out


def abbina(votanti: list[dict], ids: dict[str, str]) -> tuple[list[dict], list[str]]:
    """Votanti ("DE ROSSI MARIO") + codici per nome ("Mario De Rossi") → schede anagrafiche e nomi rimasti senza codice.
    Un nome che corrisponde a più codici resta senza: meglio nessun punto che punti alla persona sbagliata."""
    per_nome: dict[frozenset, set[tuple[str, str]]] = {}
    for nome, pid in ids.items():
        per_nome.setdefault(frozenset(fold(nome).split()), set()).add((pid, nome))
    out, senza = [], []
    for v in votanti:
        riga = fold(DIMINUTIVI.get(v["name"], v["name"]))
        trovati = per_nome.get(frozenset(riga.split()), set()) or _solo_cognome(riga, ids)
        if len({pid for pid, _ in trovati}) != 1:
            senza.append(v["name"])
            continue
        pid, nome = min(trovati)
        parti = nome.split()
        # il cognome è la coda del nome che apre anche la riga dell'archivio
        k = next((k for k in range(1, len(parti)) if fold(v["name"]).startswith(fold(" ".join(parti[k:])) + " ")), len(parti) - 1)
        out.append({"camera_uri": f"http://dati.camera.it/ocd/deputato.rdf/d{pid}_{LEG}", "camera_id": pid,
                    "first_name": " ".join(parti[:k]), "last_name": " ".join(parti[k:]), "party_group": v["group"], "party_group_id": None,
                    "nome_aula": v["name"],
                    "constituency": None, "photo_url": None, "official_url": f"https://www.camera.it/deputati/elenco/{pid}"})
    return out, senza


class Archivio:
    """`rete` serve solo ai test."""

    def __init__(self, pausa: float = PAUSA, tentativi: int = 5, rete: httpx.AsyncBaseTransport | None = None):
        self.pausa, self.tentativi, self.rete = pausa, tentativi, rete

    async def pagina(self, url: str, leggi):
        """Scarica e interpreta; ripete con attese crescenti su errore o pagina incompleta."""
        for i in range(self.tentativi):
            await asyncio.sleep(self.pausa * (i + 1))
            try:
                async with httpx.AsyncClient(headers={"User-Agent": UA}, timeout=60, transport=self.rete) as c:
                    r = await c.get(BASE + url)
                r.raise_for_status()
                return leggi(r.text)
            except (httpx.HTTPError, ValueError) as exc:
                err = exc
        raise err

    async def elenco(self, day: date, natura: str = "") -> list[str]:
        """Tutti i riferimenti del giorno, in ordine crescente."""
        q = f"risultatiDB.asp?action=Votazioni&Legislatura={LEG}&CDDGIORNO={day.day}&CDDMESE={day.month}&CDDANNO={day.year}&CDDNATURA={natura}&PagCorr="
        totale, refs = await self.pagina(q + "1", leggi_elenco)
        # Le schede sono in ordine decrescente: se la prima è la n. `totale`, la giornata è una sola seduta numerata da 1.
        if totale > len(refs) and int(refs[0].split("_")[1]) == totale:
            seduta = refs[0].split("_")[0]
            return [f"{seduta}_{n}" for n in range(1, totale + 1)]
        pag = 1
        while len(refs) < totale:
            pag += 1
            nuovi = [x for x in (await self.pagina(q + str(pag), leggi_elenco))[1] if x not in refs]
            if not nuovi:
                raise ValueError(f"elenco incompleto: {len(refs)} votazioni su {totale}")
            refs += nuovi
        return sorted(refs, key=lambda x: [int(n) for n in x.split("_")])

    async def giorno(self, day: date, massimo: int | None = None, salvate: dict[str, dict] | None = None) -> dict:
        """Schede del giorno. `salvate` evita di riscaricare; viene aggiornato a ogni scheda letta."""
        salvate = {} if salvate is None else salvate
        refs = await self.elenco(day)
        if not refs:
            return {"total": 0, "schede": []}
        finali, fiducie = await self.elenco(day, "FINALE"), await self.elenco(day, "FIDUCIA")
        speciali = set(finali) | set(fiducie)
        scelte = speciali | set(campiona([r for r in refs if r not in speciali], massimo))
        out = []
        for r in (x for x in refs if x in scelte):
            if r not in salvate:
                s = await self.pagina(f"schedaVotazione.asp?Legislatura={LEG}&tipo=dettaglio&RifVotazione={r}", leggi_scheda)
                if s["ref"] != r or s["date"] != day.isoformat():
                    raise ValueError(f"scheda {r}: ricevuta {s['ref']} del {s['date']}")
                salvate[r] = {**s, "final": r in finali, "fiducia": r in fiducie}
            out.append(salvate[r])
        return {"total": len(refs), "schede": out}

    async def ultimi_votanti(self) -> list[dict]:
        """Deputati in carica all'ultimo voto finale pubblicato, con il gruppo di quel momento."""
        q = f"risultatiFinStream.asp?Legislatura={LEG}&PAGESIZE=10&CDDNATURA=FINALE&PagCorr=1"
        _, refs = await self.pagina(q, leggi_elenco)
        s = await self.pagina(f"schedaVotazione.asp?Legislatura={LEG}&tipo=dettaglio&RifVotazione={refs[0]}", leggi_scheda)
        return s["votes"]


async def fetch_deputies() -> list[dict]:
    """Riserva per `opendata.fetch_deputies`. Chi non ha mai firmato un atto non ha codice e resta fuori."""
    votanti = await Archivio().ultimi_votanti()
    out, senza = abbina(votanti, await fetch_camera_ids())
    if senza:
        print(f"ATTENZIONE deputati senza codice: {', '.join(senza)}", file=sys.stderr)
    return out


async def fetch_camera_day(day: date, registry: list[dict], massimo: int | None = None) -> dict:
    """Stessa forma di `opendata.fetch_camera_day`, dall'archivio web."""
    r = await Archivio().giorno(day, massimo)
    return giornata(r["schede"], registry)


def giornata(schede: list[dict], registry: list[dict]) -> dict:
    uri = {frozenset(fold(n).split()): p["camera_uri"] for p in registry if p.get("camera_uri")
           for n in (f"{p['first_name']} {p['last_name']}", p.get("nome_aula") or "") if n}
    trova = lambda nome: uri.get(frozenset(fold(nome).split()))  # noqa: E731
    votazioni, special = [], {}
    for s in schede:
        seduta, num = s["ref"].split("_")
        # stesso identificativo del portale dati, così il passaggio da una fonte all'altra non duplica gli eventi
        u = f"http://dati.camera.it/ocd/votazione.rdf/vs{LEG}_{int(seduta):03d}_{int(num):03d}"
        votazioni.append({"uri": u, "title": s["title"], "approved": s["approved"], "final": s["final"], "fiducia": s["fiducia"]})
        if s["final"] or s["fiducia"]:
            special[u] = {trova(v["name"]): v["type"] for v in s["votes"] if trova(v["name"])}
    counts = {trova(n): c for n, c in presenze(schede).items() if trova(n)}
    return {"votazioni": votazioni, "counts": counts, "special": special}
