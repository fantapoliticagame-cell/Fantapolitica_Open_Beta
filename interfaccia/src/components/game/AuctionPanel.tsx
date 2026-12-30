import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Gavel, Search, X, Timer } from "lucide-react";
import { apiDelete, apiGet, apiPost, errorMessage } from "@/lib/api";
import { usePoliticians } from "@/lib/hooks";
import { Avatar } from "./Avatar";
import { AuctionDiary } from "./AuctionDiary";
import { ROLE_LABEL } from "@/lib/format";
import type { AuctionState, Role } from "@/lib/types";
import { cn } from "@/lib/utils";

export function useCountdown(target: string | null): string {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!target) return "—";
  const ms = new Date(target).getTime() - now;
  if (ms <= 0) return "scaduta";
  const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000), s = Math.floor((ms % 60_000) / 1000);
  if (d > 0) return `${d}g ${h}h ${String(m).padStart(2, "0")}m`;
  return `${h > 0 ? `${h}h ` : ""}${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

const LIMITS: Record<Role, number> = { GOVERNMENT: 4, DEPUTY: 7, SENATOR: 4 };

export function AuctionPanel({ leagueId }: { leagueId: string }) {
  const qc = useQueryClient();
  const key = ["auction", leagueId];
  const { data: a } = useQuery({ queryKey: key, queryFn: () => apiGet<AuctionState>(`/leagues/${leagueId}/auction`), refetchInterval: 15000 });
  const [q, setQ] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const { data: list } = usePoliticians({ q, role, sort: "avg_desc", limit: 25 });
  const left = useCountdown(a?.deadline ?? null);
  const onOk = (s: AuctionState) => {
    qc.setQueryData(key, s);
    qc.invalidateQueries({ queryKey: ["league", leagueId] });
  };
  const bid = useMutation({
    mutationFn: (b: { politician_id: string; amount: number }) => apiPost<AuctionState>(`/leagues/${leagueId}/auction/bids`, b),
    onSuccess: (s) => { onOk(s); toast.success("Busta sigillata depositata"); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const withdraw = useMutation({
    mutationFn: (pid: string) => apiDelete<AuctionState>(`/leagues/${leagueId}/auction/bids/${pid}`),
    onSuccess: (s) => { onOk(s); toast.success("Busta ritirata"); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (!a) return <p className="text-muted-ink">Caricamento asta…</p>;
  const taken = new Set(a.taken_ids);
  const myBid = new Map(a.my_bids.map((b) => [b.politician.id, b.amount]));
  const counts = (r: Role) => a.members.filter((m) => m.politician.role === r).length;

  return (
    <div className="space-y-4" data-testid="auction-panel">
      <div className="on-dark card-ink bg-ink p-4 text-paper">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold"><Gavel className="mr-1 inline h-3.5 w-3.5" />Asta a buste chiuse · turno {a.round}</p>
          <span className="pill border-gold bg-gold text-white num" data-testid="auction-countdown"><Timer className="h-3 w-3" /> {left}</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div><p className="text-[10px] uppercase text-paper/60">Crediti</p><p className="num text-xl" data-testid="auction-credits">{a.credits}</p></div>
          <div><p className="text-[10px] uppercase text-paper/60">In buste</p><p className="num text-xl" data-testid="auction-committed">{a.committed}</p></div>
          <div><p className="text-[10px] uppercase text-paper/60">Rosa</p><p className="num text-xl">{a.members.length}/15</p></div>
        </div>
        <p className="mt-2 text-[11px] text-paper/70">Ogni politico è unico nella lega: allo scadere del turno va al miglior offerente (a parità, la busta depositata prima). Turno ogni {a.round_hours}h.</p>
      </div>

      <div className="grid grid-cols-3 gap-1.5" data-testid="auction-slot-counter">
        {(["GOVERNMENT", "DEPUTY", "SENATOR"] as Role[]).map((r) => (
          <div key={r} className={cn("rounded-[10px] border-[1.5px] border-ink px-2 py-1.5 text-center", counts(r) === LIMITS[r] ? "bg-ink text-paper" : "bg-white")}>
            <p className="text-[10px] font-bold uppercase">{ROLE_LABEL[r]}</p>
            <p className="num text-sm">{counts(r)}/{LIMITS[r]}</p>
          </div>
        ))}
      </div>

      {a.my_bids.length > 0 && (
        <div className="card-ink p-3" data-testid="auction-my-bids">
          <p className="kicker mb-2">Le tue buste</p>
          {a.my_bids.map((b) => (
            <div key={b.politician.id} className="flex items-center gap-2 border-b border-rule py-1.5 last:border-0">
              <Avatar p={b.politician} size={28} showStatus={false} />
              <span className="flex-1 truncate font-serif font-bold">{b.politician.full_name}</span>
              <span className="num">{b.amount}</span>
              <button className="text-coral" onClick={() => withdraw.mutate(b.politician.id)} aria-label="Ritira busta" data-testid={`auction-withdraw-${b.politician.id}`}><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}

      {!a.complete && (
        <div className="space-y-2">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca un politico da mettere all'asta" data-testid="auction-search-input"
              className="w-full rounded-[12px] border-[1.5px] border-ink bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-gold" />
          </label>
          <div className="flex gap-1.5">
            {(["", "GOVERNMENT", "DEPUTY", "SENATOR"] as (Role | "")[]).map((r) => (
              <button key={r || "all"} onClick={() => setRole(r)} className={cn("pill px-3 py-1", role === r ? "bg-ink text-paper" : "bg-white")} data-testid={`auction-role-${r || "all"}`}>{r ? ROLE_LABEL[r] : "Tutti"}</button>
            ))}
          </div>
          <ul className="space-y-1.5" data-testid="auction-list">
            {list?.items.filter((p) => !taken.has(p.id)).map((p) => (
              <li key={p.id} className="card-ink flex items-center gap-2 p-2.5">
                <Avatar p={p} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-serif text-[15px] font-bold">{p.full_name}</p>
                  <p className="text-[11px] text-muted-ink">{ROLE_LABEL[p.role]} · quot. {p.price}{myBid.has(p.id) ? ` · tua busta ${myBid.get(p.id)}` : ""}</p>
                </div>
                <input type="number" min={1} max={500} value={amounts[p.id] ?? String(myBid.get(p.id) ?? p.price)} onChange={(e) => setAmounts({ ...amounts, [p.id]: e.target.value })}
                  className="w-16 rounded-[8px] border-[1.5px] border-ink bg-white px-1.5 py-1 text-right text-sm num" data-testid={`auction-amount-${p.id}`} />
                <button className="pill bg-gold px-3 py-1 text-white border-ink" disabled={bid.isPending}
                  onClick={() => bid.mutate({ politician_id: p.id, amount: Number(amounts[p.id] ?? myBid.get(p.id) ?? p.price) })} data-testid={`auction-bid-${p.id}`}>Busta</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card-ink p-3" data-testid="auction-roster">
        <p className="kicker mb-2">La tua rosa d'asta</p>
        {a.members.length === 0 ? <p className="text-sm text-muted-ink">Ancora nessun politico aggiudicato.</p> : a.members.map((m) => (
          <div key={m.politician.id} className="flex items-center gap-2 border-b border-rule py-1.5 last:border-0">
            <Avatar p={m.politician} size={28} captain={m.is_captain} />
            <span className="flex-1 truncate font-serif font-bold">{m.politician.full_name}</span>
            <span className="text-[10px] uppercase text-muted-ink">{m.slot_type === "STARTER" ? "Titolare" : "Riserva"}</span>
            <span className="num">{m.purchase_price}</span>
          </div>
        ))}
      </div>

      <AuctionDiary leagueId={leagueId} round={a.round} />
    </div>
  );
}
