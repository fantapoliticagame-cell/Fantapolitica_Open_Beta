import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPut, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { WatchlistOut } from "@/lib/types";

export function useWatchlist() {
  return useQuery({ queryKey: ["watchlist"], queryFn: () => apiGet<WatchlistOut>("/watchlist") });
}

export function useWatchToggle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => (on ? apiPut<WatchlistOut>(`/watchlist/${id}`) : apiDelete<WatchlistOut>(`/watchlist/${id}`)),
    onSuccess: (data, { on }) => {
      qc.setQueryData(["watchlist"], data);
      toast.success(on ? "Aggiunto agli osservati: ti avvisiamo se cambia la quotazione" : "Rimosso dagli osservati");
    },
    onError: (e) => toast.error(errorMessage(e, "Operazione non riuscita")),
  });
}

/** Star toggle. `compact` = icon only (market cards), otherwise a labelled button (politician sheet). */
export function WatchButton({ id, compact, className }: { id: string; compact?: boolean; className?: string }) {
  const { data } = useWatchlist();
  const toggle = useWatchToggle();
  const on = !!data?.ids.includes(id);
  const label = on ? "Togli dagli osservati" : "Osserva";
  const click = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggle.mutate({ id, on: !on });
  };
  if (compact) {
    return (
      <button onClick={click} disabled={toggle.isPending || !data} aria-label={label} aria-pressed={on} title={label}
        className={cn("rounded-full p-1 transition-[transform,color] duration-150 hover:scale-110 active:scale-90", on ? "text-gold" : "text-muted-ink/60 hover:text-gold", className)}
        data-testid={`watch-toggle-${id}`}>
        <Star className={cn("h-4 w-4", on && "fill-current animate-snap")} />
      </button>
    );
  }
  return (
    <button onClick={click} disabled={toggle.isPending || !data} aria-pressed={on}
      className={cn("btn-paper w-full", on && "!bg-gold-bg", className)} data-testid="sheet-watch-button">
      <Star className={cn("h-4 w-4 text-gold", on && "fill-current")} /> {on ? "Osservato" : "Osserva"}
    </button>
  );
}
