import { useState } from "react";
import { Link } from "react-router-dom";
import { Scale, Star, TrendingDown, TrendingUp } from "lucide-react";
import { Avatar } from "@/components/game/Avatar";
import { PoliticianSheet } from "@/components/game/PoliticianSheet";
import { WatchButton, useWatchlist } from "@/components/game/WatchButton";
import { ROLE_LABEL, fmtDay, fmtPts, ptsColor } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Watchlist: politicians the player keeps an eye on, with price moves (last repricing and since added). */
export default function Osservati() {
  const { data, isLoading } = useWatchlist();
  const [sel, setSel] = useState<string | null>(null);
  const items = data?.items ?? [];
  const moved = items.filter((i) => i.politician.price_change !== 0);

  return (
    <div className="space-y-4" data-testid="watchlist-page">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="kicker">Da tenere d'occhio</p>
          <h1 className="font-serif text-[30px] font-black leading-none">Osservati</h1>
          <p className="mt-1 text-sm text-muted-ink">Le quotazioni cambiano la domenica alle 20:00: se si muovono, ti arriva un avviso sul telefono.</p>
        </div>
        <span className="pill shrink-0 bg-white" data-testid="watchlist-count">{items.length}/{data?.max ?? 30}</span>
      </div>

      {moved.length > 0 && (
        <div className="card-ink flex flex-wrap items-center gap-x-4 gap-y-1 bg-gold-bg p-3 text-[13px]" data-testid="watchlist-moves">
          <b>Ultimo ricalcolo:</b>
          {moved.map((i) => (
            <span key={i.politician.id} className="inline-flex items-center gap-1">
              {i.politician.price_change > 0 ? <TrendingUp className="h-3.5 w-3.5 text-emerald" /> : <TrendingDown className="h-3.5 w-3.5 text-coral" />}
              {i.politician.last_name} <span className={`num ${ptsColor(i.politician.price_change)}`}>{fmtPts(i.politician.price_change)}</span>
            </span>
          ))}
        </div>
      )}

      {isLoading ? <p className="text-muted-ink">Caricamento…</p> : items.length === 0 ? (
        <div className="card-ink border-dashed p-6 text-center" data-testid="watchlist-empty">
          <Star className="mx-auto h-8 w-8 text-gold" />
          <p className="mt-2 font-serif text-lg font-bold">Nessun politico osservato</p>
          <p className="mt-1 text-sm text-muted-ink">Tocca la stella nel Rimpasto o «Osserva» nella scheda di un politico.</p>
          <Link to="/app/mercato" className="btn-ink mx-auto mt-4 inline-flex" data-testid="watchlist-market-link">Vai al Rimpasto</Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2" data-testid="watchlist-list">
          {items.map(({ politician: p, since_add, price_at_add, added_at }) => (
            <li key={p.id} className="card-ink card-ink-hover flex items-center gap-3 p-3 animate-rise" data-testid={`watch-row-${p.id}`}>
              <button onClick={() => setSel(p.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" data-testid={`watch-open-${p.id}`}>
                <Avatar p={p} size={42} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-serif text-[16px] font-bold leading-tight">{p.full_name}</span>
                  <span className="block truncate text-[11px] text-muted-ink">{p.gov_title ?? ROLE_LABEL[p.role]} · {p.party_group}</span>
                  <span className="mt-0.5 block text-[11px] font-semibold text-muted-ink">
                    Media {fmtPts(p.avg4, false)} · <span className={ptsColor(p.week_points)}>{fmtPts(p.week_points)} sett.</span>
                  </span>
                </span>
              </button>
              <div className="text-right">
                <p className="num text-xl leading-none" data-testid={`watch-price-${p.id}`}>{p.price}</p>
                <p className={cn("num text-[11px]", ptsColor(p.price_change))}>{p.price_change === 0 ? "stabile" : `${fmtPts(p.price_change)} ultima`}</p>
                <p className={cn("text-[10px] font-semibold", since_add === 0 ? "text-muted-ink" : ptsColor(since_add))} title={`Quotazione ${price_at_add} il ${fmtDay(added_at.slice(0, 10))}`} data-testid={`watch-since-${p.id}`}>
                  {since_add === 0 ? `da ${fmtDay(added_at.slice(0, 10))}` : `${fmtPts(since_add)} da quando lo osservi`}
                </p>
              </div>
              <div className="flex flex-col items-center gap-1">
                <WatchButton id={p.id} compact />
                <Link to={`/app/confronta?a=${p.id}`} aria-label={`Confronta ${p.full_name}`} title="Confronta" className="rounded-full p-1 text-muted-ink transition-colors hover:text-ink" data-testid={`watch-compare-${p.id}`}>
                  <Scale className="h-4 w-4" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      <PoliticianSheet id={sel} onClose={() => setSel(null)} />
    </div>
  );
}
