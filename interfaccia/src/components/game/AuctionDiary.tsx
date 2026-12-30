import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronDown, Trophy } from "lucide-react";
import { apiGet } from "@/lib/api";
import { Avatar } from "./Avatar";
import { ROLE_LABEL } from "@/lib/format";
import type { AuctionRound, RevealedBidStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS: Record<RevealedBidStatus, { label: string; cls: string }> = {
  won: { label: "Aggiudicata", cls: "bg-emerald text-white" },
  outbid: { label: "Superata", cls: "bg-paper text-muted-ink" },
  invalid: { label: "Non valida", cls: "bg-coral/10 text-coral" },
  taken: { label: "Già assegnato", cls: "bg-paper text-muted-ink" },
};

function fmtWhen(iso: string): string {
  return new Date(iso).toLocaleString("it-IT", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
}

/** Diario d'asta: every closed round with all sealed bids revealed. */
export function AuctionDiary({ leagueId, round }: { leagueId: string; round: number }) {
  const { data: rounds = [] } = useQuery({
    queryKey: ["auction-history", leagueId, round],
    queryFn: () => apiGet<AuctionRound[]>(`/leagues/${leagueId}/auction/history`),
  });
  const [openRound, setOpenRound] = useState<number | null>(null);
  const current = openRound ?? rounds[0]?.round ?? null;

  return (
    <section className="card-ink p-3" data-testid="auction-diary">
      <div className="mb-2 flex items-center gap-2">
        <BookOpen className="h-4 w-4 text-gold" />
        <p className="kicker">Diario d'asta · buste svelate</p>
      </div>
      {rounds.length === 0 ? (
        <p className="text-sm text-muted-ink" data-testid="auction-diary-empty">Le buste restano sigillate fino alla scadenza del turno: qui le vedrai tutte, con chi ha offerto quanto.</p>
      ) : (
        <div className="space-y-2">
          {rounds.map((r) => {
            const isOpen = current === r.round;
            const assigned = r.lots.filter((l) => l.winner_squad_name).length;
            return (
              <div key={r.round} className="rounded-[10px] border-[1.5px] border-ink bg-white" data-testid={`auction-diary-round-${r.round}`}>
                <button onClick={() => setOpenRound(isOpen ? -1 : r.round)} className="flex w-full items-center gap-2 px-3 py-2 text-left"
                  data-testid={`auction-diary-round-toggle-${r.round}`} aria-expanded={isOpen}>
                  <span className="num text-lg">T{r.round}</span>
                  <span className="flex-1 text-[12px] text-muted-ink">chiuso {fmtWhen(r.resolved_at)} · {assigned}/{r.lots.length} aggiudicati</span>
                  <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", isOpen && "rotate-180")} />
                </button>
                {isOpen && (
                  <div className="space-y-2 border-t border-rule px-3 py-2 animate-rise">
                    {r.lots.map((lot) => (
                      <div key={lot.politician.id} className="border-b border-rule pb-2 last:border-0 last:pb-0" data-testid={`auction-diary-lot-${r.round}-${lot.politician.id}`}>
                        <div className="flex items-center gap-2">
                          <Avatar p={lot.politician} size={28} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-serif text-[14px] font-bold leading-tight">{lot.politician.full_name}</p>
                            <p className="text-[11px] text-muted-ink">{ROLE_LABEL[lot.politician.role]} · {lot.bids.length} {lot.bids.length === 1 ? "busta" : "buste"}</p>
                          </div>
                          {lot.winner_squad_name ? (
                            <span className="flex items-center gap-1 text-[12px] font-bold" data-testid={`auction-diary-winner-${r.round}-${lot.politician.id}`}>
                              <Trophy className="h-3.5 w-3.5 text-gold" /> <span className="max-w-[96px] truncate">{lot.winner_squad_name}</span> <span className="num">{lot.amount}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold uppercase text-muted-ink">Invenduto</span>
                          )}
                        </div>
                        <ul className="mt-1.5 space-y-1 pl-9">
                          {lot.bids.map((b, i) => (
                            <li key={i} className={cn("flex items-center gap-2 text-[12px]", b.is_mine && "font-bold")}>
                              <span className="num w-9 text-right">{b.amount}</span>
                              <span className="min-w-0 flex-1 truncate">{b.squad_name}{b.is_mine && " (tu)"}</span>
                              <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", STATUS[b.status].cls)}>{STATUS[b.status].label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
