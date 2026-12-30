import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Flag } from "lucide-react";
import { apiPost, errorMessage } from "@/lib/api";
import { fmtDay } from "@/lib/format";
import type { ActionOut, ReportAck, ReportCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

export const CATEGORIES: { key: ReportCategory; label: string }[] = [
  { key: "attendance", label: "Presenze" },
  { key: "vote", label: "Un voto" },
  { key: "cdm", label: "Atto del CdM" },
  { key: "role_party", label: "Ruolo o gruppo" },
  { key: "identity", label: "Nome o dati anagrafici" },
  { key: "other", label: "Altro" },
];

const field = "w-full rounded-[10px] border-[1.5px] border-ink bg-white px-3 py-2 text-[14px] outline-none transition-shadow duration-150 focus:ring-2 focus:ring-gold";

interface Props {
  politicianId: string;
  actions: ActionOut[];
  mode: "player" | "public";
  onDone?: () => void;
}

/** Error report for a politician's data. Player = authenticated, public = politicians/staff with a reply contact. */
export function ReportForm({ politicianId, actions, mode, onDone }: Props) {
  const qc = useQueryClient();
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [message, setMessage] = useState("");
  const [actionIdx, setActionIdx] = useState("");
  const [source, setSource] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"politician" | "staff" | "other">("staff");
  const [ack, setAck] = useState(false);
  const [website, setWebsite] = useState("");

  const send = useMutation({
    mutationFn: () => {
      const a = actionIdx === "" ? null : actions[Number(actionIdx)];
      const base = { category, message, source_url: source.trim() || null, action_url: a?.url ?? null, action_date: a?.date ?? null };
      return mode === "player"
        ? apiPost<ReportAck>(`/politicians/${politicianId}/reports`, base)
        : apiPost<ReportAck>("/reports/public", { ...base, politician_id: politicianId, contact_name: name, contact_email: email, contact_role: role, privacy_ack: ack, website });
    },
    onSuccess: (r) => {
      toast.success(r.message);
      qc.invalidateQueries({ queryKey: ["admin-reports"] });
      onDone?.();
    },
    onError: (e) => toast.error(errorMessage(e, "Segnalazione non inviata")),
  });

  const valid = !!category && message.trim().length >= 10 && (mode === "player" || (name.trim().length >= 2 && email.includes("@") && ack));

  if (send.isSuccess) {
    return (
      <div className="card-ink flex items-start gap-3 p-4 animate-rise" data-testid="report-success">
        <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald" />
        <p className="text-[13px] leading-snug">{send.data.message}</p>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (valid) send.mutate(); }} className="space-y-3" data-testid="report-form">
      <div>
        <p className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-muted-ink">Cosa non torna?</p>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button type="button" key={c.key} onClick={() => setCategory(c.key)} data-testid={`report-category-${c.key}`}
              className={cn("rounded-full border-[1.5px] border-ink px-3 py-1 text-[12px] font-semibold transition-colors duration-150", category === c.key ? "bg-ink text-paper" : "bg-white hover:bg-paper")}>
              {c.label}
            </button>
          ))}
        </div>
      </div>
      {actions.length > 0 && (
        <label className="block">
          <span className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-muted-ink">Atto contestato (facoltativo)</span>
          <select value={actionIdx} onChange={(e) => setActionIdx(e.target.value)} className={field} data-testid="report-action-select">
            <option value="">Nessun atto specifico</option>
            {actions.map((a, i) => <option key={i} value={i}>{fmtDay(a.date)} · {a.label.slice(0, 70)}</option>)}
          </select>
        </label>
      )}
      <label className="block">
        <span className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-muted-ink">Descrivi l'errore</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={3} className={field}
          placeholder="Es. il 18/11 risulta assente, ma era in missione istituzionale" data-testid="report-message-input" />
      </label>
      <label className="block">
        <span className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-muted-ink">Link alla fonte ufficiale (facoltativo)</span>
        <input value={source} onChange={(e) => setSource(e.target.value)} maxLength={500} inputMode="url" className={field} placeholder="https://www.camera.it/…" data-testid="report-source-input" />
      </label>
      {mode === "public" && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-muted-ink">Nome e cognome</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className={field} autoComplete="name" data-testid="report-contact-name-input" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[12px] font-bold uppercase tracking-wide text-muted-ink">Email per la risposta</span>
              <input value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} type="email" className={field} autoComplete="email" data-testid="report-contact-email-input" />
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Chi sei">
            {([["politician", "Sono il/la parlamentare o ministro"], ["staff", "Staff / ufficio stampa"], ["other", "Altro"]] as const).map(([k, l]) => (
              <button type="button" key={k} role="radio" aria-checked={role === k} onClick={() => setRole(k)} data-testid={`report-role-${k}`}
                className={cn("rounded-full border-[1.5px] border-ink px-3 py-1 text-[12px] font-semibold transition-colors duration-150", role === k ? "bg-ink text-paper" : "bg-white hover:bg-paper")}>{l}</button>
            ))}
          </div>
          {/* honeypot: hidden from humans and assistive tech */}
          <input value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />
          <label className="flex items-start gap-2 text-[12px] leading-snug">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#111827]" data-testid="report-privacy-ack" />
            <span>Ho letto l'<Link to="/privacy" className="underline">informativa privacy</Link>: i miei dati di contatto servono solo a rispondere a questa richiesta.</span>
          </label>
        </>
      )}
      <button type="submit" disabled={!valid || send.isPending} className="btn-ink w-full justify-center" data-testid="report-submit-button">
        <Flag className="h-4 w-4" /> {send.isPending ? "Invio…" : "Invia segnalazione"}
      </button>
      <p className="text-[11px] leading-snug text-muted-ink">Verifichiamo ogni segnalazione sulla fonte ufficiale (Camera, Senato, Governo). Se il dato è errato lo correggiamo e ti diamo riscontro dell'esito.</p>
    </form>
  );
}
