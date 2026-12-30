import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Crown, Trophy } from "lucide-react";
import { Emblem } from "@/components/game/Avatar";
import { apiGet } from "@/lib/api";
import { ROLE_LABEL, fmtPts, ptsColor } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CoalitionCompare, CompareMember, CompareSide } from "@/lib/types";

function SideHead({ s, align }: { s: CompareSide; align: "left" | "right" }) {
  return (
    <div className={cn("flex min-w-0 flex-1 items-center gap-3", align === "right" && "flex-row-reverse text-right")} data-testid={`coalition-compare-head-${s.is_me ? "me" : "other"}`}>
      <Emblem c1={s.color1} c2={s.color2} iconId={s.icon_id} size={52} />
      <div className="min-w-0">
        <p className="kicker">{s.is_me ? "La tua Coalizione" : "Avversaria"}</p>
        <p className="truncate font-serif text-xl font-black leading-tight">{s.name}</p>
        <p className="num text-2xl">{fmtPts(s.total, false)} <span className="font-sans text-xs font-semibold text-muted-ink">pt in lega</span></p>
      </div>
    </div>
  );
}

function Lineup({ rows, title }: { rows: CompareMember[]; title: string }) {
  return (
    <section>
      <p className="kicker mb-2">{title}</p>
      <ul className="divide-y divide-rule rounded-[14px] border-[1.5px] border-ink bg-white">
        {rows.map((m) => (
          <li key={m.politician_id} className={cn("flex items-center gap-2 px-3 py-2", m.common && "bg-gold-bg/60")}>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold">{m.full_name} {m.captain && <Crown className="inline h-3.5 w-3.5 text-gold" />}</span>
              <span className="text-[10px] text-muted-ink">{ROLE_LABEL[m.role]}{m.common ? " · in comune" : ""}</span>
            </span>
            <span className={`num text-sm ${ptsColor(m.points)}`}>{fmtPts(m.points)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** My coalition vs a league-mate's, week by week (certified weeks + the live one while lineups are locked). */
export default function CoalizioniConfronto() {
  const { id = "", squadId = "" } = useParams();
  const { data: c, isLoading, isError } = useQuery({
    queryKey: ["coalition-compare", id, squadId],
    queryFn: () => apiGet<CoalitionCompare>(`/leagues/${id}/compare/${squadId}`),
    retry: false,
  });
  if (isLoading) return <p className="text-muted-ink">Caricamento confronto…</p>;
  if (isError || !c) return <p className="text-muted-ink" data-testid="coalition-compare-error">Confronto non disponibile. <Link className="underline" to={`/app/leghe/${id}`}>Torna alla lega</Link></p>;

  const max = Math.max(1, ...c.weeks.flatMap((w) => [Math.abs(w.me ?? 0), Math.abs(w.other ?? 0)]));
  const diff = c.me.total - c.other.total;
  let runMe = 0;
  let runOther = 0;

  return (
    <div className="space-y-5" data-testid="coalition-compare-page">
      <Link to={`/app/leghe/${c.league_id}`} className="text-sm font-semibold text-muted-ink hover:text-ink" data-testid="coalition-compare-back">← {c.league_name}</Link>

      <div className="card-ink p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <SideHead s={c.me} align="left" />
          <div className="on-dark flex shrink-0 flex-col items-center rounded-[14px] bg-ink px-5 py-3 text-paper" data-testid="coalition-compare-score">
            <Trophy className="h-5 w-5 text-gold" />
            <p className="font-serif text-2xl font-black"><span className="text-gold">{c.me.weeks_won}</span> – <span className="text-gold">{c.other.weeks_won}</span></p>
            <p className="text-[10px] uppercase tracking-wider text-paper/60">settimane vinte</p>
          </div>
          <SideHead s={c.other} align="right" />
        </div>
        <p className={cn("mt-3 text-center text-sm font-semibold", diff > 0 ? "text-emerald" : diff < 0 ? "text-coral" : "text-muted-ink")} data-testid="coalition-compare-gap">
          {diff === 0 ? "Siete appaiati in classifica" : diff > 0 ? `Sei avanti di ${fmtPts(diff, false)} punti` : `Sei indietro di ${fmtPts(-diff, false)} punti`}
        </p>
      </div>

      {c.weeks.length === 0 ? (
        <p className="card-ink border-dashed p-6 text-center text-sm text-muted-ink" data-testid="coalition-compare-empty">Nessuna settimana giocata in questa lega: il confronto parte dal primo consolidamento.</p>
      ) : (
        <section className="card-ink overflow-hidden" data-testid="coalition-compare-weeks">
          <div className="grid grid-cols-[minmax(0,1.3fr)_1fr_auto_1fr] items-center gap-2 bg-ink px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-paper">
            <span>Settimana</span><span className="text-right">Tu</span><span className="w-16 text-center">Δ</span><span>{c.other.name}</span>
          </div>
          {c.weeks.map((w) => {
            const both = w.me !== null && w.other !== null;
            const win = both ? (w.me! > w.other! ? "me" : w.other! > w.me! ? "other" : null) : null;
            if (!w.live) {
              runMe += w.me ?? 0;
              runOther += w.other ?? 0;
            }
            return (
              <div key={w.gw} className="grid grid-cols-[minmax(0,1.3fr)_1fr_auto_1fr] items-center gap-2 border-b border-rule px-4 py-2.5 last:border-0" data-testid={`coalition-compare-week-${w.gw}`}>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-bold">{w.label.split(" · ")[0]} <span className="hidden font-normal text-muted-ink sm:inline">· {w.label.split(" · ")[1]}</span></span>
                  <span className="text-[10px] text-muted-ink">{w.live ? "in corso · provvisorio" : `progressivo ${fmtPts(runMe, false)} – ${fmtPts(runOther, false)}`}</span>
                </span>
                <span className="flex items-center justify-end gap-2">
                  <span className={cn("num text-sm", win === "me" && "text-emerald")}>{w.me === null ? "—" : fmtPts(w.me, false)}</span>
                  {w.me !== null && <span className="hidden h-3 rounded-l-[3px] border border-ink bg-ink transition-[width] duration-300 sm:block" style={{ width: `${Math.max(2, (Math.abs(w.me) / max) * 90)}px` }} />}
                </span>
                <span className={cn("num w-16 text-center text-[12px]", both ? ptsColor(w.me! - w.other!) : "text-muted-ink")}>{both ? fmtPts(w.me! - w.other!) : "—"}</span>
                <span className="flex items-center gap-2">
                  {w.other !== null && <span className="hidden h-3 rounded-r-[3px] border border-ink bg-gold transition-[width] duration-300 sm:block" style={{ width: `${Math.max(2, (Math.abs(w.other) / max) * 90)}px` }} />}
                  <span className={cn("num text-sm", win === "other" && "text-emerald")}>{w.other === null ? "—" : fmtPts(w.other, false)}</span>
                </span>
              </div>
            );
          })}
        </section>
      )}

      {c.lineup_label && (
        <div className="space-y-2">
          <p className="text-[12px] text-muted-ink">Formazioni certificate di <b className="text-ink">{c.lineup_label}</b> (punti effettivi, Capitano x2). In giallo i politici in comune. Le mosse di Rimpasto in corso restano private.</p>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" data-testid="coalition-compare-lineups">
            <Lineup rows={c.me_lineup} title={c.me.name} />
            <Lineup rows={c.other_lineup} title={c.other.name} />
          </div>
        </div>
      )}
    </div>
  );
}
