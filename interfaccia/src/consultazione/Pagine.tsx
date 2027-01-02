import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { colorePunti, dataBreve, dataLunga, dataPiena, media, punti, senzaAccenti, spostaGiorni, useDeputati, useIndice, useScheda, type Evento, type Indice, type Scheda, type Senatore } from "./dati";
import { Attesa, Titolo, Tondo } from "./Struttura";

const RIGA = "flex items-center gap-3 px-3 py-2.5 hover:bg-paper-toned";
const ELENCO = "divide-y divide-rule overflow-hidden rounded-[14px] border-[1.5px] border-ink bg-white";

function RigaSenatore({ s, valore }: { s: Senatore; valore?: number }) {
  return (
    <li>
      <Link to={`/senatori/${s.id}`} className={RIGA}>
        <span className="num w-8 shrink-0 text-right text-sm text-muted-ink">{s.posizione}</span>
        <Tondo p={s} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{s.nome} {s.cognome}</span>
          <span className="block truncate text-[13px] text-muted-ink">{s.gruppo}{s.capogruppo && ", capogruppo"}</span>
        </span>
        <span className="text-right">
          <span className={cn("num block text-lg leading-tight", valore !== undefined && colorePunti(valore))}>{valore === undefined ? s.punti : punti(valore)}</span>
          <span className="block text-[12px] text-muted-ink">{valore === undefined && s.presenza !== null ? `${s.presenza}% voti` : "punti"}</span>
        </span>
      </Link>
    </li>
  );
}

function Esito({ e }: { e: Evento }) {
  return (
    <li>
      <a href={e.url} target="_blank" rel="noreferrer" className="flex items-start gap-3 px-3 py-3 hover:bg-paper-toned">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug">{e.titolo}</span>
          {e.esito && <span className={cn("text-[13px] font-bold capitalize", e.esito.startsWith("approv") ? "text-emerald" : "text-coral")}>{e.esito}</span>}
        </span>
        <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-cobalt" aria-label="Pagina ufficiale" />
      </a>
    </li>
  );
}

export function Home() {
  const { data: d, isError } = useIndice();
  if (!d) return <Attesa errore={isError} />;
  const ultima = d.sedute[0];
  const migliori = [...d.senatori].sort((a, b) => b.ultimo - a.ultimo || a.posizione - b.posizione).slice(0, 5);
  return (
    <>
      <div className="mb-8 max-w-3xl">
        <h1 className="font-serif text-[36px] font-black leading-[1.05] sm:text-[54px]">Il Parlamento, un punto alla volta</h1>
        <p className="mt-3 text-[17px] leading-relaxed text-muted-ink">
          Ogni senatore fa punti con quello che fa davvero: presenze, voti, leggi, interrogazioni, interventi. Ogni atto rimanda alla pagina ufficiale del Senato.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/senatori" className="btn-ink">Guarda la classifica</Link>
          <Link to="/punteggi" className="btn-paper">Come si fanno i punti</Link>
        </div>
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="min-w-0">
          <h2 className="mb-3 font-serif text-2xl font-black">I primi dal {dataPiena(d.dal)}</h2>
          <ol className={ELENCO}>{d.senatori.slice(0, 10).map((s) => <RigaSenatore key={s.id} s={s} />)}</ol>
          <p className="mt-2 text-[13px] text-muted-ink">{d.giornate} giornate d'Aula e {d.votazioni} votazioni, fino al {dataPiena(d.al)}.</p>
        </section>
        {ultima && (
          <section className="min-w-0 space-y-4">
            <h2 className="font-serif text-2xl font-black">Ultima seduta con voti: {dataLunga(ultima.data)}</h2>
            {ultima.eventi.length > 0 && <ul className={ELENCO}>{ultima.eventi.map((e) => <Esito key={e.url} e={e} />)}</ul>}
            <h3 className="pt-1 font-serif text-lg font-black">Chi ha fatto più punti quel giorno</h3>
            <ol className={ELENCO}>{migliori.map((s) => <RigaSenatore key={s.id} s={s} valore={s.ultimo} />)}</ol>
          </section>
        )}
      </div>
    </>
  );
}

const ORDINI = { punti: "Punti", presenza: "Partecipazione ai voti", cognome: "Cognome" } as const;
const CAMPO = "min-h-[44px] w-full rounded-[12px] border-[1.5px] border-ink bg-white px-3 text-[15px]";

function Cerca({ valore, cambia }: { valore: string; cambia: (v: string) => void }) {
  return (
    <label className="relative block flex-1">
      <span className="sr-only">Cerca per nome</span>
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
      <input type="search" value={valore} onChange={(e) => cambia(e.target.value)} placeholder="Cerca per nome" className={cn(CAMPO, "pl-9")} />
    </label>
  );
}

function Scelta({ nome, valore, cambia, opzioni }: { nome: string; valore: string; cambia: (v: string) => void; opzioni: [string, string][] }) {
  return (
    <label className="sm:w-60">
      <span className="sr-only">{nome}</span>
      <select value={valore} onChange={(e) => cambia(e.target.value)} className={CAMPO}>{opzioni.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
    </label>
  );
}

export function Classifica() {
  const { data: d, isError } = useIndice();
  const [params, setParams] = useSearchParams();
  const cerca = params.get("cerca") ?? "", gruppo = params.get("gruppo") ?? "", ordine = params.get("ordine") ?? "punti";
  const imposta = (k: string, v: string) => setParams((p) => { if (v) p.set(k, v); else p.delete(k); return p; }, { replace: true });
  if (!d) return <Attesa errore={isError} />;
  const ammesso = (s: { nome: string; cognome: string; gruppo: string }) =>
    (!gruppo || s.gruppo === gruppo) && senzaAccenti(`${s.nome} ${s.cognome} ${s.nome}`).includes(senzaAccenti(cerca.trim()));
  const righe = d.senatori.filter(ammesso);
  if (ordine === "presenza") righe.sort((a, b) => (b.presenza ?? -1) - (a.presenza ?? -1) || a.posizione - b.posizione);
  if (ordine === "cognome") righe.sort((a, b) => a.cognome.localeCompare(b.cognome, "it"));
  const fuori = d.fuori.filter(ammesso);
  const gruppi = [...new Set(d.senatori.map((s) => s.gruppo))].sort((a, b) => a.localeCompare(b, "it"));
  return (
    <>
      <Titolo sotto={`Punti dal ${dataPiena(d.dal)} al ${dataPiena(d.al)}. La percentuale indica a quante votazioni ha partecipato, missioni escluse.`}>Classifica del Senato</Titolo>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <Cerca valore={cerca} cambia={(v) => imposta("cerca", v)} />
        <Scelta nome="Gruppo" valore={gruppo} cambia={(v) => imposta("gruppo", v)} opzioni={[["", "Tutti i gruppi"], ...gruppi.map((g): [string, string] => [g, g])]} />
        <Scelta nome="Ordina per" valore={ordine} cambia={(v) => imposta("ordine", v === "punti" ? "" : v)} opzioni={Object.entries(ORDINI).map(([k, t]) => [k, `Ordina: ${t}`])} />
      </div>
      <p className="mb-2 text-[13px] text-muted-ink" role="status">{righe.length === 1 ? "1 senatore" : `${righe.length} senatori`}</p>
      {righe.length > 0 && <ol className={ELENCO}>{righe.map((s) => <RigaSenatore key={s.id} s={s} />)}</ol>}
      {fuori.length > 0 && (
        <section className="mt-8">
          <h2 className="font-serif text-2xl font-black">Fuori classifica</h2>
          <p className="mb-3 mt-1 max-w-prose text-[15px] text-muted-ink">I ministri avranno un punteggio proprio, basato sugli atti del governo. Sottosegretari e viceministri, presidente del Senato e senatori a vita non fanno punti.</p>
          <ul className={ELENCO}>
            {fuori.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-3 py-2.5">
                <Tondo p={s} size={34} />
                <span className="min-w-0 flex-1"><span className="block truncate font-bold">{s.nome} {s.cognome}</span><span className="block text-[13px] text-muted-ink">{s.fuori}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

const NOTE: Record<string, string> = { favorevole: "voto a favore", contrario: "voto contrario", astenuto: "astensione" };

function Settimane({ s, d }: { s: Scheda; d: Indice }) {
  const settimane = s.settimane ?? [];
  const ultima = Math.max(0, d.ultima_seduta ? d.settimane.findLastIndex((w) => w <= d.ultima_seduta!) : d.settimane.length - 1);
  const [n, setN] = useState(ultima);
  const max = Math.max(1, ...settimane.map(Math.abs));
  const inizio = d.settimane[n], fine = spostaGiorni(inizio, 6);
  const righe = Object.entries(s.categorie).filter(([c, p]) => c !== "Gruppo" || p[n] !== 0);
  const delSenato = (c: string) => media(d.categorie[c][n] / d.senatori.length);
  return (
    <section>
      <h2 className="mb-2 font-serif text-xl font-black">Settimana per settimana</h2>
      <div className="flex items-end gap-1">
        {settimane.map((p, i) => (
          <button key={d.settimane[i]} type="button" onClick={() => setN(i)} aria-pressed={i === n} aria-label={`Settimana dal ${dataBreve(d.settimane[i])}: ${p} punti`}
            className={cn("flex min-h-[92px] min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-[4px]", i === n && "bg-paper-toned")}>
            <span className={cn("num text-[11px]", i === n && "font-bold")}>{p}</span>
            <span className={cn("w-full rounded-t-[3px]", p < 0 ? "bg-coral" : "bg-ink", i !== n && "opacity-40")} style={{ height: Math.max(2, (Math.abs(p) / max) * 64) }} />
          </button>
        ))}
      </div>
      <div className="mt-3" aria-live="polite">
        <h3 className="font-sans text-[15px] font-bold">Dal {dataBreve(inizio)} al {dataBreve(fine)}</h3>
        <table className="mt-1 w-full text-[15px]">
          <thead><tr className="text-right text-[12px] text-muted-ink"><th scope="col" className="text-left font-normal">Punti, media settimanale</th><th scope="col" className="w-16 font-normal">Senatore</th><th scope="col" className="w-16 font-normal">Senato</th></tr></thead>
          <tbody className="divide-y divide-rule border-t border-rule">
            {righe.map(([c, p]) => <tr key={c}><th scope="row" className="py-1.5 text-left font-normal">{c}</th><td className="num text-right">{media(p[n])}</td><td className="num text-right text-muted-ink">{delSenato(c)}</td></tr>)}
            <tr className="font-bold"><th scope="row" className="py-1.5 text-left">Punteggio medio</th><td className="num text-right">{media(settimane[n])}</td><td className="num text-right text-muted-ink">{media(Object.values(d.categorie).reduce((t, x) => t + x[n], 0) / d.senatori.length)}</td></tr>
          </tbody>
        </table>
        <p className="mt-1 text-[13px] text-muted-ink">Punti della settimana divisi per 7 giorni.{spostaGiorni(fine, 7) > d.al && " Valori provvisori: i dati possono ancora cambiare."}</p>
      </div>
    </section>
  );
}

export function SchedaSenatore() {
  const { id = "" } = useParams();
  const { data: s, isError } = useScheda(id);
  const { data: d } = useIndice();
  const [tutti, setTutti] = useState(false);
  if (!s || !d) return <Attesa errore={isError} />;
  const giorni = [...new Set(s.dettaglio.map((x) => x.data))];
  const visibili = tutti ? giorni : giorni.slice(0, 6);
  return (
    <>
      <Link to="/senatori" className="mb-4 inline-flex items-center gap-1 text-sm font-bold text-cobalt"><ArrowLeft className="h-4 w-4" /> Classifica</Link>
      <div className="mb-6 flex items-center gap-4">
        <Tondo p={s} size={68} />
        <div className="min-w-0">
          <h1 className="font-serif text-[30px] font-black leading-tight sm:text-[40px]">{s.nome} {s.cognome}</h1>
          <p className="text-[15px] text-muted-ink">{s.gruppo}{s.capogruppo && ", capogruppo"}{s.regione && ` · ${s.regione}`}</p>
          {s.dal && <p className="text-[15px] text-muted-ink">In carica dal {dataPiena(s.dal)}: i punti si contano dal giorno dopo.</p>}
        </div>
      </div>
      {s.fuori ? <p className="card-ink p-4">{s.fuori}. Per ora non ha un punteggio.</p> : (
        <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
          <div className="min-w-0 space-y-6">
            <dl className="card-ink grid grid-cols-3 divide-x divide-rule py-3 text-center">
              {([["Punti", s.punti], ["Posizione", `${s.posizione}ª`], ["Voti", s.presenza === null ? "–" : `${s.presenza}%`]] as const).map(([k, v]) => (
                <div key={k} className="flex flex-col-reverse"><dt className="text-[13px] text-muted-ink">{k}</dt><dd className="num text-2xl">{v}</dd></div>
              ))}
            </dl>
            <section>
              <h2 className="mb-2 font-serif text-xl font-black">Da dove vengono i punti</h2>
              <ul className="divide-y divide-rule">
                {Object.entries(s.voci).map(([v, n]) => <li key={v} className="flex justify-between gap-3 py-2 text-[15px]"><span>{v}</span><span className={cn("num", colorePunti(n))}>{punti(n)}</span></li>)}
              </ul>
              {(s.voci["Giornata d'Aula"] ?? 0) < 0 && <p className="mt-2 text-[13px] text-muted-ink">Il Senato pubblica le assenze, non il motivo: possono dipendere anche da salute o famiglia.</p>}
            </section>
            <Settimane s={s} d={d} />
            <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-bold text-cobalt">Scheda nei dati del Senato <ExternalLink className="h-4 w-4" /></a>
          </div>
          <section className="min-w-0">
            <h2 className="mb-3 font-serif text-xl font-black">Giorno per giorno</h2>
            {giorni.length === 0 && <p className="text-muted-ink">Nessun punto in questo periodo.</p>}
            <div className="space-y-4">
              {visibili.map((g) => {
                const righe = s.dettaglio.filter((x) => x.data === g);
                const tot = righe.reduce((t, x) => t + x.punti, 0);
                return (
                  <div key={g} className={ELENCO}>
                    <div className="flex justify-between bg-paper-toned px-3 py-2 font-bold"><h3 className="font-sans first-letter:uppercase">{dataLunga(g)}</h3><span className={cn("num", colorePunti(tot))}>{punti(tot)}</span></div>
                    {righe.map((x) => (
                      <div key={x.voce} className="flex gap-3 px-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] font-semibold">{x.voce}{x.votazioni !== undefined && <span className="font-normal text-muted-ink">, {x.presenti} votazioni su {x.votazioni}</span>}</p>
                          {x.atti.map((a) => (
                            <a key={a.url + a.titolo} href={a.url} target="_blank" rel="noreferrer" className="mt-1 block text-[14px] leading-snug text-cobalt underline-offset-2 hover:underline">
                              {a.titolo || "Atto ufficiale"}{a.nota && <span className="text-muted-ink"> ({NOTE[a.nota] ?? a.nota})</span>}
                            </a>
                          ))}
                        </div>
                        <span className={cn("num", colorePunti(x.punti))}>{punti(x.punti)}</span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            {giorni.length > visibili.length && <button className="btn-paper mt-4" onClick={() => setTutti(true)}>Mostra tutti i {giorni.length} giorni</button>}
          </section>
        </div>
      )}
    </>
  );
}

export function Sedute() {
  const { data: d, isError } = useIndice();
  if (!d) return <Attesa errore={isError} />;
  return (
    <>
      <Titolo sotto="Le giornate d'Aula con votazioni e i voti che valgono punti: finali e di fiducia.">Sedute del Senato</Titolo>
      <div className="space-y-6">
        {d.sedute.map((g) => (
          <section key={g.data}>
            <h2 className="mb-2 font-serif text-xl font-black first-letter:uppercase">{dataLunga(g.data)} <span className="font-sans text-sm font-semibold text-muted-ink">{g.votazioni === 1 ? "1 votazione" : `${g.votazioni} votazioni`}</span></h2>
            {g.eventi.length ? <ul className={ELENCO}>{g.eventi.map((e) => <Esito key={e.url} e={e} />)}</ul> : <p className="text-[15px] text-muted-ink">Nessun voto finale o di fiducia.</p>}
          </section>
        ))}
      </div>
    </>
  );
}

export function Deputati() {
  const { data: d, isError } = useDeputati();
  const [cerca, setCerca] = useState("");
  if (!d) return <Attesa errore={isError} />;
  const righe = d.deputati.filter((p) => senzaAccenti(`${p.nome} ${p.cognome} ${p.nome}`).includes(senzaAccenti(cerca.trim()))).sort((a, b) => a.cognome.localeCompare(b.cognome, "it"));
  return (
    <>
      <Titolo sotto={`Qui i punti non ci sono ancora: l'archivio dei dati della Camera è chiuso per manutenzione, con riapertura annunciata entro il 25 gennaio 2027. Elenco e gruppi al ${dataPiena(d.data)}.`}>Deputati</Titolo>
      <div className="mb-3 flex"><Cerca valore={cerca} cambia={setCerca} /></div>
      <p className="mb-2 text-[13px] text-muted-ink" role="status">{righe.length === 1 ? "1 deputato" : `${righe.length} deputati`}</p>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-6 sm:grid-cols-2">
        {righe.map((p) => (
          <li key={p.id} className="flex min-w-0 items-center gap-3 border-b border-rule py-2">
            <Tondo p={p} size={34} /><span className="min-w-0 flex-1"><span className="block truncate font-bold">{p.nome} {p.cognome}</span><span className="block text-[13px] text-muted-ink">{p.gruppo}</span></span>
          </li>
        ))}
      </ul>
    </>
  );
}

const TABELLA: [string, string, string][] = [
  ["Giornata d'Aula, almeno 90% dei voti", "+3", "Le missioni non contano nel calcolo"],
  ["Giornata d'Aula, dal 70% a meno del 90%", "+2", ""],
  ["Giornata d'Aula, dal 50% a meno del 70%", "+1", ""],
  ["Giornata d'Aula, assenza a tutti i voti", "−3", "Non vale per chi è in missione"],
  ["Voto finale su una legge", "+1", "Uguale per chi vota a favore, contro o si astiene. Massimo 4 punti al giorno con la riga sotto"],
  ["Voto di fiducia, sul bilancio o sulla Costituzione", "+2", "Anche qui non conta come si vota"],
  ["Disegno di legge presentato", "+4", "Solo il primo firmatario, massimo 2 al mese"],
  ["Suo disegno di legge approvato da una Camera", "+10", "Solo il primo firmatario"],
  ["Suo disegno di legge diventato legge", "+20", "Al posto dei 10 punti di quel passaggio"],
  ["Nomina a relatore", "+3", "Una volta per atto"],
  ["Atto di cui è relatore approvato in Aula", "+5", ""],
  ["Interrogazione o mozione presentata", "+2", "Solo il primo firmatario, una al giorno"],
  ["Giorno con almeno un intervento in Aula", "+2", "Conta il giorno, non il numero di interventi. Non vale per chi presiede l'Aula"],
  ["Cambio di gruppo", "−5", "Dalla data ufficiale di adesione al nuovo gruppo"],
];

export function Punteggi() {
  return (
    <>
      <Titolo sotto="Si premia chi partecipa e lavora, non chi vota in un certo modo.">Come si fanno i punti</Titolo>
      <ul className={ELENCO}>
        {TABELLA.map(([voce, p, nota]) => (
          <li key={voce} className="flex items-center gap-4 px-4 py-3">
            <span className="min-w-0 flex-1"><span className="block font-semibold">{voce}</span>{nota && <span className="block text-[14px] text-muted-ink">{nota}</span>}</span>
            <span className={cn("num text-xl", p.startsWith("+") ? "text-emerald" : "text-coral")}>{p}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 max-w-prose space-y-3 text-[15px] leading-relaxed">
        <p><b>Da dove arrivano i dati.</b> Dal portale dei dati aperti del Senato. Nelle schede ogni atto rimanda alla sua pagina ufficiale; le presenze sono contate da noi sulle votazioni del giorno.</p>
        <p><b>Le medie settimanali.</b> Nella scheda di ogni senatore i punti della settimana, da lunedì a domenica, sono divisi per 7 e raccolti in cinque categorie: Votazioni, Leggi, Interrogazioni, Interventi e Gruppo. Gruppo compare solo nella settimana di un cambio. Le categorie dicono di che attività si tratta, non se è stata fatta bene.</p>
        <p><b>Che cosa manca.</b> I punti dei deputati e quelli dei ministri. Il Senato pubblica le assenze ma non il motivo, quindi qui pesano tutte allo stesso modo, missioni escluse. I dati del Senato non dicono se chi parla sta presiedendo: per questo gli interventi di presidente e vicepresidenti non danno punti, nemmeno quando parlano da senatori. I punti possono essere corretti nei 7 giorni successivi.</p>
      </div>
    </>
  );
}
