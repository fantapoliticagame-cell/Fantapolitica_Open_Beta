import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useClerk } from "@clerk/react";
import { toast } from "sonner";
import { Download, Trash2, ShieldCheck } from "lucide-react";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import type { DeleteOut } from "@/lib/types";

/** GDPR self-service: export (artt. 15/20) and account deletion (art. 17). */
export function MyDataCard() {
  const { signOut } = useClerk();
  const [confirming, setConfirming] = useState(false);
  const [text, setText] = useState("");

  const exp = useMutation({
    mutationFn: () => apiGet<unknown>("/me/export"),
    onSuccess: (data) => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "fantapolitica-i-miei-dati.json";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Dati scaricati");
    },
    onError: (e) => toast.error(errorMessage(e, "Esportazione non riuscita")),
  });
  const del = useMutation({
    mutationFn: () => apiPost<DeleteOut>("/me/delete", { confirm: text }),
    onSuccess: async (r) => {
      toast.success(r.message);
      await signOut({ redirectUrl: "/" });
    },
    onError: (e) => toast.error(errorMessage(e, "Eliminazione non riuscita")),
  });

  return (
    <section className="card-ink p-4" data-testid="my-data-card">
      <p className="kicker mb-3 flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-emerald" /> I tuoi dati</p>
      <button onClick={() => exp.mutate()} disabled={exp.isPending} className="btn-paper w-full justify-center" data-testid="export-data-button">
        <Download className="h-4 w-4" /> {exp.isPending ? "Preparazione…" : "Scarica i miei dati"}
      </button>
      <p className="mt-1.5 text-[11px] text-muted-ink">Un file con account, Coalizioni, formazioni, punteggi, leghe, offerte d'asta e segnalazioni.</p>

      {!confirming ? (
        <button onClick={() => setConfirming(true)} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-coral underline-offset-2 hover:underline" data-testid="delete-account-open-button">
          <Trash2 className="h-4 w-4" /> Elimina account
        </button>
      ) : (
        <div className="mt-3 rounded-[12px] border-[1.5px] border-coral bg-coral/5 p-3 animate-rise" data-testid="delete-account-panel">
          <p className="text-[13px] leading-snug"><b>Operazione definitiva.</b> Cancelliamo email, nome, preferenze, notifiche e l'accesso. Le tue Coalizioni restano nelle classifiche come «Coalizione ritirata», senza alcun dato che ti identifichi.</p>
          <label className="mt-2 block text-[12px] font-bold uppercase tracking-wide text-muted-ink">Scrivi ELIMINA per confermare
            <input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" className="mt-1 w-full rounded-[10px] border-[1.5px] border-ink bg-white px-3 py-2 text-[14px] outline-none focus:ring-2 focus:ring-coral" data-testid="delete-account-confirm-input" />
          </label>
          <div className="mt-2 flex gap-2">
            <button onClick={() => { setConfirming(false); setText(""); }} className="btn-paper flex-1 justify-center" data-testid="delete-account-cancel-button">Annulla</button>
            <button onClick={() => del.mutate()} disabled={text.trim().toUpperCase() !== "ELIMINA" || del.isPending} className="btn-ink flex-1 justify-center !bg-coral" data-testid="delete-account-confirm-button">
              {del.isPending ? "Eliminazione…" : "Elimina per sempre"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
