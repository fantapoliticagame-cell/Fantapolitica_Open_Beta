import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Ban, PencilLine, PlusCircle, RotateCcw, Scale } from "lucide-react";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { fmtDay } from "@/lib/format";
import type { AdminActionRow, Correction, RuleOption } from "@/lib/types";
import { cn } from "@/lib/utils";

type Kind = "exclude" | "adjust" | "add";
const inp = "w-full rounded-[10px] border-[1.5px] border-paper/60 bg-transparent px-3 py-1.5 text-[13px] text-paper outline-none placeholder:text-paper/40 focus:ring-2 focus:ring-gold";

/** Regia: exclude / adjust / add an act for one politician; the affected week is recalculated on save. */
export function CorrectionPanel({ politicianId, reportId, hint, onDone }: { politicianId: string; reportId?: string; hint?: { date: string; url: string | null } | null; onDone?: () => void }) {
  const qc = useQueryClient();
  const { data: acts = [] } = useQuery({ queryKey: ["admin-acts", politicianId], queryFn: () => apiGet<AdminActionRow[]>(`/admin/politicians/${politicianId}/actions`) });
  const { data: rules = [] } = useQuery({ queryKey: ["admin-rules", politicianId], queryFn: () => apiGet<RuleOption[]>(`/admin/politicians/${politicianId}/rules`) });
  const [kind, setKind] = useState<Kind>("exclude");
  const pre = hint ? acts.find((a) => a.date === hint.date && a.url === hint.url && !a.manual) : undefined;
  const [actionId, setActionId] = useState<string>("");
  const selected = actionId || pre?.id || "";
  const [points, setPoints] = useState("");
  const [rule, setRule] = useState("");
  const [day, setDay] = useState("");
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [reason, setReason] = useState("");

  const save = useMutation({
    mutationFn: () => apiPost<Correction>("/admin/corrections", {
      kind, politician_id: politicianId, reason, report_id: reportId ?? null,
      action_id: kind === "add" ? null : selected, points: kind === "exclude" ? null : Number(points),
      rule: kind === "add" ? rule : null, date: kind === "add" ? day : null, label: kind === "add" ? label : null, url: kind === "add" ? url || null : null,
    }),
    onSuccess: (c) => {
      toast.success(`Rettifica salvata: ${c.gw_label} ricalcolata`);
      ["admin-acts", "admin-corrections", "admin-reports", "politician", "squad", "state"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      onDone?.();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const ok = reason.trim().length >= 5 && (kind === "add" ? !!rule && !!day && label.trim().length > 2 && points !== "" : !!selected && (kind === "exclude" || points !== ""));

  return (
    <div className="mt-2 space-y-2 rounded-[12px] border-[1.5px] border-gold/70 p-3" data-testid="correction-panel">
      <div className="flex flex-wrap gap-1.5">
        {([["exclude", Ban, "Escludi l'atto"], ["adjust", PencilLine, "Correggi i punti"], ["add", PlusCircle, "Aggiungi atto mancante"]] as const).map(([k, Icon, l]) => (
          <button key={k} onClick={() => setKind(k)} data-testid={`correction-kind-${k}`}
            className={cn("inline-flex items-center gap-1 rounded-full border-[1.5px] border-paper px-3 py-1 text-[12px] font-semibold transition-colors duration-150", kind === k ? "bg-gold text-ink" : "hover:bg-paper/10")}>
            <Icon className="h-3.5 w-3.5" /> {l}
          </button>
        ))}
      </div>
      {kind !== "add" ? (
        <select value={selected} onChange={(e) => setActionId(e.target.value)} className={cn(inp, "bg-ink")} data-testid="correction-action-select">
          <option value="">Scegli l'atto…</option>
          {acts.filter((a) => !a.manual).map((a) => (
            <option key={a.id} value={a.id}>{fmtDay(a.date)} · {a.points > 0 ? "+" : ""}{a.points} · {a.label.slice(0, 60)}</option>
          ))}
        </select>
      ) : (
        <>
          <select value={rule} onChange={(e) => { setRule(e.target.value); const r = rules.find((x) => x.rule === e.target.value); if (r) setPoints(String(r.points)); }} className={cn(inp, "bg-ink")} data-testid="correction-rule-select">
            <option value="">Regola del regolamento…</option>
            {rules.map((r) => <option key={r.rule} value={r.rule}>{r.label} ({r.points > 0 ? "+" : ""}{r.points})</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={inp} data-testid="correction-date-input" />
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link atto ufficiale" className={inp} data-testid="correction-url-input" />
          </div>
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={200} placeholder="Descrizione (es. Fiducia DL 145/2026)" className={inp} data-testid="correction-label-input" />
        </>
      )}
      {kind !== "exclude" && (
        <input type="number" step="0.5" value={points} onChange={(e) => setPoints(e.target.value)} placeholder="Punti" className={inp} data-testid="correction-points-input" />
      )}
      <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="Motivo verificato sulla fonte (sarà pubblico)" className={inp} data-testid="correction-reason-input" />
      <button disabled={!ok || save.isPending} onClick={() => save.mutate()} className="inline-flex w-full items-center justify-center gap-1 rounded-[10px] bg-gold px-3 py-2 text-[13px] font-bold text-ink transition-opacity duration-150 disabled:opacity-40" data-testid="correction-save-button">
        <Scale className="h-4 w-4" /> {save.isPending ? "Ricalcolo…" : "Salva e ricalcola la settimana"}
      </button>
      <p className="text-[11px] text-paper/60">Il ricalcolo aggiorna punti del politico, Coalizioni e classifiche di quella settimana. Le quotazioni già pubblicate non cambiano. La rettifica resta valida anche dopo i prossimi import.</p>
    </div>
  );
}

/** Registro delle rettifiche, revocabili (revoca = ripristino dell'atto originale + ricalcolo). */
export function CorrectionsLog() {
  const qc = useQueryClient();
  const { data: rows = [] } = useQuery({ queryKey: ["admin-corrections"], queryFn: () => apiGet<Correction[]>("/admin/corrections") });
  const revoke = useMutation({
    mutationFn: (id: string) => apiPost<Correction>(`/admin/corrections/${id}/revoke`),
    onSuccess: (c) => { toast.success(`Rettifica revocata: ${c.gw_label} ricalcolata`); ["admin-corrections", "admin-acts", "politician", "squad"].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const KIND: Record<string, string> = { exclude: "Escluso", adjust: "Punti corretti", add: "Aggiunto" };
  return (
    <section className="mt-6" data-testid="corrections-log">
      <h3 className="font-serif text-lg font-black">Registro rettifiche</h3>
      {rows.length === 0 ? <p className="mt-2 text-sm text-paper/60" data-testid="corrections-log-empty">Nessuna rettifica.</p> : (
        <ul className="mt-2 space-y-1.5 text-[12px]">
          {rows.map((c) => (
            <li key={c.id} className={cn("flex items-start gap-2 rounded-[10px] border border-paper/30 p-2", !c.active && "opacity-50")} data-testid={`correction-${c.id}`}>
              <div className="min-w-0 flex-1">
                <p><b>{KIND[c.kind]}</b> · {c.politician_name} · {fmtDay(c.date)} · {c.old_points != null ? `${c.old_points} → ` : ""}{c.points} pt</p>
                <p className="truncate text-paper/70">{c.label} — {c.reason}</p>
              </div>
              {c.active ? (
                <button onClick={() => revoke.mutate(c.id)} disabled={revoke.isPending} className="inline-flex shrink-0 items-center gap-1 underline" data-testid={`correction-revoke-${c.id}`}><RotateCcw className="h-3 w-3" /> Revoca</button>
              ) : <span className="shrink-0">revocata</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
