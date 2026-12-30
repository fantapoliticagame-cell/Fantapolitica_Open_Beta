import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText, Loader2, Search } from "lucide-react";
import { apiBlob, apiGet, errorMessage } from "@/lib/api";
import type { PlayerHit } from "@/lib/types";

/** Regia: search any player (Coalizione, name or email) and download the chronological PDF of everything they did. */
export function AdminPlayerReport() {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const { data, isFetching } = useQuery({ queryKey: ["admin-players", term], queryFn: () => apiGet<PlayerHit[]>(`/admin/players?q=${encodeURIComponent(term)}`) });
  const dl = useMutation({
    mutationFn: async (h: PlayerHit) => ({ h, blob: await apiBlob(`/admin/players/${encodeURIComponent(h.user_id)}/report.pdf`) }),
    onSuccess: ({ h, blob }) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `RENDICONTO_${(h.squad_name ?? "giocatore").replace(/[^A-Za-z0-9]+/g, "_").toUpperCase()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    },
    onError: (e) => toast.error(errorMessage(e, "Rendiconto non disponibile")),
  });
  return (
    <section className="mt-4 rounded-[14px] border-[1.5px] border-gold/60 bg-gold/5 p-4" data-testid="admin-player-report">
      <div className="flex items-start gap-3">
        <FileText className="h-6 w-6 shrink-0 text-gold" />
        <div className="min-w-0 flex-1">
          <p className="font-bold">Rendiconto attività giocatore</p>
          <p className="text-[12px] text-paper/70">Cerca per Coalizione, nome o email e scarica il PDF con ogni azione, data e ora, dalla registrazione a oggi.</p>
        </div>
      </div>
      <label className="mt-3 flex items-center gap-2 rounded-[10px] border border-paper/25 bg-paper/5 px-3 py-2 focus-within:border-gold">
        <Search className="h-4 w-4 text-paper/60" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="es. Realupi o Civera" className="min-w-0 flex-1 bg-transparent text-sm text-paper outline-none placeholder:text-paper/40" data-testid="admin-player-search-input" />
        {isFetching && <Loader2 className="h-4 w-4 animate-spin text-paper/60" />}
      </label>
      <ul className="mt-2 max-h-72 space-y-1.5 overflow-y-auto" data-testid="admin-player-results">
        {(data ?? []).length === 0 && !isFetching && <li className="px-1 py-2 text-[12px] text-paper/60" data-testid="admin-player-empty">Nessun giocatore trovato.</li>}
        {(data ?? []).map((h) => (
          <li key={h.user_id} className="flex items-center gap-3 rounded-[10px] border border-paper/15 px-3 py-2" data-testid={`admin-player-row-${h.user_id}`}>
            <div className="min-w-0 flex-1">
              <p className="truncate font-serif font-bold">{h.squad_name ?? "Senza Coalizione"}</p>
              <p className="truncate text-[11px] text-paper/65">{[h.name, h.email].filter(Boolean).join(" · ") || h.user_id}{h.created_at ? ` · dal ${new Date(h.created_at).toLocaleDateString("it-IT")}` : ""}</p>
            </div>
            <button onClick={() => dl.mutate(h)} disabled={dl.isPending} className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] bg-gold px-3 py-2 text-[13px] font-bold text-ink transition-transform duration-150 hover:-translate-y-px disabled:opacity-50" data-testid={`admin-player-pdf-${h.user_id}`}>
              {dl.isPending && dl.variables?.user_id === h.user_id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} PDF
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
