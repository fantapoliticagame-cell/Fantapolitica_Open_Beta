import { useMutation } from "@tanstack/react-query";
import { Logo } from "@/components/layout/Logo";
import { Link, useSearchParams } from "react-router-dom";
import { MailX, Check } from "lucide-react";
import { apiPost, errorMessage } from "@/lib/api";
import type { OkOut } from "@/lib/types";

/** Public page linked from the weekly email. Confirmation tap = POST (email scanners pre-fetching the link never unsubscribe anyone). */
export default function Disiscrizione() {
  const [params] = useSearchParams();
  const u = params.get("u") ?? "";
  const t = params.get("t") ?? "";
  const m = useMutation({ mutationFn: () => apiPost<OkOut>("/email/unsubscribe", { u, t }) });

  return (
    <div className="grid min-h-dvh place-items-center bg-paper paper-grain px-5">
      <main className="card-ink w-full max-w-sm p-6" data-testid="unsubscribe-page">
        <p className="font-serif text-2xl font-black"><Logo /></p>
        {m.isSuccess ? (
          <div className="mt-4 animate-rise" data-testid="unsubscribe-success">
            <Check className="h-8 w-8 text-emerald" />
            <h1 className="mt-2 font-serif text-xl font-bold">Fatto</h1>
            <p className="mt-1 text-sm text-muted-ink">{m.data.message}</p>
          </div>
        ) : (
          <div className="mt-4">
            <MailX className="h-8 w-8 text-coral" />
            <h1 className="mt-2 font-serif text-xl font-bold">Non ricevere più il riepilogo?</h1>
            <p className="mt-1 text-sm text-muted-ink">Smetterai di ricevere l'email della domenica. La tua Coalizione e i tuoi punti restano dove sono.</p>
            {(!u || !t) && <p className="mt-3 text-sm text-coral" data-testid="unsubscribe-invalid">Link incompleto: usa il link presente nell'email.</p>}
            {m.isError && <p className="mt-3 text-sm text-coral" data-testid="unsubscribe-error">{errorMessage(m.error, "Link non valido")}</p>}
            <button onClick={() => m.mutate()} disabled={!u || !t || m.isPending} className="btn-ink mt-4 w-full justify-center" data-testid="unsubscribe-confirm-button">
              Conferma disiscrizione
            </button>
          </div>
        )}
        <p className="mt-5 text-[12px] text-muted-ink"><Link to="/" className="underline" data-testid="unsubscribe-home-link">Torna a FantaPolitica</Link> · <Link to="/privacy" className="underline" data-testid="unsubscribe-privacy-link">Privacy</Link></p>
      </main>
    </div>
  );
}
