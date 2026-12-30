import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Clock, Crown, ExternalLink, Lock, Plus, Share2, Wand2 } from "lucide-react";
import { ShareCardDialog } from "@/components/game/ShareCard";
import { InstallAppCard } from "@/components/layout/InstallApp";
import { useMe, useSquad, useSquadAction, useGameState } from "@/lib/hooks";
import { Hemicycle } from "@/components/game/Hemicycle";
import { Avatar, Emblem } from "@/components/game/Avatar";
import { AttendanceBar, PoliticianSheet } from "@/components/game/PoliticianSheet";
import { SlotCounter } from "./Onboarding";
import { ArrivalChip, CancelPendingDialog, LINEUP_TARGET, LockBar, PendingPanel, fillHref, marketTarget, pendingIndex, type CancelTarget } from "@/components/game/Pending";
import { ROLE_CAPACITY, ROLE_LABEL, ROLE_PLURAL, STATUS_META, fmtDay, fmtPts, ptsColor } from "@/lib/format";
import type { BenchOrderIn, Status } from "@/lib/types";

export default function Emiciclo() {
  const nav = useNavigate();
  const { data: squad, isLoading } = useSquad();
  const { data: st } = useGameState();
  const [sel, setSel] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [cancel, setCancel] = useState<CancelTarget | null>(null);
  const { data: me } = useMe();
  const auto = useSquadAction<undefined>("/squad/me/autocomplete", "Slot liberi completati");
  const reorder = useSquadAction<BenchOrderIn>("/squad/me/bench-order", "Ordine delle riserve salvato");

  if (isLoading || !squad) return <div className="py-20 text-center text-muted-ink">Caricamento dell'Emiciclo…</div>;
  const shown = squad.members; // your coalition as composed now: politicians just put in score from 00:00 (badges)
  const starters = shown.filter((m) => m.slot_type === "STARTER");
  const bench = shown.filter((m) => m.slot_type === "BENCH").sort((a, b) => (a.bench_order ?? 0) - (b.bench_order ?? 0));
  const px = pendingIndex(squad);

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8 lg:space-y-0">
      <div className="space-y-5">
      {squad.activated && <LockBar lockAt={squad.lock_at} pending={px.count} />}
      <section className="card-ink overflow-hidden" data-testid="coalition-header">
        <div className="flex items-center gap-3 p-4" style={{ background: `linear-gradient(90deg, ${squad.color1}14, ${squad.color2}14)` }}>
          <Emblem c1={squad.color1} c2={squad.color2} iconId={squad.icon_id} size={46} />
          <div className="min-w-0 flex-1">
            <p className="kicker">La tua Coalizione</p>
            <h1 className="truncate font-serif text-[26px] font-black leading-tight" data-testid="coalition-name">{squad.name}</h1>
          </div>
        </div>
        <div className="grid grid-cols-3 border-t-[1.5px] border-ink text-center">
          <div className="border-r border-ink p-2.5">
            <p className="kicker !text-[9px]">Settimana</p>
            <p className={`num text-2xl ${ptsColor(squad.week_points)}`} data-testid="coalition-week-points">{fmtPts(squad.week_points, false)}</p>
            {squad.day_delta !== 0 && <span className={`pill num animate-snap ${squad.day_delta > 0 ? "bg-emerald text-white border-emerald" : "bg-coral text-white border-coral"}`} data-testid="coalition-day-delta">{fmtPts(squad.day_delta)} ieri</span>}
          </div>
          <div className="border-r border-ink p-2.5">
            <p className="kicker !text-[9px]">Totale</p>
            <p className="num text-2xl" data-testid="coalition-total-points">{fmtPts(squad.total_points, false)}</p>
          </div>
          <div className="p-2.5">
            <p className="kicker !text-[9px]">Lega Naz.</p>
            <p className="num text-2xl" data-testid="coalition-rank">{squad.national_rank ? `${squad.national_rank}°` : "—"}</p>
          </div>
        </div>
        {(squad.complete || squad.history.length > 0) && (
          <button onClick={() => setSharing(true)} className="flex w-full items-center justify-center gap-2 border-t-[1.5px] border-ink bg-ink py-2.5 text-[13px] font-bold text-paper transition-[background-color] duration-150 hover:bg-ink/90" data-testid="coalition-share-button">
            <Share2 className="h-4 w-4" /> Condividi i punti della settimana
          </button>
        )}
      </section>
      <ShareCardDialog squad={squad} open={sharing} onOpenChange={setSharing} />

      {!squad.complete && (
        <section className="card-ink bg-gold-bg p-4" data-testid="incomplete-squad-panel">
          <p className="font-serif text-lg font-bold">{squad.activated ? "Slot vuoti da domani" : "Coalizione incompleta"}</p>
          <p className="mb-3 text-sm text-muted-ink" data-testid="incomplete-squad-text">{squad.activated
            ? "Hai ceduto politici senza sostituirli: completa i 15 entro le 23:59, uno slot vuoto vale 0 punti dalle 00:00."
            : "Servono 15 politici: appena completi la Coalizione scende subito in campo, già da oggi."}</p>
          <SlotCounter squad={squad} />
          <div className={`mt-3 grid gap-2 ${me?.role === "admin" ? "grid-cols-2" : "grid-cols-1"}`}>
            {me?.role === "admin" && <button className="btn-paper" disabled={!squad.can_edit || auto.isPending} onClick={() => auto.mutate(undefined)} data-testid="emiciclo-autocomplete-button"><Wand2 className="h-4 w-4" /> Auto-completa (admin)</button>}
            {squad.activated ? (
              <div className="grid gap-2" data-testid="emiciclo-fill-links">
                {(["GOVERNMENT", "DEPUTY", "SENATOR"] as const).map((r) => {
                  const free = ROLE_CAPACITY[r] - squad.members.filter((m) => m.role_slot === r).length;
                  const out = squad.pending.find((c) => c.kind === "OUT" && !c.counterpart && c.politician.role === r);
                  return free > 0 && (
                    <Link key={r} to={`/app/mercato?posto=${r}${out ? `&uscito=${out.politician.id}` : ""}`} className="btn-ink" data-testid={`emiciclo-fill-${r.toLowerCase()}`}>
                      <Plus className="h-4 w-4" /> Scegli chi entra · {ROLE_LABEL[r]}{out ? ` (al posto di ${out.politician.last_name})` : ""}
                    </Link>
                  );
                })}
              </div>
            ) : <Link to="/app/mercato" className="btn-ink" data-testid="emiciclo-market-link">Vai al Rimpasto</Link>}
          </div>
        </section>
      )}

      <div className="lg:hidden"><InstallAppCard compact /></div>

      {starters.length > 0 && (
        <section>
          <div className="mb-1 flex items-baseline justify-between">
            <h2 className="font-serif text-xl font-black">L'Emiciclo</h2>
            <span className="text-[11px] font-semibold text-muted-ink" data-testid="hemicycle-caption">{squad.activated ? "La tua Coalizione · tocca un seggio per sostituirlo" : "Tocca un seggio per gestirlo"}</span>
          </div>
          <div className="pt-4 lg:mx-auto lg:max-w-[620px]"><Hemicycle starters={starters} onSelect={setSel} pending={px} onCancel={setCancel}
            onVacant={squad.activated ? (r) => { const out = squad.pending.find((c) => c.kind === "OUT" && !c.counterpart && c.politician.role === r); nav(out ? fillHref(out.politician) : `/app/mercato?posto=${r}`); } : undefined} /></div>
          <div className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1" data-testid="semaforo-legend">
            {(["GREEN", "BLUE", "RED", "GOLD"] as Status[]).map((s) => (
              <span key={s} className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-ink">
                <span className="h-2.5 w-2.5 rounded-full border border-ink" style={{ background: STATUS_META[s].color }} /> {STATUS_META[s].label}
              </span>
            ))}
          </div>
        </section>
      )}

      {squad.activated && <PendingPanel squad={squad} onCancel={setCancel} />}

      {starters.length > 0 && (
        <section className="card-ink flex items-start gap-3 bg-paper-toned p-3" data-testid="lineup-lock-rule">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-[13px] leading-snug" data-testid="lineup-lock-rule-text"><b>Sostituisci quando vuoi.</b> Tocca un politico e scegli «Sostituisci»: il nuovo entra subito nella tua Coalizione ma <b>fa punti dalle 00:00</b> (badge <b>00:00</b>); chi esce fa punti fino alle 23:59. Lo stesso vale per Capitano, scambi titolare/riserva e ordine delle riserve. Fino alle 23:59 puoi annullare ogni cambio.</p>
        </section>
      )}

      {bench.length > 0 && (
        <section>
          <p className="kicker mb-1">Panchina · ordine di subentro</p>
          <p className="mb-2 text-[11px] text-muted-ink" data-testid="bench-order-hint">Se due riserve hanno lo stesso ruolo, entra per prima quella più a sinistra. Subentrano solo ai titolari fermi a 0,00 punti.</p>
          <div className="grid grid-cols-4 gap-2" data-testid="bench-dock">
            {bench.map((m, i) => {
              const canMove = !reorder.isPending; // order changes after the first activation apply from 00:00
              const id = m.politician.id;
              const inc = px.incoming.has(id);
              const replaced = px.incoming.get(id) ?? null;
              const move = (dir: -1 | 1) => {
                const ids = bench.map((b) => b.politician.id);
                [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
                reorder.mutate({ order: ids });
              };
              return (
                <div key={m.politician.id} className={`card-ink relative flex flex-col items-center gap-1 p-2 ${inc ? "border-dashed !border-gold bg-gold-bg/60" : ""}`} data-testid={`bench-slot-${i + 1}`}>
                  <button onClick={() => setSel(m.politician.id)} className="flex w-full flex-col items-center gap-1 transition-opacity hover:opacity-80" data-testid={`bench-node-${m.politician.id}`}>
                    <span className="num text-[10px] font-black text-cobalt" data-testid={`bench-order-number-${i + 1}`}>{i + 1}ª</span>
                    <Avatar p={m.politician} size={44} />
                    <span className="w-full truncate text-center text-[10px] font-bold">{m.politician.last_name}</span>
                    <span className="text-[9px] uppercase text-muted-ink">{ROLE_PLURAL[m.role_slot]}</span>
                  </button>
                  {inc && <ArrivalChip icon={<Clock className="h-3 w-3 text-gold" />} label="punti" onClick={() => setCancel(marketTarget(replaced, m.politician))} testId={`bench-arrival-chip-${id}`} className="!pr-1" />}
                  {px.moves.get(id) === "TO_BENCH" && <ArrivalChip icon={<ArrowDown className="h-3 w-3" />} label="riserva" onClick={() => setCancel(LINEUP_TARGET)} testId={`bench-move-chip-${id}`} className="!pr-1" />}
                  {canMove && (
                    <div className="flex gap-1">
                      <button className="rounded-full border border-ink p-0.5 transition-colors hover:bg-ink hover:text-paper disabled:opacity-30" disabled={i === 0} onClick={() => move(-1)} aria-label="Sposta prima" data-testid={`bench-move-left-${m.politician.id}`}><ChevronLeft className="h-3 w-3" /></button>
                      <button className="rounded-full border border-ink p-0.5 transition-colors hover:bg-ink hover:text-paper disabled:opacity-30" disabled={i === bench.length - 1} onClick={() => move(1)} aria-label="Sposta dopo" data-testid={`bench-move-right-${m.politician.id}`}><ChevronRight className="h-3 w-3" /></button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {starters.length > 0 && (
        <section>
          <h2 className="mb-2 font-serif text-xl font-black">Presenze della settimana</h2>
          <div className="grid grid-cols-1 gap-2 xl:grid-cols-2" data-testid="starters-attendance-list">
            {starters.map((m) => {
              const id = m.politician.id;
              const inc = px.incoming.has(id);
              const replaced = px.incoming.get(id) ?? null;
              return (
              <div key={id} className={`card-ink card-ink-hover relative flex w-full items-center gap-3 p-3 text-left ${inc ? "border-dashed !border-gold bg-gold-bg/50" : ""}`} data-testid={`starter-row-${id}`}>
                <button onClick={() => setSel(id)} className="absolute inset-0 rounded-[inherit]" aria-label={`Apri ${m.politician.full_name}`} data-testid={`starter-row-open-${id}`} />
                <Avatar p={m.politician} size={46} captain={m.is_captain} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-serif text-[15px] font-bold">{m.politician.full_name} {m.is_captain && <Crown className="inline h-3.5 w-3.5 text-gold" />}</p>
                    <span className={`num text-sm ${ptsColor(m.live_points)}`}>{fmtPts(m.live_points)}</span>
                  </div>
                  <AttendanceBar pct={m.politician.attendance_pct} valid={m.politician.valid} attended={m.politician.attended} role={m.politician.role} />
                  {(inc || px.captainTo === id || px.moves.get(id) === "TO_STARTER") && (
                    <div className="relative z-10 mt-1.5 flex flex-wrap items-center gap-1.5">
                      {inc && <ArrivalChip p={replaced} icon={<Clock className="h-3 w-3 text-gold" />} label={replaced ? `punti al posto di ${replaced.last_name}` : "punti, slot che era libero"} onClick={() => setCancel(marketTarget(replaced, m.politician))} testId={`starter-arrival-chip-${id}`} />}
                      {px.captainTo === id && <ArrivalChip icon={<Crown className="h-3 w-3 text-gold" />} label="Capitano" onClick={() => setCancel(LINEUP_TARGET)} testId={`starter-captain-chip-${id}`} />}
                      {px.moves.get(id) === "TO_STARTER" && <ArrivalChip icon={<ArrowUp className="h-3 w-3" />} label="titolare" onClick={() => setCancel(LINEUP_TARGET)} testId={`starter-move-chip-${id}`} />}
                    </div>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </section>
      )}

      </div>

      <aside className="space-y-5" data-testid="emiciclo-side-column">
      <div className="hidden lg:block"><InstallAppCard compact /></div>
      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-serif text-xl font-black">Diario della Coalizione</h2>
          <span className="pill bg-coral text-white border-coral">LIVE</span>
        </div>
        {squad.diary.length === 0 ? (
          <p className="card-ink p-4 text-sm text-muted-ink">Nessun atto a punti per i tuoi titolari. Il diario si aggiorna ogni mattina alle 08:00 con gli Open Data del giorno prima.</p>
        ) : (
          <ol className="relative space-y-3 border-l-[1.5px] border-ink pl-4" data-testid="coalition-diary">
            {squad.diary.map((d, i) => (
              <li key={i} className="relative animate-rise" style={{ animationDelay: `${i * 25}ms` }}>
                <span className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full border-[1.5px] border-ink" style={{ background: d.points >= 0 ? "#059669" : "#E11D48" }} />
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-ink">{fmtDay(d.date)}</p>
                <p className="text-[14px] leading-snug">
                  <span className="font-serif font-bold">{d.politician_name}</span> <span className={`num ${ptsColor(d.points)}`}>{fmtPts(d.points)} pt</span> · {d.text}
                  {d.url && <a href={d.url} target="_blank" rel="noreferrer" className="ml-1 inline-flex text-cobalt" aria-label="Atto ufficiale"><ExternalLink className="h-3 w-3" /></a>}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>

      {squad.history.length > 0 && (
        <section className="card-ink p-4" data-testid="coalition-history">
          <p className="kicker mb-2">Pagelle consolidate</p>
          {squad.history.map((h) => (
            <div key={h.gw} className="flex justify-between border-b border-rule py-1.5 text-sm last:border-0">
              <span>{h.label}</span>
              <span className={`num ${ptsColor(h.points)}`}>{fmtPts(h.points)}</span>
            </div>
          ))}
        </section>
      )}
      <p className="text-center text-[11px] text-muted-ink">Ultimo aggiornamento Open Data: {fmtDay(st?.last_sync_date)}</p>
      </aside>
      <PoliticianSheet id={sel} onClose={() => setSel(null)} />
      <CancelPendingDialog target={cancel} onClose={() => setCancel(null)} />
    </div>
  );
}
