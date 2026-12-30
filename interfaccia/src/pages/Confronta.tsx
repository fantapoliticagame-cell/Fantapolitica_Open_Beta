import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeftRight, ExternalLink, Search, X, Trophy } from "lucide-react";
import { Avatar } from "@/components/game/Avatar";
import { AttendanceBar, PoliticianSheet } from "@/components/game/PoliticianSheet";
import { usePolitician, usePoliticians } from "@/lib/hooks";
import { ROLE_LABEL, STATUS_META, fmtDay, fmtPts, ptsColor } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PoliticianDetail } from "@/lib/types";

type Side = "a" | "b";

/** Search box that picks one politician for a comparison column. */
function Picker({ side, exclude, onPick }: { side: Side; exclude?: string | null; onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const { data, isFetching } = usePoliticians({ q, limit: 6, sort: "price_desc" });
  const items = (data?.items ?? []).filter((p) => p.id !== exclude);
  return (
    <div className="card-ink p-3" data-testid={`compare-picker-${side}`}>
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca per nome o cognome" autoFocus={side === "a"}
          className="w-full rounded-[10px] border-[1.5px] border-ink bg-white py-2 pl-9 pr-3 text-sm outline-none transition-shadow duration-150 focus:ring-2 focus:ring-gold"
          data-testid={`compare-search-${side}`} />
      </label>
      <p className="mt-2 text-[11px] font-semibold text-muted-ink">{q ? (isFetching ? "Ricerca…" : `${data?.total ?? 0} risultati`) : "I più quotati · oppure cerca"}</p>
      <ul className="mt-1.5 space-y-1">
        {items.map((p) => (
          <li key={p.id}>
            <button onClick={() => onPick(p.id)} className="flex w-full items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left transition-colors duration-150 hover:bg-gold-bg" data-testid={`compare-pick-${side}-${p.id}`}>
              <Avatar p={p} size={30} showStatus={false} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-serif text-[14px] font-bold">{p.full_name}</span>
                <span className="block truncate text-[11px] text-muted-ink">{p.gov_title ?? ROLE_LABEL[p.role]} · {p.party_group}</span>
              </span>
              <span className="num text-sm">{p.price}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Head({ p, side, onClear, onOpen }: { p: PoliticianDetail; side: Side; onClear: () => void; onOpen: () => void }) {
  return (
    <div className={cn("card-ink relative flex items-center gap-3 p-4 animate-rise", side === "b" && "lg:flex-row-reverse lg:text-right")} data-testid={`compare-head-${side}`}>
      <Avatar p={p} size={56} />
      <div className="min-w-0 flex-1">
        <p className="kicker">{p.gov_title ?? ROLE_LABEL[p.role]}</p>
        <p className="truncate font-serif text-xl font-black leading-tight" data-testid={`compare-name-${side}`}>{p.full_name}</p>
        <p className="truncate text-[12px] text-muted-ink">{p.party_group}{p.constituency ? ` · ${p.constituency}` : ""}</p>
        <button onClick={onOpen} className="mt-1 text-[12px] font-semibold text-cobalt underline-offset-2 hover:underline" data-testid={`compare-open-${side}`}>Apri scheda</button>
      </div>
      <button onClick={onClear} aria-label="Cambia politico" className={cn("absolute top-2 rounded-full p-1 text-muted-ink transition-colors hover:bg-paper-toned hover:text-ink", side === "a" ? "right-2" : "right-2 lg:left-2 lg:right-auto")} data-testid={`compare-clear-${side}`}>
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

interface Row { label: string; hint?: string; a: number | null; b: number | null; show: (v: number | null, p: PoliticianDetail) => React.ReactNode; better?: "high" }

const ROWS: Row[] = [
  { label: "Quotazione", hint: "crediti", a: null, b: null, show: (_v, p) => <><span className="num text-2xl">{p.price}</span> <span className={`num text-xs ${ptsColor(p.price_change)}`}>{p.price_change === 0 ? "stabile" : fmtPts(p.price_change)}</span></> },
  { label: "Media 4 settimane", hint: "pt/settimana", a: null, b: null, better: "high", show: (v) => <span className="num text-2xl">{fmtPts(v ?? 0, false)}</span> },
  { label: "Punti settimana", hint: "in corso", a: null, b: null, better: "high", show: (v) => <span className={`num text-2xl ${ptsColor(v ?? 0)}`}>{fmtPts(v ?? 0)}</span> },
  { label: "Resa per credito", hint: "pt ogni 10 crediti", a: null, b: null, better: "high", show: (v) => <span className="num text-2xl">{(v ?? 0).toFixed(2).replace(".", ",")}</span> },
  { label: "Presenza netta", hint: "escluse missioni", a: null, b: null, better: "high", show: (_v, p) => <div className="w-full"><AttendanceBar pct={p.attendance_pct} valid={p.valid} attended={p.attended} role={p.role} /></div> },
  { label: "Presenza media", hint: "tutte le settimane importate", a: null, b: null, better: "high", show: (v) => <span className="num text-2xl">{v === null ? "—" : `${Math.round(v)}%`}</span> },
  { label: "Bonus/malus presenze", hint: "provvisorio", a: null, b: null, better: "high", show: (v) => <span className={`num text-xl ${ptsColor(v ?? 0)}`}>{fmtPts(v ?? 0)}</span> },
  { label: "Nelle coalizioni", hint: "% giocatori", a: null, b: null, show: (v) => <span className="num text-xl">{v ?? 0}%</span> },
];

function metrics(p: PoliticianDetail): (number | null)[] {
  const att = p.history.map((h) => h.attendance_pct).filter((x): x is number => x !== null);
  const avgAtt = att.length ? att.reduce((s, x) => s + x, 0) / att.length : null;
  return [p.price, p.avg4, p.week_points, p.price ? (p.avg4 / p.price) * 10 : 0, p.attendance_pct, avgAtt, p.attendance_points, p.owners_pct];
}

function Compare({ a, b, onOpen }: { a: PoliticianDetail; b: PoliticianDetail; onOpen: (id: string) => void }) {
  const ma = metrics(a);
  const mb = metrics(b);
  const weeks = [...new Map([...a.history, ...b.history].map((h) => [h.gw, h.label])).entries()].sort(([x], [y]) => x.localeCompare(y)).slice(-8);
  const pts = (p: PoliticianDetail, gw: string) => p.history.find((h) => h.gw === gw)?.points ?? null;
  const max = Math.max(1, ...weeks.flatMap(([gw]) => [Math.abs(pts(a, gw) ?? 0), Math.abs(pts(b, gw) ?? 0)]));
  let winsA = 0;
  let winsB = 0;
  const rows = ROWS.map((r, i) => {
    const va = ma[i];
    const vb = mb[i];
    const lead = r.better && va !== null && vb !== null && va !== vb ? (va > vb ? "a" : "b") : null;
    if (lead === "a") winsA++;
    if (lead === "b") winsB++;
    return { ...r, va, vb, lead };
  });

  return (
    <div className="space-y-5">
      <div className="on-dark card-ink flex items-center justify-center gap-4 bg-ink p-3 text-paper" data-testid="compare-score">
        <Trophy className="h-5 w-5 text-gold" />
        <span className="font-serif text-lg font-black">{a.last_name} <span className="num text-gold">{winsA}</span> – <span className="num text-gold">{winsB}</span> {b.last_name}</span>
        <span className="text-[11px] text-paper/60">voci vinte</span>
      </div>

      <div className="card-ink overflow-hidden" data-testid="compare-table">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-rule last:border-0" data-testid={`compare-row-${r.label.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
            <div className={cn("flex min-h-[64px] items-center justify-end gap-2 px-4 py-3 text-right transition-colors", r.lead === "a" && "bg-emerald/10")}>
              {r.show(r.va, a)}
            </div>
            <div className="w-[128px] border-x border-rule px-2 py-3 text-center lg:w-[180px]">
              <p className="text-[12px] font-bold leading-tight">{r.label}</p>
              {r.hint && <p className="text-[10px] text-muted-ink">{r.hint}</p>}
              {r.lead && <p className="mt-0.5 text-[10px] font-bold text-emerald">{r.lead === "a" ? "◀ meglio" : "meglio ▶"}</p>}
            </div>
            <div className={cn("flex min-h-[64px] items-center gap-2 px-4 py-3 transition-colors", r.lead === "b" && "bg-emerald/10")}>
              {r.show(r.vb, b)}
            </div>
          </div>
        ))}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center border-t border-rule">
          <p className="px-4 py-2 text-right text-[12px] font-bold" style={{ color: STATUS_META[a.status].color }}>● {STATUS_META[a.status].label}</p>
          <p className="w-[128px] border-x border-rule px-2 py-2 text-center text-[12px] font-bold lg:w-[180px]">Stato</p>
          <p className="px-4 py-2 text-[12px] font-bold" style={{ color: STATUS_META[b.status].color }}>● {STATUS_META[b.status].label}</p>
        </div>
      </div>

      {weeks.length > 0 && (
        <section className="card-ink p-4" data-testid="compare-history">
          <div className="mb-3 flex items-center justify-between">
            <p className="kicker">Andamento settimanale</p>
            <div className="flex gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-[3px] border border-ink bg-ink" />{a.last_name}</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-[3px] border border-ink bg-gold" />{b.last_name}</span>
            </div>
          </div>
          <div className="flex h-36 items-end gap-3">
            {weeks.map(([gw, label]) => (
              <div key={gw} className="flex flex-1 flex-col items-center gap-1" title={label}>
                <div className="flex h-28 w-full items-end justify-center gap-1">
                  {[pts(a, gw), pts(b, gw)].map((v, i) => (
                    <div key={i} className="flex w-1/2 max-w-[22px] flex-col items-center justify-end gap-0.5">
                      <span className={`num text-[9px] ${ptsColor(v ?? 0)}`}>{v === null ? "–" : fmtPts(v, false)}</span>
                      <div className={cn("w-full rounded-t-[4px] border border-ink transition-[height] duration-300", i === 0 ? "bg-ink" : "bg-gold", (v ?? 0) < 0 && "bg-coral")}
                        style={{ height: `${Math.max(3, (Math.abs(v ?? 0) / max) * 92)}px` }} />
                    </div>
                  ))}
                </div>
                <span className="truncate text-[9px] font-semibold text-muted-ink">{label.split(" · ")[0]}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[a, b].map((p, i) => (
          <section key={p.id} data-testid={`compare-actions-${i === 0 ? "a" : "b"}`}>
            <p className="kicker mb-2">Ultimi atti a punti · {p.last_name}</p>
            {p.recent_actions.length === 0 ? <p className="card-ink p-3 text-sm text-muted-ink">Nessun atto a punti nel periodo importato.</p> : (
              <ul className="divide-y divide-rule rounded-[14px] border-[1.5px] border-ink bg-white">
                {p.recent_actions.slice(0, 5).map((x, j) => (
                  <li key={j} className="flex items-start gap-3 px-3 py-2">
                    <span className={`num w-10 shrink-0 text-sm ${ptsColor(x.points)}`}>{fmtPts(x.points)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] leading-snug">{x.label}</p>
                      <p className="text-[11px] text-muted-ink">{fmtDay(x.date)}</p>
                    </div>
                    {x.url && <a href={x.url} target="_blank" rel="noreferrer" className="text-cobalt" aria-label="Atto ufficiale"><ExternalLink className="h-4 w-4" /></a>}
                  </li>
                ))}
              </ul>
            )}
            <button onClick={() => onOpen(p.id)} className="btn-paper mt-2 w-full" data-testid={`compare-open-sheet-${i === 0 ? "a" : "b"}`}>Scheda completa di {p.last_name}</button>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function Confronta() {
  const [params, setParams] = useSearchParams();
  const [sel, setSel] = useState<string | null>(null);
  const aId = params.get("a");
  const bId = params.get("b");
  const { data: a } = usePolitician(aId);
  const { data: b } = usePolitician(bId);
  const set = (k: Side, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const swap = () => {
    const next = new URLSearchParams();
    if (bId) next.set("a", bId);
    if (aId) next.set("b", aId);
    setParams(next, { replace: true });
  };

  return (
    <div className="space-y-5" data-testid="compare-page">
      <div className="flex items-end justify-between">
        <div>
          <p className="kicker">Testa a testa</p>
          <h1 className="font-serif text-[30px] font-black leading-none">Confronto</h1>
          <p className="mt-1 text-sm text-muted-ink">Due politici affiancati: presenze, punti e quotazione dagli stessi dati ufficiali.</p>
        </div>
        <Link to="/app/mercato" className="hidden text-sm font-semibold text-muted-ink hover:text-ink lg:inline" data-testid="compare-market-link">Vai al Rimpasto →</Link>
      </div>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        {aId && a ? <Head p={a} side="a" onClear={() => set("a", null)} onOpen={() => setSel(a.id)} /> : <Picker side="a" exclude={bId} onPick={(id) => set("a", id)} />}
        <button onClick={swap} disabled={!aId && !bId} aria-label="Inverti" className="mx-auto flex h-10 w-10 items-center justify-center self-center rounded-full border-[1.5px] border-ink bg-white transition-transform duration-200 hover:rotate-180 disabled:opacity-40" data-testid="compare-swap-button">
          <ArrowLeftRight className="h-4 w-4" />
        </button>
        {bId && b ? <Head p={b} side="b" onClear={() => set("b", null)} onOpen={() => setSel(b.id)} /> : <Picker side="b" exclude={aId} onPick={(id) => set("b", id)} />}
      </div>

      {a && b && aId && bId ? <Compare a={a} b={b} onOpen={setSel} /> : (
        <p className="card-ink border-dashed p-6 text-center text-sm text-muted-ink" data-testid="compare-empty">Scegli {aId ? "il secondo politico" : "due politici"} per vedere il confronto.</p>
      )}
      {a && b && a.role !== b.role && <p className="text-center text-[11px] text-muted-ink">Ruoli diversi: Governo, Camera e Senato hanno sedute e punteggi diversi, il confronto è indicativo.</p>}
      <PoliticianSheet id={sel} onClose={() => setSel(null)} />
    </div>
  );
}
