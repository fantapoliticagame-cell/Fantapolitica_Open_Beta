import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Search, ShieldCheck } from "lucide-react";
import { usePolitician, usePoliticians } from "@/lib/hooks";
import { Avatar } from "@/components/game/Avatar";
import { ReportForm } from "@/components/game/ReportForm";
import { SourcesFooter } from "@/components/layout/AppShell";
import { ROLE_LABEL } from "@/lib/format";
import { LEGAL } from "@/lib/legal";
import { cn } from "@/lib/utils";

/** Public rectification form for politicians and their staff (no account needed). */
export default function Rettifica() {
  const [q, setQ] = useState("");
  const [pid, setPid] = useState<string | null>(null);
  const { data: list } = usePoliticians({ q: q.trim().length >= 2 ? q : undefined, limit: 8, sort: "price_desc" });
  const { data: p } = usePolitician(pid);

  return (
    <div className="min-h-dvh bg-paper paper-grain">
      <div className="mx-auto max-w-xl px-5 py-6">
        <Link to="/privacy" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-ink transition-colors duration-150 hover:text-ink" data-testid="rettifica-back-link"><ArrowLeft className="h-4 w-4" /> Informativa privacy</Link>
        <p className="kicker mt-6 text-gold">Per parlamentari, ministri e staff</p>
        <h1 className="mt-1 font-serif text-[32px] font-black leading-tight" data-testid="rettifica-title">Richiedi una rettifica</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-ink">
          Un dato sull'attività istituzionale non corrisponde alla fonte ufficiale? Segnalacelo: lo verifichiamo su Camera, Senato o Governo e, se serve, lo correggiamo. Ti rispondiamo all'email che indichi.
          Puoi anche scrivere a <a href={`mailto:${LEGAL.privacyEmail}`} className="font-semibold underline" data-testid="rettifica-email-link">{LEGAL.privacyEmail}</a>.
        </p>

        <section className="card-ink mt-5 p-4">
          <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-muted-ink">1 · Di chi si tratta?</p>
          {p && pid ? (
            <div className="flex items-center gap-3" data-testid="rettifica-selected">
              <Avatar p={p} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-lg font-bold">{p.full_name}</p>
                <p className="text-[12px] text-muted-ink">{ROLE_LABEL[p.role]} · {p.party_group}</p>
              </div>
              <button onClick={() => setPid(null)} className="btn-paper px-3 py-1.5 text-[12px]" data-testid="rettifica-change-button">Cambia</button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca per nome e cognome" data-testid="rettifica-search-input"
                  className="w-full rounded-[10px] border-[1.5px] border-ink bg-white py-2 pl-9 pr-3 text-[14px] outline-none focus:ring-2 focus:ring-gold" />
              </div>
              {q.trim().length >= 2 && (
                <ul className="mt-2 divide-y divide-rule" data-testid="rettifica-results">
                  {(list?.items ?? []).map((x) => (
                    <li key={x.id}>
                      <button onClick={() => setPid(x.id)} className={cn("flex w-full items-center gap-2 py-2 text-left transition-colors duration-150 hover:bg-paper")} data-testid={`rettifica-pick-${x.id}`}>
                        <Avatar p={x} size={28} />
                        <span className="flex-1 truncate font-serif font-bold">{x.full_name}</span>
                        <span className="text-[11px] text-muted-ink">{ROLE_LABEL[x.role]}</span>
                      </button>
                    </li>
                  ))}
                  {list && list.items.length === 0 && <li className="py-2 text-sm text-muted-ink">Nessun risultato</li>}
                </ul>
              )}
            </>
          )}
        </section>

        {p && pid && (
          <section className="card-ink mt-4 p-4 animate-rise">
            <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-muted-ink">2 · La segnalazione</p>
            <ReportForm key={pid} politicianId={pid} actions={p.recent_actions} mode="public" />
          </section>
        )}

        <p className="mt-4 flex items-start gap-2 text-[12px] leading-snug text-muted-ink">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
          <span>Usiamo nome ed email solo per rispondere a questa richiesta e li conserviamo per 12 mesi dalla chiusura, poi li cancelliamo.</span>
        </p>
        <SourcesFooter />
      </div>
    </div>
  );
}
