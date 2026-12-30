import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Archive, Download, Plus, Loader2, FileLock2 } from "lucide-react";
import { apiBlob, apiGet, apiPost, errorMessage } from "@/lib/api";
import type { BackupRow } from "@/lib/types";

const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Regia: weekly game backups (auto after each Sunday consolidation) + on-demand copy + download. */
export function AdminBackups() {
  const qc = useQueryClient();
  const { data: rows = [], isLoading } = useQuery({ queryKey: ["admin-backups"], queryFn: () => apiGet<BackupRow[]>("/admin/backups") });
  const create = useMutation({
    mutationFn: () => apiPost<BackupRow>("/admin/backups"),
    onSuccess: (b) => {
      toast.success(`Backup creato (${kb(b.size)})`);
      qc.invalidateQueries({ queryKey: ["admin-backups"] });
      qc.invalidateQueries({ queryKey: ["admin-log"] });
    },
    onError: (e) => toast.error(errorMessage(e, "Backup non riuscito")),
  });
  const dl = useMutation({
    mutationFn: async (b: BackupRow) => ({ b, blob: await apiBlob(`/admin/backups/${b.id}/download`) }),
    onSuccess: ({ b, blob }) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = b.filename;
      a.click();
      URL.revokeObjectURL(url);
    },
    onError: (e) => toast.error(errorMessage(e, "Download non riuscito")),
  });

  return (
    <section className="mt-8" data-testid="admin-backups">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-xl font-black"><Archive className="h-5 w-5 text-gold" /> Backup settimanali</h2>
          <p className="text-[12px] text-paper/70">Squadre, leghe, formazioni, aste, rettifiche e punteggi. Si crea da solo ogni domenica dopo il consolidamento; ogni copia resta 90 giorni.</p>
        </div>
        <button onClick={() => create.mutate()} disabled={create.isPending} className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] border-[1.5px] border-gold px-3 py-2 text-[13px] font-bold text-gold transition-[background-color,transform] duration-150 hover:bg-gold/10 active:translate-y-px disabled:opacity-40" data-testid="admin-backup-create-button">
          {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Crea ora
        </button>
      </div>
      {isLoading ? <p className="mt-3 text-sm text-paper/60">Caricamento…</p> : rows.length === 0 ? (
        <p className="mt-3 rounded-[10px] border border-dashed border-paper/30 p-3 text-sm text-paper/60" data-testid="admin-backups-empty">Ancora nessun backup: il primo arriva domenica alle 20:00, oppure crealo ora.</p>
      ) : (
        <ul className="mt-3 space-y-1.5" data-testid="admin-backups-list">
          {rows.map((b) => (
            <li key={b.id} className={`flex items-center gap-3 rounded-[10px] border border-paper/25 px-3 py-2.5 ${b.expired ? "opacity-50" : ""}`} data-testid={`admin-backup-${b.id}`}>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold">
                  <span className={`mr-2 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${b.kind === "weekly" ? "bg-gold/20 text-gold" : "bg-paper/15 text-paper"}`}>{b.kind === "weekly" ? "Domenica" : "Manuale"}</span>
                  {b.gw_label ?? "—"}
                </p>
                <p className="font-mono text-[11px] text-paper/60">
                  {new Date(b.created_at).toLocaleString("it-IT", { dateStyle: "medium", timeStyle: "short" })} · {kb(b.size)} · {b.counts.squads ?? 0} squadre · {b.counts.leagues ?? 0} leghe
                </p>
              </div>
              {b.expired ? <span className="font-mono text-[11px]">scaduto</span> : (
                <button onClick={() => dl.mutate(b)} disabled={dl.isPending} className="inline-flex items-center gap-1 text-[13px] font-semibold text-paper underline-offset-2 hover:underline" data-testid={`admin-backup-download-${b.id}`}>
                  <Download className="h-4 w-4" /> Scarica
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Regia: confidential handover runbook (PDF), served only to admins and only where the file exists. */
export function AdminHandover() {
  const dl = useMutation({
    mutationFn: () => apiBlob("/admin/docs/handover"),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "HANDOVER_FANTAPOLITICA.pdf";
      a.click();
      URL.revokeObjectURL(url);
    },
    onError: (e) => toast.error(errorMessage(e, "Documento non disponibile")),
  });
  return (
    <section className="mt-8 flex items-center gap-3 rounded-[14px] border-[1.5px] border-gold/60 bg-gold/5 p-4" data-testid="admin-handover">
      <FileLock2 className="h-6 w-6 shrink-0 text-gold" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">Documento di passaggio di consegne</p>
        <p className="text-[12px] text-paper/70">Runbook riservato (PDF): architettura, account, cron, regole blindate, deploy. Solo per la Regia.</p>
      </div>
      <button onClick={() => dl.mutate()} disabled={dl.isPending} className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] bg-gold px-3 py-2 text-[13px] font-bold text-ink transition-transform duration-150 hover:-translate-y-px disabled:opacity-50" data-testid="admin-handover-download-button">
        {dl.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Scarica PDF
      </button>
    </section>
  );
}

/** Regia: price logic + full buyable list, generated from the live prices (PDF or Excel). */
export function AdminListino() {
  const dl = useMutation({
    mutationFn: async (kind: "pdf" | "xlsx") => ({ kind, blob: await apiBlob(`/admin/docs/listino.${kind}`) }),
    onSuccess: ({ kind, blob }) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `LISTINO_FANTAPOLITICA.${kind}`;
      a.click();
      URL.revokeObjectURL(url);
    },
    onError: (e) => toast.error(errorMessage(e, "Listino non disponibile")),
  });
  return (
    <section className="mt-4 flex flex-wrap items-center gap-3 rounded-[14px] border-[1.5px] border-gold/60 bg-gold/5 p-4" data-testid="admin-listino">
      <Download className="h-6 w-6 shrink-0 text-gold" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">Listino e logiche dei prezzi</p>
        <p className="text-[12px] text-paper/70">Fasce, regole delle quotazioni e lista completa dei politici acquistabili con i prezzi di oggi.</p>
      </div>
      {(["pdf", "xlsx"] as const).map((k) => (
        <button key={k} onClick={() => dl.mutate(k)} disabled={dl.isPending} className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] bg-gold px-3 py-2 text-[13px] font-bold text-ink transition-transform duration-150 hover:-translate-y-px disabled:opacity-50" data-testid={`admin-listino-${k}-button`}>
          {dl.isPending && dl.variables === k ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} {k === "pdf" ? "PDF" : "Excel"}
        </button>
      ))}
    </section>
  );
}
