import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, EyeOff, ImageIcon, Loader2, Search, Wand2 } from "lucide-react";
import { apiGet, apiPost, apiPut, errorMessage } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PortraitRow, PortraitsOut, RunOut } from "@/lib/types";

/** Regia: stylised portraits gallery — coverage, source licence, one-tap hide (falls back to initials). */
export function AdminPortraits() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [onlyHidden, setOnlyHidden] = useState(false);
  const [limit, setLimit] = useState(48);
  const { data } = useQuery({ queryKey: ["admin-portraits"], queryFn: () => apiGet<PortraitsOut>("/admin/portraits") });
  const toggle = useMutation({
    mutationFn: (r: PortraitRow) => apiPut<PortraitRow>(`/admin/portraits/${r.politician_id}`, { hidden: !r.hidden }),
    onSuccess: (r) => {
      toast.success(r.hidden ? `Ritratto di ${r.full_name} nascosto: ora mostra le iniziali` : `Ritratto di ${r.full_name} di nuovo visibile`);
      qc.invalidateQueries({ queryKey: ["admin-portraits"] });
      qc.invalidateQueries({ queryKey: ["politicians"] });
      qc.invalidateQueries({ queryKey: ["politician"] });
      qc.invalidateQueries({ queryKey: ["admin-log"] });
    },
    onError: (e) => toast.error(errorMessage(e, "Operazione non riuscita")),
  });
  const run = useMutation({
    mutationFn: () => apiPost<RunOut>("/admin/portraits/run"),
    onSuccess: (r) => {
      toast.success(r.message);
      qc.invalidateQueries({ queryKey: ["admin-portraits"] });
      qc.invalidateQueries({ queryKey: ["politicians"] });
      qc.invalidateQueries({ queryKey: ["admin-log"] });
    },
    onError: (e) => toast.error(errorMessage(e, "Creazione non riuscita")),
  });
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data?.items ?? []).filter((r) => (!onlyHidden || r.hidden) && (!t || r.full_name.toLowerCase().includes(t)));
  }, [data, q, onlyHidden]);

  return (
    <section className="mt-8" data-testid="admin-portraits">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-xl font-black"><ImageIcon className="h-5 w-5 text-gold" /> Ritratti stilizzati</h2>
          <p className="text-[12px] text-paper/70">
            {data ? <><b className="text-paper" data-testid="admin-portraits-coverage">{data.with_portrait}</b> su {data.politicians} politici · {data.hidden} nascosti · gli altri mostrano le iniziali (nessuna foto con licenza libera).</> : "Caricamento…"}
          </p>
          {data && (
            <p className="text-[11px] text-paper/50" data-testid="admin-portraits-auto">
              Automatico: ogni notte, dopo l'aggiornamento delle anagrafiche, si creano i ritratti dei nuovi eletti e ministri ({data.auto_generated} finora
              {data.last_auto_run ? `, ultimo controllo ${new Date(data.last_auto_run).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}` : ""}).
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => run.mutate()} disabled={run.isPending} className="inline-flex items-center gap-1.5 rounded-[10px] border-[1.5px] border-gold px-3 py-1.5 text-[12px] font-bold text-gold transition-[background-color,transform] duration-150 hover:bg-gold/10 active:translate-y-px disabled:opacity-50" data-testid="admin-portraits-run-button">
            {run.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />} Crea mancanti ora
          </button>
          <label className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-paper/50" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca" className="w-40 rounded-[10px] border border-paper/30 bg-transparent py-1.5 pl-8 pr-2 text-[13px] outline-none focus:border-gold" data-testid="admin-portraits-search" />
          </label>
          <button onClick={() => setOnlyHidden((v) => !v)} className={cn("rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors", onlyHidden ? "border-paper bg-paper text-ink" : "border-paper/30 text-paper")} data-testid="admin-portraits-hidden-filter">
            Solo nascosti
          </button>
        </div>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-8" data-testid="admin-portraits-grid">
        {rows.slice(0, limit).map((r) => (
          <li key={r.politician_id} className="group relative" data-testid={`admin-portrait-${r.politician_id}`}>
            <img src={r.url} alt={r.full_name} loading="lazy" className={cn("aspect-square w-full rounded-[10px] border border-paper/20 object-cover transition-[filter,opacity] duration-200", r.hidden && "opacity-40 grayscale")} />
            <p className="mt-1 truncate text-[11px] font-semibold" title={`${r.full_name} · ${ROLE_LABEL[r.role]} · ${r.license} · ${r.author}`}>{r.full_name}</p>
            <p className="truncate text-[10px] text-paper/50">{r.license}</p>
            <button onClick={() => toggle.mutate(r)} disabled={toggle.isPending} aria-label={r.hidden ? "Mostra ritratto" : "Nascondi ritratto"}
              className="absolute right-1 top-1 rounded-full bg-ink/85 p-1.5 text-paper opacity-100 transition-opacity duration-150 hover:bg-ink lg:opacity-0 lg:group-hover:opacity-100"
              data-testid={`admin-portrait-toggle-${r.politician_id}`}>
              {r.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
          </li>
        ))}
      </ul>
      {rows.length > limit && (
        <button onClick={() => setLimit((l) => l + 96)} className="mt-3 w-full rounded-[10px] border border-paper/30 py-2 text-[13px] font-semibold transition-colors hover:bg-paper/10" data-testid="admin-portraits-more">
          Mostra altri ({rows.length - limit})
        </button>
      )}
    </section>
  );
}
