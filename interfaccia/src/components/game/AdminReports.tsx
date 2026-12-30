import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ExternalLink, Flag, RotateCcw, Scale, X } from "lucide-react";
import { apiGet, apiPatch, errorMessage } from "@/lib/api";
import { CATEGORIES } from "@/components/game/ReportForm";
import { CorrectionPanel, CorrectionsLog } from "@/components/game/CorrectionPanel";
import { fmtDay } from "@/lib/format";
import type { AdminReport, ReportAck, ReportStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const TABS: { key: ReportStatus; label: string }[] = [
  { key: "open", label: "Da verificare" },
  { key: "confirmed", label: "Corrette" },
  { key: "rejected", label: "Conformi alla fonte" },
];
const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));

/** Regia → coda segnalazioni: verify on the official source, then mark corrected or conforming. */
export function AdminReports() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<ReportStatus>("open");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [fixing, setFixing] = useState<string | null>(null);
  const { data: rows = [] } = useQuery({ queryKey: ["admin-reports", tab], queryFn: () => apiGet<AdminReport[]>(`/admin/reports?status=${tab}`) });
  const upd = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReportStatus }) => apiPatch<ReportAck>(`/admin/reports/${id}`, { status, resolution_note: notes[id] || null }),
    onSuccess: (r) => { toast.success(r.message); qc.invalidateQueries({ queryKey: ["admin-reports"] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <section className="mt-8" data-testid="admin-reports">
      <h2 className="flex items-center gap-2 font-serif text-xl font-black"><Flag className="h-5 w-5 text-gold" /> Segnalazioni sui dati</h2>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} data-testid={`admin-reports-tab-${t.key}`}
            className={cn("rounded-full border-[1.5px] border-paper px-3 py-1 text-[12px] font-semibold transition-colors duration-150", tab === t.key ? "bg-paper text-ink" : "text-paper/80 hover:bg-paper/10")}>{t.label}</button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-paper/60" data-testid="admin-reports-empty">Nessuna segnalazione in questa coda.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((r) => (
            <li key={r.id} className="rounded-[14px] border-[1.5px] border-paper/60 bg-paper/5 p-3 text-[13px]" data-testid={`admin-report-${r.id}`}>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <b className="font-serif text-[15px]">{r.politician_name}</b>
                <span className="text-paper/60">{CAT[r.category]} · {fmtDay(r.created_at.slice(0, 10))} · {r.reporter_type === "public" ? `modulo pubblico (${r.contact_role === "politician" ? "interessato" : r.contact_role === "staff" ? "staff" : "altro"})` : "giocatore"}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap">{r.message}</p>
              {r.action && (
                <p className="mt-1 text-paper/80">Atto: {fmtDay(r.action.date)} · {r.action.label} ({r.action.points > 0 ? "+" : ""}{r.action.points})</p>
              )}
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
                {r.action?.url && <a href={r.action.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-gold underline" data-testid={`admin-report-action-link-${r.id}`}>Atto ufficiale <ExternalLink className="h-3 w-3" /></a>}
                {r.official_url && <a href={r.official_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-gold underline" data-testid={`admin-report-official-link-${r.id}`}>Scheda ufficiale <ExternalLink className="h-3 w-3" /></a>}
                {r.source_url && <a href={r.source_url} target="_blank" rel="noreferrer nofollow" className="inline-flex items-center gap-1 underline" data-testid={`admin-report-source-link-${r.id}`}>Fonte indicata <ExternalLink className="h-3 w-3" /></a>}
                {r.contact_email && <a href={`mailto:${r.contact_email}`} className="underline" data-testid={`admin-report-contact-${r.id}`}>{r.contact_name} · {r.contact_email}</a>}
              </div>
              {r.status === "open" ? (
                <div className="mt-2 space-y-2">
                  <input value={notes[r.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} placeholder="Esito della verifica (es. corretto, conforme al resoconto del 18/11)"
                    className="w-full rounded-[10px] border-[1.5px] border-paper/60 bg-transparent px-3 py-1.5 text-[13px] text-paper outline-none placeholder:text-paper/40 focus:ring-2 focus:ring-gold" data-testid={`admin-report-note-${r.id}`} />
                  <button onClick={() => setFixing(fixing === r.id ? null : r.id)} className="inline-flex w-full items-center justify-center gap-1 rounded-[10px] border-[1.5px] border-gold px-3 py-1.5 font-semibold text-gold transition-colors duration-150 hover:bg-gold/10" data-testid={`admin-report-fix-${r.id}`}>
                    <Scale className="h-4 w-4" /> {fixing === r.id ? "Chiudi correzione" : "Correggi l'atto e ricalcola"}
                  </button>
                  {fixing === r.id && <CorrectionPanel politicianId={r.politician_id} reportId={r.id} hint={r.action ? { date: r.action.date, url: r.action.url } : null} onDone={() => setFixing(null)} />}
                  <div className="flex gap-2">
                    <button disabled={upd.isPending} onClick={() => upd.mutate({ id: r.id, status: "confirmed" })} className="inline-flex flex-1 items-center justify-center gap-1 rounded-[10px] bg-emerald px-3 py-1.5 font-semibold text-white transition-opacity duration-150 disabled:opacity-40" data-testid={`admin-report-confirm-${r.id}`}><Check className="h-4 w-4" /> Errore corretto</button>
                    <button disabled={upd.isPending} onClick={() => upd.mutate({ id: r.id, status: "rejected" })} className="inline-flex flex-1 items-center justify-center gap-1 rounded-[10px] border-[1.5px] border-paper px-3 py-1.5 font-semibold transition-opacity duration-150 disabled:opacity-40" data-testid={`admin-report-reject-${r.id}`}><X className="h-4 w-4" /> Conforme alla fonte</button>
                  </div>
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-2 text-[12px] text-paper/70">
                  <span className="flex-1">{r.resolution_note || "Nessuna nota"}{r.resolved_at && ` · ${fmtDay(r.resolved_at.slice(0, 10))}`}</span>
                  <button onClick={() => upd.mutate({ id: r.id, status: "open" })} className="inline-flex items-center gap-1 underline" data-testid={`admin-report-reopen-${r.id}`}><RotateCcw className="h-3 w-3" /> Riapri</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <CorrectionsLog />
    </section>
  );
}
