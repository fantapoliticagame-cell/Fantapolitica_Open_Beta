import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Crown, Eye, Scale } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { apiGet } from "@/lib/api";
import { useIsDesktop } from "@/lib/hooks";
import { fmtDay, fmtPts, ptsColor } from "@/lib/format";
import type { RivalSquad, StandingRow } from "@/lib/types";
import { Avatar, Emblem } from "./Avatar";
import { Hemicycle } from "./Hemicycle";
import { PoliticianSheet } from "./PoliticianSheet";

interface Props {
  leagueId: string;
  standings: StandingRow[];
  index: number | null; // position in the standings of the coalition shown
  onIndex: (i: number | null) => void;
}

/** Emiciclo of any coalition in the standings: today's lineup only (tomorrow's pending moves stay private). ‹ › browse the table. */
export function RivalSheet({ leagueId, standings, index, onIndex }: Props) {
  const desktop = useIsDesktop();
  const [sel, setSel] = useState<string | null>(null);
  const row = index === null ? null : standings[index];
  const { data, isLoading, isError } = useQuery({
    queryKey: ["rival", leagueId, row?.squad_id],
    queryFn: () => apiGet<RivalSquad>(`/leagues/${leagueId}/squads/${row!.squad_id}`),
    enabled: !!row,
  });
  const starters = (data?.members ?? []).filter((m) => m.slot_type === "STARTER");
  const bench = (data?.members ?? []).filter((m) => m.slot_type === "BENCH").sort((a, b) => (a.bench_order ?? 0) - (b.bench_order ?? 0));
  const captain = starters.find((m) => m.is_captain);
  const go = (d: number) => index !== null && onIndex(Math.min(standings.length - 1, Math.max(0, index + d)));

  return (
    <>
      <Sheet open={!!row} onOpenChange={(o) => !o && onIndex(null)}>
        <SheetContent side={desktop ? "right" : "bottom"} data-testid="rival-sheet"
          className={desktop ? "h-full w-[560px] overflow-y-auto border-l-[1.5px] border-ink bg-paper p-0 sm:max-w-[560px]" : "mx-auto max-h-[92vh] max-w-md overflow-y-auto rounded-t-[20px] border-[1.5px] border-ink bg-paper p-0"}>
          {row && (
            <div className="p-5 pb-8">
              <SheetHeader className="p-0">
                <div className="flex items-center gap-3 pr-8">
                  <Emblem c1={row.color1} c2={row.color2} iconId={row.icon_id} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="kicker" data-testid="rival-rank">{row.rank}° in classifica{row.is_me ? " · la tua Coalizione" : ""}</p>
                    <SheetTitle className="truncate font-serif text-[24px] font-black leading-tight text-ink" data-testid="rival-name">{row.squad_name}</SheetTitle>
                  </div>
                </div>
                <SheetDescription className="sr-only">Emiciclo in campo oggi di {row.squad_name}</SheetDescription>
              </SheetHeader>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <Stat label="Totale" value={fmtPts(row.points, false)} testid="rival-total" />
                <Stat label="Settimana" value={fmtPts(data?.week_points ?? row.week_points)} testid="rival-week" tone={ptsColor(data?.week_points ?? row.week_points)} />
                <Stat label="Crediti in campo" value={data ? String(data.credits_spent) : "—"} testid="rival-credits" />
              </div>

              {isLoading && <p className="py-16 text-center text-muted-ink" data-testid="rival-loading">Caricamento Emiciclo…</p>}
              {isError && <p className="py-16 text-center text-muted-ink" data-testid="rival-error">Emiciclo non disponibile.</p>}
              {data && !data.activated && (
                <p className="card-ink mt-4 p-4 text-sm text-muted-ink" data-testid="rival-not-active">Questa Coalizione non è ancora scesa in campo: la rosa non è completa.</p>
              )}
              {data && data.activated && (
                <>
                  <p className="mt-4 flex items-center gap-1.5 text-[12px] text-muted-ink" data-testid="rival-day-note">
                    <Eye className="h-3.5 w-3.5 shrink-0" /> In campo oggi{data.active_date ? `, ${fmtDay(data.active_date)}` : ""}. Le mosse preparate per domani restano riservate.
                  </p>
                  <div className="card-ink mt-2 bg-white/60 px-2 pb-1 pt-3"><Hemicycle starters={starters} onSelect={setSel} compact /></div>
                  {captain && (
                    <p className="mt-2 flex items-center gap-1.5 text-[13px]" data-testid="rival-captain">
                      <Crown className="h-4 w-4 text-gold" /> Capitano: <span className="font-bold">{captain.politician.full_name}</span> <span className="text-muted-ink">(punti x2)</span>
                    </p>
                  )}
                  {bench.length > 0 && (
                    <div className="mt-4">
                      <p className="kicker mb-2">Panchina · in ordine di ingresso</p>
                      <div className="grid grid-cols-4 gap-2" data-testid="rival-bench">
                        {bench.map((m, i) => (
                          <button key={m.politician.id} onClick={() => setSel(m.politician.id)} data-testid={`rival-bench-${i + 1}`}
                            className="card-ink flex flex-col items-center gap-1 p-2 transition-transform duration-150 hover:-translate-y-0.5 active:scale-95">
                            <Avatar p={m.politician} size={40} />
                            <span className="max-w-full truncate text-[11px] font-bold">{i + 1}. {m.politician.last_name}</span>
                            <span className={`num text-[10px] ${ptsColor(m.live_points)}`}>{fmtPts(m.live_points)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="mt-5 flex items-center gap-2">
                <button onClick={() => go(-1)} disabled={index === 0} className="btn-paper !px-3" aria-label="Coalizione precedente" data-testid="rival-prev-button"><ChevronLeft className="h-4 w-4" /></button>
                {!row.is_me ? (
                  <Link to={`/app/leghe/${leagueId}/confronta/${row.squad_id}`} className="btn-ink flex-1 justify-center" data-testid="rival-compare-link">
                    <Scale className="h-4 w-4" /> Confronta con la mia
                  </Link>
                ) : <span className="flex-1 text-center text-[12px] text-muted-ink">Questa è la tua Coalizione</span>}
                <button onClick={() => go(1)} disabled={index === standings.length - 1} className="btn-paper !px-3" aria-label="Coalizione successiva" data-testid="rival-next-button"><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
      <PoliticianSheet id={sel} onClose={() => setSel(null)} />
    </>
  );
}

function Stat({ label, value, testid, tone }: { label: string; value: string; testid: string; tone?: string }) {
  return (
    <div className="rounded-[10px] border-[1.5px] border-ink bg-white px-2 py-2 text-center">
      <p className="text-[9px] font-bold uppercase tracking-wider text-muted-ink">{label}</p>
      <p className={`num text-lg font-black ${tone ?? ""}`} data-testid={testid}>{value}</p>
    </div>
  );
}
