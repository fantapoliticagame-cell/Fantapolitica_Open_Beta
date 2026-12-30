import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowLeftRight, ArrowUp, Clock, Crown, ListOrdered, Plus, Undo2 } from "lucide-react";
import { Avatar } from "./Avatar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSquadAction } from "@/lib/hooks";
import type { PendingChange, Politician, Squad } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Lookup of tomorrow's changes for the active lineup shown today. */
export interface PendingIndex {
  outgoing: Map<string, Politician | null>; // active today → leaves at 00:00 (value: who arrives)
  incoming: Map<string, Politician | null>; // bought today → active from 00:00 (value: who it replaces)
  captainTo: string | null;
  captainFrom: string | null;
  moves: Map<string, "TO_STARTER" | "TO_BENCH">;
  order: boolean;
  count: number;
}

export function pendingIndex(squad: Squad | undefined): PendingIndex {
  const ix: PendingIndex = { outgoing: new Map(), incoming: new Map(), captainTo: null, captainFrom: null, moves: new Map(), order: false, count: 0 };
  for (const c of squad?.pending ?? []) {
    if (c.kind === "OUT") ix.outgoing.set(c.politician.id, c.counterpart);
    else if (c.kind === "IN") ix.incoming.set(c.politician.id, c.counterpart);
    else if (c.kind === "CAPTAIN") { ix.captainTo = c.politician.id; ix.captainFrom = c.counterpart?.id ?? null; }
    else if (c.kind === "ORDER") ix.order = true;
    else ix.moves.set(c.politician.id, c.kind);
  }
  ix.count = (squad?.pending ?? []).filter((c) => c.kind !== "OUT" || !c.counterpart).length;
  return ix;
}

function useCountdownTo(iso: string | undefined): string {
  const qc = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const ms = iso ? Date.parse(iso) - now : 0;
  useEffect(() => {
    if (iso && ms < -60_000) { // past 00:00: fetch the new active lineup
      void qc.invalidateQueries({ queryKey: ["squad"] });
      void qc.invalidateQueries({ queryKey: ["state"] });
    }
  }, [iso, ms, qc]);
  if (!iso || ms <= 0) return "in chiusura";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** "Modifiche per domani aperte · Blocco alle 23:59" with a live countdown. */
export function LockBar({ lockAt, pending, className }: { lockAt?: string; pending: number; className?: string }) {
  const left = useCountdownTo(lockAt);
  return (
    <div className={cn("flex items-center gap-2 rounded-[12px] border-[1.5px] border-ink bg-white px-3 py-2 text-[12px]", className)} data-testid="lock-countdown-bar">
      <span className="relative flex h-2.5 w-2.5 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald opacity-60" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-ink bg-emerald" />
      </span>
      <p className="min-w-0 flex-1 font-semibold leading-tight" data-testid="lock-countdown-text">Modifiche per domani aperte · Blocco alle 23:59</p>
      <span className="num shrink-0 text-muted-ink" data-testid="lock-countdown-left"><Clock className="mr-0.5 inline h-3 w-3" />{left}</span>
      {pending > 0 && <span className="pill shrink-0 border-dashed border-gold bg-gold-bg text-[10px]" data-testid="lock-countdown-pending">{pending} in attesa</span>}
    </div>
  );
}

/** Dashed "Dal 00:00" chip: mini-avatar + surname of who arrives (or a lineup move). */
export function ArrivalChip({ p, label, icon, onClick, testId, className }: {
  p?: Politician | null; label?: string; icon?: React.ReactNode; onClick?: () => void; testId: string; className?: string;
}) {
  return (
    <button type="button" onClick={onClick} data-testid={testId}
      className={cn("inline-flex max-w-full items-center gap-1 rounded-full border-[1.5px] border-dashed border-gold bg-gold-bg py-0.5 pl-0.5 pr-2 text-[10px] font-bold leading-none text-ink transition-transform duration-150 hover:-translate-y-px active:scale-95", className)}>
      <span className="shrink-0 rounded-full bg-gold px-1.5 py-[3px] text-[9px] font-black uppercase tracking-wide text-white">Dalle 00:00</span>
      {p ? <Avatar p={p} size={18} showStatus={false} /> : icon}
      <span className="truncate">{label ?? p?.last_name}</span>
    </button>
  );
}

export function OutgoingTag({ testId, className }: { testId: string; className?: string }) {
  return <span className={cn("pill border-coral bg-coral px-1.5 py-0 text-[9px] font-black uppercase tracking-wide text-white", className)} data-testid={testId}>In uscita</span>;
}

export type CancelTarget = { kind: "market"; politicianId: string; title: string; text: string } | { kind: "lineup"; title: string; text: string };

export function marketTarget(out: Politician | null, inc: Politician | null): CancelTarget {
  const id = (inc ?? out)!.id;
  if (out && inc) return { kind: "market", politicianId: id, title: `Annullare ${inc.last_name} al posto di ${out.last_name}?`, text: `${inc.last_name} torna nel Listone (crediti restituiti subito) e ${out.last_name} resta nella tua Coalizione anche domani.` };
  if (inc) return { kind: "market", politicianId: id, title: `Annullare l'acquisto di ${inc.last_name}?`, text: "Il politico torna nel Listone e i crediti ti vengono restituiti subito." };
  return { kind: "market", politicianId: id, title: `Tenere ${out!.last_name}?`, text: `${out!.last_name} non esce più alle 00:00: i crediti incassati dalla cessione vengono riscalati.` };
}

export const LINEUP_TARGET: CancelTarget = { kind: "lineup", title: "Ripristinare la formazione di oggi?", text: "Capitano, scambi titolare/riserva e ordine delle riserve tornano come nella formazione attiva oggi. I cambi di Rimpasto restano in attesa." };

export function CancelPendingDialog({ target, onClose }: { target: CancelTarget | null; onClose: () => void }) {
  const revert = useSquadAction<{ politician_id: string }>("/squad/me/revert", "Cambio annullato");
  const revertLineup = useSquadAction<undefined>("/squad/me/revert-lineup", "Formazione di oggi ripristinata per domani");
  const busy = revert.isPending || revertLineup.isPending;
  const confirm = () => {
    if (!target) return;
    if (target.kind === "market") revert.mutate({ politician_id: target.politicianId }, { onSuccess: onClose });
    else revertLineup.mutate(undefined, { onSuccess: onClose });
  };
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm" data-testid="pending-cancel-dialog">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">{target?.title}</DialogTitle>
          <DialogDescription>{target?.text} Puoi annullare fino alle 23:59.</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <button className="btn-paper" onClick={onClose} data-testid="pending-cancel-dismiss">Lascia il cambio</button>
          <button className="btn-ink" disabled={busy} onClick={confirm} data-testid="pending-cancel-confirm"><Undo2 className="h-4 w-4" /> Annulla il cambio</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const MOVE_ICON = { TO_STARTER: <ArrowUp className="h-3 w-3" />, TO_BENCH: <ArrowDown className="h-3 w-3" /> };

/** Rimpasto opened to fill the seat a released politician leaves free (same role, budget = credits). */
export const fillHref = (out: { id: string; role: string }) => `/app/mercato?posto=${out.role}&uscito=${out.id}`;

/** All changes scheduled for 00:00, each with its own cancel button. */
export function PendingPanel({ squad, onCancel }: { squad: Squad; onCancel: (t: CancelTarget) => void }) {
  const rows: { key: string; c: PendingChange }[] = squad.pending.filter((c) => !(c.kind === "OUT" && c.counterpart)).map((c) => ({ key: `${c.kind}-${c.politician.id}`, c }));
  if (!rows.length) return null;
  return (
    <section className="card-ink border-dashed !border-gold bg-gold-bg/60 p-3" data-testid="pending-panel">
      <div className="mb-2 flex items-baseline justify-between">
        <p className="font-serif text-lg font-black">Cambi di oggi</p>
        <span className="text-[11px] font-semibold text-muted-ink">fanno punti dalle 00:00</span>
      </div>
      <ul className="space-y-1.5">
        {rows.map(({ key, c }) => {
          const market = c.kind === "IN" || c.kind === "OUT";
          const text = c.kind === "IN" ? (c.counterpart ? `al posto di ${c.counterpart.last_name} · punti dalle 00:00 (${c.counterpart.last_name} fino alle 23:59)` : "in uno slot libero · punti dalle 00:00")
            : c.kind === "OUT" ? "svincolato · punti fino alle 23:59, poi slot vuoto (0 punti)" : c.kind === "CAPTAIN" ? `nuovo Capitano${c.counterpart ? ` (oggi: ${c.counterpart.last_name})` : ""}`
            : c.kind === "TO_STARTER" ? "passa titolare" : c.kind === "TO_BENCH" ? "va in panchina" : "nuovo ordine delle riserve";
          return (
            <li key={key} className="flex items-center gap-2 rounded-[10px] border border-ink/20 bg-white px-2 py-1.5" data-testid={`pending-row-${c.kind.toLowerCase()}-${c.politician.id}`}>
              {c.kind === "CAPTAIN" ? <Crown className="h-4 w-4 shrink-0 text-gold" /> : c.kind === "ORDER" ? <ListOrdered className="h-4 w-4 shrink-0" /> : c.kind in MOVE_ICON ? MOVE_ICON[c.kind as keyof typeof MOVE_ICON] : <Avatar p={c.politician} size={26} showStatus={false} />}
              <p className="min-w-0 flex-1 truncate text-[12px]"><b className="font-serif">{c.kind === "ORDER" ? "Panchina" : c.politician.last_name}</b> {text}</p>
              {c.kind === "OUT" && (
                <Link to={fillHref(c.politician)} className="pill shrink-0 bg-ink px-2 py-0.5 text-[10px] text-paper transition-transform duration-150 active:scale-95" data-testid={`pending-fill-${c.politician.id}`}>
                  <Plus className="h-3 w-3" /> Scegli chi entra
                </Link>
              )}
              {c.kind === "IN" && (
                <Link to={`/app/mercato?replace=${c.politician.id}`} className="pill shrink-0 bg-white px-2 py-0.5 text-[10px] transition-colors duration-150 hover:bg-ink hover:text-paper" data-testid={`pending-change-${c.politician.id}`}>
                  <ArrowLeftRight className="h-3 w-3" /> Cambia
                </Link>
              )}
              <button className="pill shrink-0 bg-white px-2 py-0.5 text-[10px] transition-colors duration-150 hover:bg-ink hover:text-paper"
                onClick={() => onCancel(market ? marketTarget(c.kind === "OUT" ? c.politician : c.counterpart, c.kind === "IN" ? c.politician : null) : LINEUP_TARGET)}
                data-testid={`pending-cancel-${c.kind.toLowerCase()}-${c.politician.id}`}>
                <Undo2 className="h-3 w-3" /> Annulla
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
