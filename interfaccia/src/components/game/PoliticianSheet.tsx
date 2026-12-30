import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ExternalLink, Crown, ArrowLeftRight, Plus, Minus, Flag, ChevronDown, ShieldCheck, Scale, Undo2 } from "lucide-react";
import { Kbd } from "@/components/game/Kbd";
import { WatchButton } from "@/components/game/WatchButton";
import { ReportForm } from "./ReportForm";
import { cn } from "@/lib/utils";
import { useAuth } from "@clerk/react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Avatar } from "./Avatar";
import { fillHref } from "./Pending";
import { usePolitician, useSquad, useSquadAction, useIsDesktop } from "@/lib/hooks";
import { ROLE_CAPACITY, ROLE_LABEL, STATUS_META, fmtDay, fmtPts, ptsColor } from "@/lib/format";
import type { PublicCorrection, SquadMember } from "@/lib/types";

interface Props {
  id: string | null;
  onClose: () => void;
}

export function AttendanceBar({ pct, valid, attended, role }: { pct: number | null; valid: number; attended: number; role: string }) {
  const v = pct ?? 0;
  const color = pct === null ? "#A8A29E" : v >= 90 ? "#059669" : v >= 70 ? "#D97706" : "#E11D48";
  const unit = role === "GOVERNMENT" ? "CdM" : "votazioni";
  return (
    <div data-testid="attendance-bar">
      <div className="h-2.5 w-full overflow-hidden rounded-full border border-ink bg-paper-toned">
        <div className="h-full transition-[width] duration-700 ease-out" style={{ width: `${Math.min(100, v)}%`, background: color }} />
      </div>
      <p className="mt-1 text-[11px] text-muted-ink num font-medium">
        {valid > 0 ? `${role === "GOVERNMENT" ? "Citato in" : "Presenze"} ${attended}/${valid} ${unit} — ${v.toFixed(0)}%` : "Nessuna seduta valida questa settimana"}
      </p>
    </div>
  );
}

export function PoliticianSheet({ id, onClose }: Props) {
  const [reporting, setReporting] = useState(false);
  const { data: p, isLoading } = usePolitician(id);
  const { isSignedIn } = useAuth();
  const { data: squad } = useSquad(!!isSignedIn);
  const desktop = useIsDesktop();
  const nav = useNavigate();
  const later = squad?.activated ? " · attivo dalle 00:00" : "";
  const buy = useSquadAction<{ politician_id: string }>("/squad/me/buy", `Acquistato! Benvenuto nella coalizione${later}`);
  const sell = useSquadAction<{ politician_id: string }>("/squad/me/sell", `Svincolato: crediti restituiti${squad?.activated ? " · esce alle 00:00" : ""}`);
  const captain = useSquadAction<{ politician_id: string }>("/squad/me/captain", `Nuovo Capo della Coalizione${later}`);
  const swap = useSquadAction<{ a_id: string; b_id: string }>("/squad/me/swap", `Scambio salvato${later}`);
  const keep = useSquadAction<{ politician_id: string }>("/squad/me/revert", "Svincolo annullato: resta nella tua Coalizione");
  const replace = useSquadAction<{ out_id: string; in_id: string }>("/squad/me/replace", "Fatto: è già nella tua Coalizione e fa punti dalle 00:00 · puoi cambiarlo fino alle 23:59");
  const [params] = useSearchParams();

  const mine: SquadMember | undefined = squad?.members.find((m) => m.politician.id === id);
  const marketOpen = !!squad; // always editable: after the first activation every change is active from 00:00
  const leaving = !mine && !!squad?.pending.some((c) => c.kind === "OUT" && c.politician.id === id);
  // Who the black "Acquista" button puts this politician in place of: the one chosen in the Rimpasto (?replace=),
  // else nobody if the role has a free seat, else today's not-yet-active pick of the same role (change it unlimited times until 23:59).
  const role = p?.role;
  const sameRole = role && squad ? squad.members.filter((m) => m.role_slot === role) : [];
  const isPendingIn = (pid: string) => !!squad?.pending.some((c) => c.kind === "IN" && c.politician.id === pid);
  const target = !p || mine || !squad ? undefined
    : sameRole.find((m) => m.politician.id === params.get("replace"))
      ?? (sameRole.length < ROLE_CAPACITY[p.role] ? undefined : sameRole.find((m) => squad.activated && isPendingIn(m.politician.id)));
  const roleFull = !!p && !target && sameRole.length >= ROLE_CAPACITY[p.role];
  const budget = (squad?.credits ?? 0) + (target?.politician.price ?? 0);
  const afterPick = () => { onClose(); if (squad?.activated) nav("/app"); };
  const swapTargets = mine && squad
    ? squad.members.filter((m) => m.slot_type !== mine.slot_type && m.politician.role === mine.politician.role)
    : [];

  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side={desktop ? "right" : "bottom"} data-testid="politician-sheet"
        className={desktop ? "h-full w-[480px] overflow-y-auto border-l-[1.5px] border-ink bg-paper p-0 sm:max-w-[480px]" : "mx-auto max-h-[88vh] max-w-md overflow-y-auto rounded-t-[20px] border-[1.5px] border-ink bg-paper p-0"}>
        {isLoading || !p ? (
          <div className="p-8 text-center text-muted-ink">Caricamento scheda…</div>
        ) : (
          <div className="p-5 pb-8">
            <SheetHeader className="p-0">
              <div className="flex items-start gap-4">
                <Avatar p={p} size={p.portrait ? 92 : 68} />
                <div className="min-w-0 flex-1">
                  <p className="kicker flex items-center gap-2 text-gold">Scheda Trasparenza {desktop && <span title="Premi Esc per chiudere" className="font-sans normal-case tracking-normal"><Kbd>Esc</Kbd></span>}</p>
                  <p className="kicker">{p.gov_title ?? ROLE_LABEL[p.role]} {p.seat && p.role === "GOVERNMENT" ? `· ${p.seat === "CAMERA" ? "Deputato" : "Senatore"}` : ""}</p>
                  <SheetTitle className="font-serif text-2xl font-black leading-tight text-ink" data-testid="politician-sheet-name">{p.full_name}</SheetTitle>
                  <SheetDescription className="text-sm text-muted-ink">{p.party_group}{p.constituency ? ` · ${p.constituency}` : ""}</SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="card-ink p-2.5 text-center">
                <p className="kicker !text-[9px]">Quotazione</p>
                <p className="num text-xl" data-testid="politician-sheet-price">{p.price}</p>
                <p className={`num text-[11px] ${ptsColor(p.price_change)}`}>{p.price_change === 0 ? "stabile" : fmtPts(p.price_change)}</p>
              </div>
              <div className="card-ink p-2.5 text-center">
                <p className="kicker !text-[9px]">Media 4 sett.</p>
                <p className="num text-xl">{fmtPts(p.avg4, false)}</p>
                <p className="text-[11px] text-muted-ink">pt/settimana</p>
              </div>
              <div className="card-ink p-2.5 text-center">
                <p className="kicker !text-[9px]">Settimana</p>
                <p className={`num text-xl ${ptsColor(p.week_points)}`}>{fmtPts(p.week_points)}</p>
                <p className={`num text-[11px] ${ptsColor(p.daily_delta)}`}>{p.daily_delta ? `${fmtPts(p.daily_delta)} ieri` : "live"}</p>
              </div>
            </div>

            <div className="mt-4 card-ink p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="kicker">Presenza netta (escluse missioni)</p>
                <span className="pill bg-white" style={{ color: STATUS_META[p.status].color }}>● {STATUS_META[p.status].label}</span>
              </div>
              <AttendanceBar pct={p.attendance_pct} valid={p.valid} attended={p.attended} role={p.role} />
              {p.attendance_points !== 0 && (
                <p className={`mt-1 text-xs font-bold ${ptsColor(p.attendance_points)}`}>Bonus/malus presenze provvisorio: {fmtPts(p.attendance_points)} pt</p>
              )}
            </div>

            {p.history.length > 0 && (
              <div className="mt-4">
                <p className="kicker mb-2">Andamento settimanale</p>
                <div className="flex h-20 items-end gap-1.5" data-testid="politician-history-chart">
                  {p.history.map((h) => {
                    const max = Math.max(...p.history.map((x) => Math.abs(x.points)), 1);
                    return (
                      <div key={h.gw} className="flex flex-1 flex-col items-center gap-1" title={`${h.label}: ${fmtPts(h.points)} pt`}>
                        <span className={`num text-[10px] ${ptsColor(h.points)}`}>{fmtPts(h.points, false)}</span>
                        <div className="w-full rounded-t-[4px] border border-ink" style={{ height: `${Math.max(4, (Math.abs(h.points) / max) * 48)}px`, background: h.points >= 0 ? (h.consolidated ? "#059669" : "#A7F3D0") : "#E11D48" }} />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {p.key_actions.length > 0 && (
              <div className="mt-4" data-testid="politician-key-actions">
                <p className="kicker mb-2">Atti di rilievo · tutto lo storico</p>
                <ul className="divide-y divide-rule rounded-[14px] border-[1.5px] border-ink bg-gold-bg/40">
                  {p.key_actions.map((a, i) => (
                    <li key={i} className="flex items-start gap-3 px-3 py-2.5" data-testid={`politician-key-action-${i}`}>
                      <span className={`num w-10 shrink-0 text-sm ${ptsColor(a.points)}`}>{fmtPts(a.points)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] leading-snug">{a.label}</p>
                        <p className="text-[11px] text-muted-ink">{fmtDay(a.date)}</p>
                      </div>
                      {a.url && (
                        <a href={a.url} target="_blank" rel="noreferrer" className="text-cobalt" aria-label="Atto ufficiale" data-testid={`politician-key-action-link-${i}`}>
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4">
              <p className="kicker mb-2">Ultimi atti a punti</p>
              {p.recent_actions.length === 0 ? (
                <p className="text-sm text-muted-ink">Nessun atto a punti nel periodo importato.</p>
              ) : (
                <ul className="divide-y divide-rule rounded-[14px] border-[1.5px] border-ink bg-white">
                  {p.recent_actions.map((a, i) => (
                    <li key={i} className="flex items-start gap-3 px-3 py-2.5">
                      <span className={`num w-10 shrink-0 text-sm ${ptsColor(a.points)}`}>{fmtPts(a.points)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] leading-snug">{a.label}</p>
                        <p className="text-[11px] text-muted-ink">{fmtDay(a.date)}</p>
                      </div>
                      {a.url && (
                        <a href={a.url} target="_blank" rel="noreferrer" className="text-cobalt" aria-label="Atto ufficiale" data-testid="politician-action-link">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {p.corrections.length > 0 && <CorrectionsHistory rows={p.corrections} />}

            {p.portrait && (
              <p className="mt-4 text-[10px] leading-snug text-muted-ink" data-testid="politician-portrait-credit">
                Ritratto: elaborazione grafica di FantaPolitica da una{" "}
                <a href={p.portrait.source_url} target="_blank" rel="noreferrer" className="underline">foto di {p.portrait.author}</a> su Wikimedia Commons, licenza{" "}
                {p.portrait.license_url ? <a href={p.portrait.license_url} target="_blank" rel="noreferrer" className="underline">{p.portrait.license}</a> : p.portrait.license}
                {/sa/i.test(p.portrait.license) ? "; l'illustrazione è distribuita con la stessa licenza." : "."}
              </p>
            )}

            <div className="mt-5 grid grid-cols-2 gap-2">
              {isSignedIn && <WatchButton id={p.id} />}
              <button className={cn("btn-paper w-full", !isSignedIn && "col-span-2")} onClick={() => { onClose(); nav(`/app/confronta?a=${p.id}`); }} data-testid="sheet-compare-button">
                <Scale className="h-4 w-4" /> Confronta
              </button>
            </div>

            {squad && (
              <div className="mt-2 space-y-2">
                {squad.activated && <p className="text-[11px] font-semibold text-muted-ink" data-testid="sheet-pending-rule">Ogni modifica salvata oggi diventa attiva alle 00:00 (annullabile fino alle 23:59).</p>}
                {leaving ? (
                  <button className="btn-paper w-full" disabled={keep.isPending} onClick={() => keep.mutate({ politician_id: p.id }, { onSuccess: onClose })} data-testid="sheet-keep-button">
                    <Undo2 className="h-4 w-4" /> In uscita alle 00:00 · annulla lo svincolo
                  </button>
                ) : mine ? (
                  <>
                    {mine.slot_type === "STARTER" && !mine.is_captain && (
                      <button className="btn-paper w-full" disabled={!marketOpen || captain.isPending} onClick={() => captain.mutate({ politician_id: p.id })} data-testid="sheet-set-captain-button">
                        <Crown className="h-4 w-4 text-gold" /> Nomina Capo della Coalizione (x2)
                      </button>
                    )}
                    {swapTargets.map((t) => (
                      <button key={t.politician.id} className="btn-paper w-full" disabled={!marketOpen || swap.isPending} onClick={() => swap.mutate({ a_id: p.id, b_id: t.politician.id }, { onSuccess: onClose })} data-testid={`sheet-swap-${t.politician.id}`}>
                        <ArrowLeftRight className="h-4 w-4" /> {mine.slot_type === "STARTER" ? "Manda in panchina, entra" : "Schiera titolare al posto di"} {t.politician.last_name}
                      </button>
                    ))}
                    <button className="btn-ink w-full" onClick={() => { onClose(); nav(`/app/mercato?replace=${p.id}`); }} data-testid="sheet-replace-button">
                      <ArrowLeftRight className="h-4 w-4" /> Sostituisci dal Rimpasto (budget +{p.price})
                    </button>
                    <button className="btn-paper w-full !text-coral" disabled={!marketOpen || sell.isPending} onClick={() => sell.mutate({ politician_id: p.id }, { onSuccess: () => { onClose(); if (squad.activated) nav(fillHref(p)); } })} data-testid="sheet-sell-button">
                      <Minus className="h-4 w-4" /> Solo svincola (+{p.price} crediti)
                    </button>
                  </>
                ) : (
                  <>
                    {squad.activated && !roleFull && p.price <= budget && (
                      <p className="text-[12px] text-muted-ink" data-testid="sheet-buy-hint">Entra subito nella tua Coalizione{target ? ` al posto di ${target.politician.last_name}` : ""} e fa punti dalle 00:00. Fino alle 23:59 puoi cambiarlo quante volte vuoi.</p>
                    )}
                    <button className="btn-ink w-full" disabled={!marketOpen || buy.isPending || replace.isPending || roleFull || p.price > budget}
                      onClick={() => (target ? replace.mutate({ out_id: target.politician.id, in_id: p.id }, { onSuccess: afterPick }) : buy.mutate({ politician_id: p.id }, { onSuccess: afterPick }))}
                      data-testid="sheet-buy-button">
                      <Plus className="h-4 w-4" /> {roleFull ? `${ROLE_LABEL[p.role]}: posti pieni · svincola prima qualcuno`
                        : p.price > budget ? `Crediti insufficienti (${budget})`
                        : `Acquista per ${p.price} crediti${target ? ` · al posto di ${target.politician.last_name}` : ""}`}
                    </button>
                  </>
                )}
              </div>
            )}

            <div className="mt-6 border-t border-rule pt-3">
              <button onClick={() => setReporting((v) => !v)} className="flex w-full items-center gap-2 text-left text-[13px] font-semibold text-muted-ink transition-colors duration-150 hover:text-ink" aria-expanded={reporting} data-testid="sheet-report-toggle">
                <Flag className="h-4 w-4" /> <span className="flex-1">Hai trovato un dato sbagliato? Segnalalo</span>
                <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", reporting && "rotate-180")} />
              </button>
              {reporting && <div className="mt-3 animate-rise"><ReportForm key={p.id} politicianId={p.id} actions={p.recent_actions} mode="player" /></div>}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

const KIND_LABEL: Record<PublicCorrection["kind"], string> = { exclude: "Atto annullato", adjust: "Punti corretti", add: "Atto aggiunto" };

/** Public, read-only log of Regia corrections on this politician: what changed, why, and the official source. */
function CorrectionsHistory({ rows }: { rows: PublicCorrection[] }) {
  return (
    <div className="mt-4" data-testid="politician-corrections">
      <p className="kicker mb-2 flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-emerald" /> Rettifiche della Regia</p>
      <ul className="space-y-2">
        {rows.map((c) => (
          <li key={c.id} className={cn("rounded-[14px] border-[1.5px] border-ink bg-white px-3 py-2.5", !c.active && "border-dashed opacity-70")} data-testid={`politician-correction-${c.id}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={cn("pill", c.active ? "bg-gold-bg text-gold" : "bg-paper-toned text-muted-ink")}>{c.active ? KIND_LABEL[c.kind] : "Rettifica revocata"}</span>
              {c.active ? (
                <span className="num text-[12px]">
                  {c.old_points != null && <s className="mr-1 text-muted-ink">{fmtPts(c.old_points)}</s>}
                  <span className={ptsColor(c.points)}>{fmtPts(c.points)} pt</span>
                </span>
              ) : <span className="text-[11px] font-semibold text-muted-ink">{c.kind === "add" ? "atto rimosso" : "punti originali ripristinati"}</span>}
            </div>
            <p className="mt-1.5 text-[13px] leading-snug">{c.label}</p>
            <p className="mt-1 text-[12px] leading-snug text-muted-ink"><b className="text-ink">Motivo:</b> {c.reason}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-ink">
              <span>Atto del {fmtDay(c.date)} · {c.gw_label}</span>
              <span>Rettificato il {fmtDay(c.created_at.slice(0, 10))}{c.from_report ? " su segnalazione" : ""}</span>
              {c.revoked_at && <span>Revocato il {fmtDay(c.revoked_at.slice(0, 10))}</span>}
              {c.source_url && (
                <a href={c.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-cobalt underline-offset-2 hover:underline" data-testid={`politician-correction-source-${c.id}`}>
                  Fonte ufficiale <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
