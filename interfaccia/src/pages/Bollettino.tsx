import { StrategyGuideLink } from "@/components/game/StrategyGuide";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, ExternalLink, Newspaper, Trophy, TrendingDown } from "lucide-react";
import { Avatar } from "@/components/game/Avatar";
import { PoliticianSheet } from "@/components/game/PoliticianSheet";
import { apiGet } from "@/lib/api";
import { useBulletin } from "@/lib/hooks";
import { ROLE_LABEL, fmtDay, fmtPts, ptsColor } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Bollettino as B, DayTop, Politician } from "@/lib/types";

const CHAMBER: Record<string, { label: string; cls: string }> = {
  CAMERA: { label: "Camera", cls: "bg-[#B91C1C] text-white" },
  SENATO: { label: "Senato", cls: "bg-[#1D4ED8] text-white" },
  GOVERNO: { label: "Governo", cls: "bg-[#D97706] text-white" },
};
const OUTCOME: Record<string, string> = { APPROVED: "Approvato", REJECTED: "Respinto", HELD: "Svolto" };

function PolRow({ p, value, onOpen, testId, pct }: { p: Politician; value: number; onOpen: (id: string) => void; testId: string; pct?: boolean }) {
  return (
    <li>
      <button onClick={() => onOpen(p.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors duration-150 hover:bg-paper-toned" data-testid={testId}>
        <Avatar p={p} size={36} showStatus={false} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-bold">{p.full_name}</span>
          <span className="block truncate text-[11px] text-muted-ink">{p.gov_title ?? ROLE_LABEL[p.role]} · {p.party_group}</span>
        </span>
        <span className={`num text-sm ${pct ? "text-emerald" : ptsColor(value)}`}>{pct ? `${Math.round(value)}%` : fmtPts(value)}</span>
      </button>
    </li>
  );
}

function Board({ title, icon, rows, onOpen, id, pct }: { title: string; icon: React.ReactNode; rows: DayTop[]; onOpen: (id: string) => void; id: string; pct?: boolean }) {
  return (
    <section data-testid={`bollettino-${id}`}>
      <p className="kicker mb-2 flex items-center gap-1.5">{icon} {title}</p>
      {rows.length === 0 ? <p className="card-ink p-3 text-sm text-muted-ink">Nessun dato per ora.</p> : (
        <ul className="divide-y divide-rule overflow-hidden rounded-[14px] border-[1.5px] border-ink bg-white">
          {rows.map((r) => <PolRow key={r.politician.id} p={r.politician} value={r.points} onOpen={onOpen} pct={pct} testId={`bollettino-${id}-${r.politician.id}`} />)}
        </ul>
      )}
    </section>
  );
}

/** Il Bollettino: yesterday in the Chambers (acts + points), tomorrow's agenda (official links), top performers. */
export default function Bollettino() {
  const { data } = useQuery({ queryKey: ["bollettino"], queryFn: () => apiGet<B>("/bollettino") });
  const { data: week } = useBulletin();
  const [sel, setSel] = useState<string | null>(null);

  return (
    <div className="space-y-5" data-testid="bollettino-page">
      <div>
        <p className="kicker">Notizie dal Palazzo</p>
        <h1 className="font-serif text-[30px] font-black leading-none">Il Bollettino</h1>
        <p className="mt-1 text-sm text-muted-ink">Cosa si è votato, chi ha fatto punti e cosa arriva in Aula domani.</p>
        <div className="mt-1.5"><StrategyGuideLink variant="inline" /></div>
      </div>

      <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8 lg:space-y-0">
        <div className="space-y-5">
          <section className="card-ink overflow-hidden" data-testid="bollettino-yesterday">
            <div className="flex items-center justify-between border-b-[1.5px] border-ink bg-ink px-4 py-2.5 text-paper">
              <p className="flex items-center gap-2 font-serif text-lg font-black"><Newspaper className="h-4 w-4" /> In Aula · {fmtDay(data?.day)}</p>
              <span className="text-[11px] text-paper/70">{data?.events.length ?? 0} votazioni e atti</span>
            </div>
            {!data ? <p className="p-4 text-sm text-muted-ink">Caricamento…</p> : data.events.length === 0 ? (
              <p className="p-4 text-sm text-muted-ink">Nessuna seduta importata di recente.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {data.events.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 px-4 py-3" data-testid={`bollettino-event-${e.id}`}>
                    <span className={cn("mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", CHAMBER[e.source_system]?.cls)}>{CHAMBER[e.source_system]?.label}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold leading-snug">{e.title}</p>
                      <p className="mt-0.5 text-[11px] text-muted-ink">
                        <b className={e.outcome === "REJECTED" ? "text-coral" : "text-emerald"}>{OUTCOME[e.outcome] ?? e.outcome}</b> · {e.scored} politici a punti · <span className={ptsColor(e.points)}>{fmtPts(e.points)} pt assegnati</span>
                      </p>
                    </div>
                    {e.url && <a href={e.url} target="_blank" rel="noreferrer" className="shrink-0 text-cobalt" aria-label="Atto ufficiale" data-testid={`bollettino-event-link-${e.id}`}><ExternalLink className="h-4 w-4" /></a>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section data-testid="bollettino-tomorrow">
            <p className="kicker mb-2 flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5 text-gold" /> Domani in Aula · {fmtDay(data?.tomorrow)}</p>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {data?.agenda.map((a, i) => (
                <li key={i}>
                  <a href={a.url} target="_blank" rel="noreferrer" className="card-ink card-ink-hover flex h-full items-start gap-3 p-3" data-testid={`bollettino-agenda-${i}`}>
                    <span className={cn("mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", CHAMBER[a.chamber]?.cls)}>{CHAMBER[a.chamber]?.label}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-bold leading-snug">{a.title}</span>
                      <span className="mt-1 flex flex-wrap gap-1">{a.roles.map((r) => <span key={r} className="pill bg-paper-toned text-[10px]">{r}</span>)}</span>
                    </span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-cobalt" />
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-muted-ink">{data?.agenda_note}</p>
          </section>
        </div>

        <aside className="space-y-5">
          <Board id="day-top" title={`Top del giorno · ${fmtDay(data?.day)}`} icon={<Trophy className="h-3.5 w-3.5 text-gold" />} rows={data?.day_top ?? []} onOpen={setSel} />
          {(data?.day_flop.length ?? 0) > 0 && <Board id="day-flop" title="In calo" icon={<TrendingDown className="h-3.5 w-3.5 text-coral" />} rows={data!.day_flop} onOpen={setSel} />}
          <Board id="week-top" title={`Top performer · ${week?.gw_label ?? "settimana"}`} icon={<Trophy className="h-3.5 w-3.5 text-politica" />}
            rows={(week?.top_scorers ?? []).map((r) => ({ politician: r.politician, points: r.value }))} onOpen={setSel} />
          <Board id="week-present" title="Stakanovisti (presenze)" icon={<Trophy className="h-3.5 w-3.5 text-emerald" />}
            rows={(week?.stakanovisti ?? []).map((r) => ({ politician: r.politician, points: r.value }))} onOpen={setSel} pct />
        </aside>
      </div>
      <PoliticianSheet id={sel} onClose={() => setSel(null)} />
    </div>
  );
}
