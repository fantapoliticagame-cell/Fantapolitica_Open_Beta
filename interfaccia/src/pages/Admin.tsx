import { Link } from "react-router-dom";
import { AdminReports } from "@/components/game/AdminReports";
import { AdminBackups, AdminHandover, AdminListino } from "@/components/game/AdminBackups";
import { AdminPlayerReport } from "@/components/game/AdminPlayerReport";
import { AdminPortraits } from "@/components/game/AdminPortraits";
import { AdminSources } from "@/components/game/AdminSources";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Lock, Sunrise, CalendarCheck, FastForward, RefreshCw, Loader2, Bot, Mail } from "lucide-react";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { useGameState } from "@/lib/hooks";
import { fmtDay } from "@/lib/format";
import type { AdminLogRow, JobAccepted, OkOut } from "@/lib/types";

const ACTIONS = [
  { key: "autopilot", icon: Bot, title: "Pilota automatico", sub: "Allinea al tempo reale: attivazione formazioni, giornate mancanti e consolidamenti dovuti (gira da solo ogni mattina alle 08:00, ricontrolli ogni ora dalle 9 alle 23, dom 20:00)", phase: null },
  { key: "midnight", icon: Lock, title: "Attiva formazioni (00:00)", sub: "Ogni giorno a mezzanotte · i cambi in attesa diventano la formazione attiva di oggi", phase: null },
  { key: "daily", icon: Sunrise, title: "Aggiornamento notturno", sub: "08:00 · importa da Camera, Senato e CdM i dati reali del giorno di gioco", phase: null },
  { key: "consolidate", icon: CalendarCheck, title: "Consolidamento settimanale", sub: "Domenica 20:00 · presenze ripartite sui giorni da titolare, quotazioni", phase: null },
  { key: "simulate-week", icon: FastForward, title: "Simula settimana intera", sub: "Attivazione + tutte le giornate + consolidamento in un colpo", phase: null },
  { key: "refresh-registry", icon: RefreshCw, title: "Aggiorna anagrafiche", sub: "Rimpasti di Governo e cambi di gruppo (−6 pt)", phase: null },
] as const;

export default function Admin() {
  const qc = useQueryClient();
  const { data: st } = useGameState();
  const { data: log } = useQuery({ queryKey: ["admin-log"], queryFn: () => apiGet<AdminLogRow[]>("/admin/log"), refetchInterval: 5000 });
  const run = useMutation({
    mutationFn: (key: string) => apiPost<JobAccepted>(`/admin/${key}`),
    onSuccess: (r) => {
      toast.success(r.message);
      qc.invalidateQueries({ queryKey: ["state"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const preview = useMutation({
    mutationFn: () => apiPost<OkOut>("/admin/digest-preview"),
    onSuccess: (r) => toast.success(r.message),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const busy = !!st?.job?.running;
  return (
    <div className="on-dark min-h-dvh bg-ink text-paper">
      <div className="mx-auto max-w-2xl px-5 py-6 lg:max-w-6xl lg:px-10 lg:py-10">
        <div className="flex items-center justify-between">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-gold">Console di Regia</p>
          <Link to="/app" className="text-sm font-semibold text-paper/70 hover:text-paper" data-testid="admin-back-link">← App</Link>
        </div>
        <h1 className="mt-2 font-serif text-[34px] font-black">Orologio di gioco</h1>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="admin-state">
          {[["Giorno di gioco", fmtDay(st?.virtual_date)], ["Settimana", st?.gw_label ?? "—"], ["Fase", "Modifiche aperte · blocco 23:59"], ["Dati al", fmtDay(st?.last_sync_date)]].map(([k, v]) => (
            <div key={k} className="rounded-[12px] border-[1.5px] border-paper/30 p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-paper/60">{k}</p>
              <p className="mt-0.5 text-sm font-bold">{v}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 font-mono text-[11px] text-paper/60">Data reale: {fmtDay(st?.real_today)} · l'orologio non può superarla (i dati di oggi arrivano domattina).</p>
        {st?.job && (
          <div className={`mt-4 rounded-[12px] border-[1.5px] p-3 font-mono text-xs ${st.job.error ? "border-coral text-coral" : "border-gold text-gold"}`} data-testid="admin-job-status">
            {st.job.running ? <Loader2 className="mr-2 inline h-3.5 w-3.5 animate-spin" /> : null}
            {st.job.name}: {st.job.running ? "in corso…" : st.job.message}
          </div>
        )}
        <div className="mt-5 grid gap-2.5 lg:grid-cols-2">
          {ACTIONS.map((a) => {
            const wrongPhase = false; // no weekly phases since the daily lock
            return (
              <button key={a.key} disabled={busy || wrongPhase || run.isPending} onClick={() => run.mutate(a.key)} data-testid={`admin-action-${a.key}`}
                className="flex w-full items-center gap-4 rounded-[14px] border-[1.5px] border-paper bg-paper/5 p-4 text-left transition-[background-color,transform] duration-150 hover:bg-paper/10 active:translate-y-px disabled:opacity-40">
                <a.icon className="h-6 w-6 shrink-0 text-gold" />
                <div>
                  <p className="font-bold">{a.title}</p>
                  <p className="text-[12px] text-paper/70">{a.sub}</p>
                </div>
              </button>
            );
          })}
          <button disabled={preview.isPending} onClick={() => preview.mutate()} data-testid="admin-digest-preview-button"
            className="flex w-full items-center gap-4 rounded-[14px] border-[1.5px] border-paper bg-paper/5 p-4 text-left transition-[background-color,transform] duration-150 hover:bg-paper/10 active:translate-y-px disabled:opacity-40">
            <Mail className="h-6 w-6 shrink-0 text-gold" />
            <div>
              <p className="font-bold">Anteprima riepilogo email</p>
              <p className="text-[12px] text-paper/70">Invia a te stesso l'ultimo riepilogo della tua Coalizione. Agli altri parte da solo la domenica dopo le 20:00.</p>
            </div>
          </button>
        </div>
        {st && <AdminSources today={st.real_today} />}
        <AdminPortraits />
        <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-10">
        <div><AdminReports /></div>
        <div>
        <AdminBackups />
        <AdminHandover />
        <AdminListino />
        <AdminPlayerReport />
        <h2 className="mt-8 font-serif text-xl font-black">Registro operazioni</h2>
        <ul className="mt-2 space-y-1.5 font-mono text-[11px]" data-testid="admin-log">
          {(log ?? []).map((l) => (
            <li key={l.id} className="rounded-[8px] border border-paper/15 px-3 py-2">
              <span className="text-paper/50">{new Date(l.at).toLocaleString("it-IT")}</span> · <span className="text-gold">{l.action}</span>
              <p className="text-paper/85">{l.detail}</p>
            </li>
          ))}
        </ul>
        </div>
        </div>
      </div>
    </div>
  );
}
