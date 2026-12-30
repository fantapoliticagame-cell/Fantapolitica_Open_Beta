import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Database } from "lucide-react";
import { apiGet } from "@/lib/api";
import type { SourcesOut } from "@/lib/types";
import { cn } from "@/lib/utils";

const fmtDay = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("it-IT", { weekday: "short", day: "2-digit", month: "2-digit" }) : "—");
const fmtAt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");

function lag(latest: string | null, today: string): number | null {
  if (!latest) return null;
  return Math.round((Date.parse(`${today}T12:00:00`) - Date.parse(`${latest}T12:00:00`)) / 86_400_000);
}

/** Regia: last sitting day published by Camera and Senato Open Data, and the outcome of each nightly import. */
export function AdminSources({ today }: { today: string }) {
  const { data } = useQuery({ queryKey: ["admin-sources"], queryFn: () => apiGet<SourcesOut>("/admin/sources"), refetchInterval: 30_000 });
  if (!data) return null;
  const cards = [
    { key: "camera", label: "Camera · dati.camera.it", latest: data.camera_latest },
    { key: "senato", label: "Senato · dati.senato.it", latest: data.senato_latest },
  ];
  return (
    <section className="mt-6 rounded-[14px] border-[1.5px] border-paper/40 bg-paper/5 p-4" data-testid="admin-sources">
      <div className="flex items-center gap-2">
        <Database className="h-5 w-5 text-gold" />
        <h2 className="font-serif text-xl font-black">Fonti Open Data</h2>
      </div>
      <p className="mt-1 text-[12px] text-paper/70">Ultima giornata con votazioni e voti dei singoli parlamentari pubblicati dai portali ufficiali (e importati). Import automatico alle 08:00, ricontrolli ogni ora dalle 9 alle 23: i giorni vuoti o con fonte irraggiungibile vengono ricontrollati per 6 giorni.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {cards.map((c) => {
          const n = lag(c.latest, today);
          const late = n === null || n > 2;
          return (
            <div key={c.key} className={cn("rounded-[12px] border-[1.5px] p-3", late ? "border-coral bg-coral/10" : "border-emerald bg-emerald/10")} data-testid={`admin-source-${c.key}`}>
              <p className="text-[11px] font-bold uppercase tracking-wide text-paper/70">{c.label}</p>
              <p className="mt-1 font-serif text-2xl font-black" data-testid={`admin-source-${c.key}-latest`}>{c.latest ? fmtDay(c.latest) : "non raggiungibile"}</p>
              <p className="text-[12px] text-paper/80" data-testid={`admin-source-${c.key}-lag`}>
                {n === null ? "nessuna risposta all'ultimo controllo" : n <= 1 ? "aggiornato" : `${n} giorni fa${late ? " · possibile ritardo di pubblicazione" : ""}`}
              </p>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-paper/60" data-testid="admin-sources-meta">
        Ultimo controllo {fmtAt(data.checked_at)} · ultima giornata importata {fmtDay(data.last_sync_date)} · pilota automatico {fmtAt(data.autopilot_at)}
      </p>
      <ul className="mt-3 space-y-1 font-mono text-[11px]" data-testid="admin-sources-days">
        {data.days.map((d) => (
          <li key={d.date} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-[8px] border border-paper/15 px-2.5 py-1.5" data-testid={`admin-source-day-${d.date}`}>
            <span className="w-24 text-gold">{fmtDay(d.date)}</span>
            <span>Camera {d.camera}</span>
            <span>Senato {d.senato}</span>
            <span>CdM {d.cdm}</span>
            {d.errors.length ? (
              <span className="inline-flex items-center gap-1 text-coral"><AlertTriangle className="h-3 w-3" /> {d.errors.join(", ")} non raggiungibile · ricontrollo automatico</span>
            ) : d.incomplete ? (
              <span className="inline-flex items-center gap-1 text-gold" data-testid={`admin-source-day-incomplete-${d.date}`}><AlertTriangle className="h-3 w-3" /> votazioni pubblicate, voti dei singoli in arrivo · ricontrollo automatico</span>
            ) : d.camera + d.senato + d.cdm === 0 ? (
              <span className="text-paper/50">nessuna votazione pubblicata</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald"><CheckCircle2 className="h-3 w-3" /> ok</span>
            )}
            <span className="ml-auto text-paper/40">{fmtAt(d.at)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
