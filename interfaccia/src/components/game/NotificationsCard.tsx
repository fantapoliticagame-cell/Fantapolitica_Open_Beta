import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, BellOff, Gavel, Lock, Mail, Send, ShieldCheck, Star } from "lucide-react";
import { apiGet, apiPost, apiPut, errorMessage } from "@/lib/api";
import { currentSubscription, disablePush, enablePush, pushSupport } from "@/lib/push";
import type { NotifyPref, NotifySettings, OkOut } from "@/lib/types";
import { cn } from "@/lib/utils";

const KEY = ["notify-settings"];

function Toggle({ on, onChange, disabled, testId, label }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean; testId: string; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} data-testid={testId}
      className={cn("relative h-6 w-11 shrink-0 rounded-full border-[1.5px] border-ink transition-colors duration-200 disabled:opacity-40", on ? "bg-emerald" : "bg-paper")}>
      <span className={cn("absolute left-0.5 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-[1.5px] border-ink bg-white transition-transform duration-200", on ? "translate-x-5" : "translate-x-0")} />
    </button>
  );
}

/** Profilo → "Notifiche e privacy": push is opt-in per device (consent), the weekly email is opt-out. */
export function NotificationsCard() {
  const qc = useQueryClient();
  const { data: s } = useQuery({ queryKey: KEY, queryFn: () => apiGet<NotifySettings>("/notifications/settings") });
  const [device, setDevice] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const support = pushSupport();

  useEffect(() => {
    currentSubscription().then((sub) => setDevice(!!sub && Notification.permission === "granted")).catch(() => setDevice(false));
  }, []);

  const prefs = useMutation({
    mutationFn: (body: Partial<Record<NotifyPref, boolean>>) => apiPut<NotifySettings>("/notifications/settings", body),
    onSuccess: (d) => qc.setQueryData(KEY, d),
    onError: (e) => toast.error(errorMessage(e, "Impostazione non salvata")),
  });
  const test = useMutation({
    mutationFn: () => apiPost<OkOut>("/notifications/test"),
    onSuccess: (r) => toast.success(r.message),
    onError: (e) => toast.error(errorMessage(e, "Invio non riuscito")),
  });

  const toggleDevice = async (next: boolean) => {
    if (!s) return;
    setBusy(true);
    try {
      const res = next ? await enablePush(s.vapid_public_key) : await disablePush();
      if (res) qc.setQueryData(KEY, res);
      setDevice(next);
      toast.success(next ? "Notifiche attive su questo dispositivo" : "Notifiche disattivate su questo dispositivo");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Operazione non riuscita");
    } finally {
      setBusy(false);
    }
  };

  if (!s) return null;
  const pushOn = !!device;

  return (
    <section className="card-ink p-4" data-testid="notifications-card">
      <p className="kicker mb-3 flex items-center gap-2"><Bell className="h-3.5 w-3.5 text-gold" /> Notifiche e privacy</p>

      <div className="flex items-center gap-3">
        {pushOn ? <Bell className="h-5 w-5 text-emerald" /> : <BellOff className="h-5 w-5 text-muted-ink" />}
        <div className="min-w-0 flex-1">
          <p className="font-serif text-[15px] font-bold leading-tight">Avvisi sul telefono</p>
          <p className="text-[12px] leading-snug text-muted-ink" data-testid="push-support-hint">
            {support === "ios-install" && "Su iPhone installa prima l'app sulla schermata Home, poi attivali da qui."}
            {support === "unsupported" && "Questo browser non supporta le notifiche push."}
            {support === "denied" && "Notifiche bloccate: riattivale dalle impostazioni del browser o del telefono."}
            {support === "supported" && (pushOn ? `Attivi su questo dispositivo${s.devices > 1 ? ` (e altri ${s.devices - 1})` : ""}.` : "Disattivati. Li attivi solo tu, quando vuoi.")}
          </p>
        </div>
        <Toggle on={pushOn} disabled={busy || support !== "supported" || device === null} onChange={toggleDevice} testId="push-device-toggle" label="Avvisi sul telefono" />
      </div>

      <div className={cn("mt-3 space-y-2.5 border-t border-rule pt-3 transition-opacity duration-200", !pushOn && "opacity-50")}>
        <div className="flex items-center gap-3">
          <Gavel className="h-4 w-4 text-gold" />
          <p className="flex-1 text-[13px]"><b>Asta in scadenza</b> · 1 ora prima, se hai slot liberi</p>
          <Toggle on={s.push_auction} disabled={!pushOn || prefs.isPending} onChange={(v) => prefs.mutate({ push_auction: v })} testId="push-auction-toggle" label="Asta in scadenza" />
        </div>
        <div className="flex items-center gap-3">
          <Lock className="h-4 w-4 text-coral" />
          <p className="flex-1 text-[13px]"><b>Slot vuoti prima del blocco</b> · alle 22:00, solo se mancano politici (blocco 23:59)</p>
          <Toggle on={s.push_lock} disabled={!pushOn || prefs.isPending} onChange={(v) => prefs.mutate({ push_lock: v })} testId="push-lock-toggle" label="Slot vuoti prima del blocco" />
        </div>
        <div className="flex items-center gap-3">
          <Star className="h-4 w-4 text-gold" />
          <p className="flex-1 text-[13px]"><b>Quotazioni degli osservati</b> · domenica sera, se cambiano</p>
          <Toggle on={s.push_watch} disabled={!pushOn || prefs.isPending} onChange={(v) => prefs.mutate({ push_watch: v })} testId="push-watch-toggle" label="Quotazioni degli osservati" />
        </div>
        {pushOn && (
          <button onClick={() => test.mutate()} disabled={test.isPending} className="btn-paper w-full justify-center py-2 text-[13px]" data-testid="push-test-button">
            <Send className="h-4 w-4" /> Invia una notifica di prova
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center gap-3 border-t border-rule pt-3">
        <Mail className="h-5 w-5 text-cobalt" />
        <div className="min-w-0 flex-1">
          <p className="font-serif text-[15px] font-bold leading-tight">Riepilogo della domenica</p>
          <p className="text-[12px] leading-snug text-muted-ink">Un'email a settimana con i punti della tua Coalizione e i migliori del Parlamento.</p>
        </div>
        <Toggle on={s.email_digest} disabled={prefs.isPending} onChange={(v) => prefs.mutate({ email_digest: v })} testId="email-digest-toggle" label="Riepilogo della domenica" />
      </div>

      <p className="mt-3 flex items-start gap-2 border-t border-rule pt-3 text-[11px] leading-snug text-muted-ink">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald" />
        <span>Niente pubblicità, niente profilazione, nessun dato venduto. Le notifiche non mostrano mai le tue offerte. <Link to="/privacy" className="underline" data-testid="notifications-privacy-link">Informativa privacy</Link></span>
      </p>
    </section>
  );
}
