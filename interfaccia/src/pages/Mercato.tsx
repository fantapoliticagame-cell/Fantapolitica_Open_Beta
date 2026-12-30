import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { WatchButton, useWatchlist } from "@/components/game/WatchButton";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Search, Wand2, Check, Clock, Plus, Star, X } from "lucide-react";
import { apiGet } from "@/lib/api";
import { useMe, usePoliticians, useSquad, useSquadAction } from "@/lib/hooks";
import { Avatar } from "@/components/game/Avatar";
import { PoliticianSheet } from "@/components/game/PoliticianSheet";
import { SlotCounter } from "./Onboarding";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ROLE_CAPACITY as CAPACITY, ROLE_LABEL, fmtPts, ptsColor } from "@/lib/format";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StrategyGuideBox } from "@/components/game/StrategyGuide";
import { CancelPendingDialog, LockBar, marketTarget, pendingIndex, type CancelTarget } from "@/components/game/Pending";

const ROLES: (Role | "")[] = ["", "GOVERNMENT", "DEPUTY", "SENATOR"];
const PRICE_BANDS: [string, number, number][] = [["Tutti", 0, 200], ["≤ 40", 0, 40], ["41–60", 41, 60], ["61–80", 61, 80], ["> 80", 81, 200]];
const SORTS: Record<string, string> = { price_desc: "Quotazione ↓", price_asc: "Quotazione ↑", avg_desc: "Media 4 sett.", week_desc: "Punti settimana", attendance_desc: "Presenze", name: "Cognome" };

export default function Mercato() {
  const [q, setQ] = useState("");
  const [params, setParams] = useSearchParams();
  const [roleState, setRole] = useState<Role | "">("");
  const [party, setParty] = useState("");
  const [band, setBand] = useState(0);
  const [sort, setSort] = useState("price_desc");
  const [limit, setLimit] = useState(40);
  const [sel, setSel] = useState<string | null>(null);
  const { data: squad } = useSquad();
  const editable = !!squad; // the Rimpasto is always open: changes after the first activation are active from 00:00
  const [cancel, setCancel] = useState<CancelTarget | null>(null);
  const px = pendingIndex(squad);
  const activeIds = new Set(squad?.activated ? squad.active_members.map((m) => m.politician.id) : []);
  const { data: parties } = useQuery({ queryKey: ["parties"], queryFn: () => apiGet<string[]>("/parties"), staleTime: 300_000 });
  const replacing = squad?.members.find((m) => m.politician.id === params.get("replace")) ?? null; // "Sostituisci" from the Emiciclo
  const budget = (squad?.credits ?? 0) + (replacing?.politician.price ?? 0);
  const replace = useSquadAction<{ out_id: string; in_id: string }>("/squad/me/replace",
    squad?.activated ? "Sostituzione fatta: il nuovo politico è già nella tua Coalizione e fa punti dalle 00:00" : "Sostituzione fatta");
  const freeIn = (r: Role) => CAPACITY[r] - (squad?.members.filter((m) => m.role_slot === r).length ?? 0);
  const fillRole = (["GOVERNMENT", "DEPUTY", "SENATOR"] as Role[]).find((r) => r === params.get("posto") && freeIn(r) > 0) ?? null; // seat freed by a release
  const filling = !replacing && fillRole ? fillRole : null;
  const outName = params.get("uscito") ? squad?.pending.find((c) => c.kind === "OUT" && c.politician.id === params.get("uscito"))?.politician.last_name : undefined;
  const role: Role | "" = replacing ? replacing.politician.role : filling ?? roleState; // replacing / filling: only that role
  const cap = band !== 0 ? undefined : filling ? squad?.credits : replacing ? budget : undefined; // filling / replacing: only who fits the budget
  const { data, isFetching } = usePoliticians({ q, role, party, min_price: PRICE_BANDS[band][1], max_price: cap ?? PRICE_BANDS[band][2], sort, limit });
  const buy = useSquadAction<{ politician_id: string }>("/squad/me/buy", squad?.activated ? "Fatto: è già nella tua Coalizione e fa punti dalle 00:00 · puoi cambiarlo fino alle 23:59" : "Acquistato!");
  const exitMode = () => { ["replace", "posto", "uscito"].forEach((k) => params.delete(k)); setParams(params, { replace: true }); };
  const { data: me } = useMe();
  const auto = useSquadAction<undefined>("/squad/me/autocomplete", "Slot liberi completati");
  const owned = new Set(squad?.members.map((m) => m.politician.id));
  const slotMode = !!(filling || replacing);
  const { data: sugg } = usePoliticians({ role, max_price: cap ?? budget, sort: "attendance_desc", limit: 20 }, slotMode);
  const suggested = slotMode ? (sugg?.items ?? []).filter((p) => !owned.has(p.id) && p.attendance_pct !== null).slice(0, 3) : [];
  const { data: watch } = useWatchlist();

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="kicker">Il Listone</p>
          <h1 className="font-serif text-[30px] font-black leading-none">Rimpasto</h1>
          <Link to="/app/osservati" className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-muted-ink transition-colors hover:text-ink" data-testid="market-watchlist-link">
            <Star className="h-3.5 w-3.5 fill-gold text-gold" /> Osservati ({watch?.ids.length ?? 0})
          </Link>
        </div>
        {squad && (
          <div className="card-ink rotate-[-2deg] bg-gold-bg px-3 py-1.5 text-center" data-testid="market-credits">
            <p className="kicker !text-[9px]">Crediti</p>
            <p className="num text-xl">{squad.credits}</p>
          </div>
        )}
      </div>

      {replacing && (
        <section className="card-ink flex items-center gap-3 border-dashed !border-gold bg-gold-bg p-3" data-testid="market-replace-banner">
          <ArrowLeftRight className="h-5 w-5 shrink-0" />
          <div className="min-w-0 flex-1 text-[13px] leading-snug">
            <p><b className="font-serif">Sostituisci {replacing.politician.last_name}</b> con {replacing.politician.role === "GOVERNMENT" ? "un membro del Governo" : replacing.politician.role === "DEPUTY" ? "un deputato" : "un senatore"} · budget <b className="num">{budget}</b> crediti (svincolo incluso)</p>
            {squad?.activated && <p className="text-[12px] text-muted-ink" data-testid="market-replace-rule">Il nuovo entra subito nella tua Coalizione e fa punti dalle 00:00; {replacing.politician.last_name} fa punti fino alle 23:59.</p>}
          </div>
          <button className="pill shrink-0 bg-white" onClick={exitMode} aria-label="Annulla sostituzione" data-testid="market-replace-cancel"><X className="h-3.5 w-3.5" /></button>
        </section>
      )}
      {filling && squad && (
        <section className="card-ink flex items-center gap-3 border-dashed !border-gold bg-gold-bg p-3" data-testid="market-fill-banner">
          <Plus className="h-5 w-5 shrink-0" />
          <div className="min-w-0 flex-1 text-[13px] leading-snug">
            <p><b className="font-serif">Scegli chi entra{outName ? ` al posto di ${outName}` : ""}</b> · {ROLE_LABEL[filling]} · budget <b className="num">{squad.credits}</b> crediti</p>
            {squad.activated && <p className="text-[12px] text-muted-ink" data-testid="market-fill-rule">Apri la scheda di chi vuoi e tocca «Acquista»: entra subito e fa punti dalle 00:00. Fino alle 23:59 puoi cambiarlo quante volte vuoi.</p>}
            <Link to="/app/osservati" className="mt-1 inline-flex items-center gap-1 text-[12px] font-bold underline decoration-gold decoration-2 underline-offset-2" data-testid="market-fill-watchlist-link"><Star className="h-3.5 w-3.5 fill-gold text-gold" /> Scegli dagli Osservati</Link>
          </div>
          <button className="pill shrink-0 bg-white" onClick={exitMode} aria-label="Chiudi" data-testid="market-fill-cancel"><X className="h-3.5 w-3.5" /></button>
        </section>
      )}
      {suggested.length > 0 && (
        <section className="card-ink bg-white p-3" data-testid="market-suggestions">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="font-serif text-[16px] font-black">I più presenti nel tuo budget</p>
            <span className="text-[10px] font-semibold text-muted-ink">presenze ultime settimane</span>
          </div>
          <ul className="grid grid-cols-3 gap-2">
            {suggested.map((p, i) => (
              <li key={p.id} className="flex flex-col items-center gap-1 rounded-[12px] border-[1.5px] border-ink bg-paper p-2 text-center animate-rise" style={{ animationDelay: `${i * 60}ms` }} data-testid={`market-suggestion-${i + 1}`}>
                <button onClick={() => setSel(p.id)} className="flex flex-col items-center gap-1" data-testid={`market-suggestion-open-${p.id}`}>
                  <Avatar p={p} size={44} />
                  <span className="max-w-full truncate font-serif text-[13px] font-bold leading-tight">{p.last_name}</span>
                </button>
                <span className="num text-[11px] font-bold text-emerald" data-testid={`market-suggestion-attendance-${p.id}`}>{p.attendance_pct!.toFixed(0)}% pres.</span>
                <span className="text-[10px] text-muted-ink">{p.price} crediti · media {fmtPts(p.avg4, false)}</span>
                <button onClick={() => setSel(p.id)}
                  className="pill mt-0.5 w-full justify-center bg-ink px-2 py-1 text-[11px] text-paper transition-transform duration-150 hover:bg-emerald active:scale-95" data-testid={`market-suggestion-pick-${p.id}`}>
                  <Plus className="h-3 w-3" /> Scegli
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {squad?.activated && !replacing && !filling && <LockBar lockAt={squad.lock_at} pending={px.count} />}
      {squad && !replacing && !filling && (
        <div className="space-y-2">
          <SlotCounter squad={squad} />
          <div className="flex items-center justify-between text-[11px] font-semibold text-muted-ink">
            <span data-testid="market-transfers-left">Cambi illimitati · {squad.activated ? "attivi dalle 00:00 di domani" : "la prima Coalizione completa gioca subito"}</span>
            {!squad.complete && me?.role === "admin" && (
              <button className="pill bg-ink text-paper" disabled={!editable || auto.isPending} onClick={() => auto.mutate(undefined)} data-testid="market-autocomplete-button"><Wand2 className="h-3 w-3" /> Auto-completa (admin)</button>
            )}
          </div>
        </div>
      )}
      {!replacing && !filling && <StrategyGuideBox />}
      <p className="text-[12px] text-muted-ink" data-testid="market-lock-rule">{squad?.activated
        ? <>Sostituisci quando vuoi: il nuovo politico entra subito nella tua Coalizione e i crediti si aggiornano subito, ma <b>fa punti dalle 00:00</b>; chi esce fa punti fino alle 23:59. Fino alle 23:59 puoi annullare ogni cambio.</>
        : <>Componi i tuoi 15 politici: appena la Coalizione è completa <b>scende subito in campo</b>, già da oggi. Dopo, ogni cambio diventa attivo alle 00:00 del giorno dopo.</>}</p>

      <div className="space-y-2.5">
        <label className="relative block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca per nome o cognome"
            className="w-full rounded-[12px] border-[1.5px] border-ink bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-gold" data-testid="market-search-input" />
        </label>
        <div className="flex gap-1.5 overflow-x-auto pb-1" data-testid="market-role-filter">
          {ROLES.map((r) => (
            <button key={r || "all"} onClick={() => { if (filling) exitMode(); setRole(r); }} data-testid={`market-role-${r || "all"}`}
              className={cn("pill shrink-0 px-3 py-1.5 text-xs transition-colors duration-150", role === r ? "bg-ink text-paper" : "bg-white")}>
              {r ? ROLE_LABEL[r] : "Tutti i ruoli"}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1" data-testid="market-price-filter">
          {PRICE_BANDS.map((b, i) => (
            <button key={b[0]} onClick={() => setBand(i)} data-testid={`market-price-${i}`}
              className={cn("pill shrink-0 px-3 py-1.5 text-xs transition-colors duration-150", band === i ? "bg-gold text-white border-gold" : "bg-white")}>
              {b[0]}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Select value={party || "all"} onValueChange={(v: string) => setParty(v === "all" ? "" : v)}>
            <SelectTrigger className="w-full rounded-[12px] border-[1.5px] border-ink bg-white" data-testid="market-party-select">
              <SelectValue>{(v) => (v === "all" || !v ? "Tutti i gruppi" : String(v))}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti i gruppi</SelectItem>
              {(parties ?? []).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v: string) => setSort(v)}>
            <SelectTrigger className="w-full rounded-[12px] border-[1.5px] border-ink bg-white" data-testid="market-sort-select">
              <SelectValue>{(v) => SORTS[v as string]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SORTS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <p className="text-[11px] font-semibold text-muted-ink" data-testid="market-results-count">{data ? `${data.total} politici` : "…"} {isFetching && "· aggiornamento"}</p>
      <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2 2xl:grid-cols-3" data-testid="market-list">
        {data?.items.map((p) => {
          const mine = owned.has(p.id);
          const waiting = px.incoming.has(p.id); // bought today, active from 00:00
          const leaving = px.outgoing.has(p.id); // released today, still in the active lineup until 23:59
          const today = mine && !waiting;
          return (
            <li key={p.id} className={cn("card-ink card-ink-hover flex items-center gap-3 p-3", today && "bg-gold-bg", waiting && "border-dashed !border-cobalt bg-cobalt/5", leaving && "border-dashed !border-coral bg-coral/5")} data-testid={`market-card-${p.id}`}>
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setSel(p.id)} data-testid={`market-open-${p.id}`}>
                <Avatar p={p} size={42} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif text-[16px] font-bold leading-tight">{p.full_name}</p>
                  <p className="truncate text-[11px] text-muted-ink">{p.role === "GOVERNMENT" ? p.gov_title : ROLE_LABEL[p.role]} · {p.party_group}</p>
                  <p className="mt-0.5 text-[11px] font-semibold">
                    <span className={ptsColor(p.week_points)}>{fmtPts(p.week_points)} sett.</span>
                    <span className="text-muted-ink"> · media {fmtPts(p.avg4, false)}</span>
                    {p.attendance_pct !== null && <span className="text-muted-ink"> · {p.attendance_pct.toFixed(0)}% pres.</span>}
                  </p>
                </div>
              </button>
              <div className="flex flex-col items-end gap-1">
                <span className="flex items-center gap-1"><WatchButton id={p.id} compact /><span className="num text-lg leading-none" data-testid={`market-price-value-${p.id}`}>{p.price}</span></span>
                {p.price_change !== 0 && <span className={`num text-[10px] ${ptsColor(p.price_change)}`}>{fmtPts(p.price_change)}</span>}
                {squad && (waiting ? (
                  <button className="pill border-dashed border-cobalt bg-cobalt text-white" onClick={() => setCancel(marketTarget(px.incoming.get(p.id) ?? null, p))} data-testid={`market-waiting-badge-${p.id}`}>
                    <Clock className="h-3 w-3" /> In rosa · punti dalle 00:00
                  </button>
                ) : leaving ? (
                  <button className="pill border-dashed border-coral bg-white text-coral" onClick={() => setCancel(marketTarget(p, px.outgoing.get(p.id) ?? null))} data-testid={`market-leaving-badge-${p.id}`}>
                    In uscita · punti fino alle 23:59
                  </button>
                ) : mine ? (
                  <span className="pill bg-ink text-paper" data-testid={`market-owned-badge-${p.id}`}><Check className="h-3 w-3" /> {activeIds.has(p.id) ? "In rosa oggi" : "In rosa"}</span>
                ) : replacing ? (
                  <button className="pill bg-ink px-3 py-1 text-paper transition-transform duration-150 hover:bg-emerald active:scale-95" disabled={replace.isPending || p.price > budget || p.role !== replacing.politician.role}
                    onClick={() => setSel(p.id)} data-testid={`market-replace-${p.id}`}>
                    <ArrowLeftRight className="h-3 w-3" /> Al posto di {replacing.politician.last_name}
                  </button>
                ) : freeIn(p.role) <= 0 ? (
                  <span className="text-[10px] font-semibold text-muted-ink" data-testid={`market-role-full-${p.id}`}>{ROLE_LABEL[p.role]}: posti pieni</span>
                ) : p.price > squad.credits ? (
                  <span className="text-[10px] font-semibold text-coral" data-testid={`market-no-credits-${p.id}`}>Mancano {p.price - squad.credits} crediti</span>
                ) : (
                  <button className="pill bg-white px-3 py-1 transition-transform duration-150 hover:bg-emerald hover:text-white active:scale-95" disabled={!editable || buy.isPending}
                    onClick={() => (filling ? setSel(p.id) : buy.mutate({ politician_id: p.id }))} data-testid={`market-buy-${p.id}`}>
                    {filling ? <><Plus className="h-3 w-3" /> Fallo entrare</> : "Compra"}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {data && data.items.length < data.total && (
        <button className="btn-paper w-full lg:mx-auto lg:flex lg:max-w-sm" onClick={() => setLimit((l) => l + 40)} data-testid="market-load-more">Mostra altri</button>
      )}
      <PoliticianSheet id={sel} onClose={() => setSel(null)} />
      <CancelPendingDialog target={cancel} onClose={() => setCancel(null)} />
    </div>
  );
}
