import { useState } from "react";
import { toast } from "sonner";
import { Download, Share, SquarePlus, Smartphone, Check, X } from "lucide-react";
import { useInstallPrompt } from "@/lib/pwa";
import { cn } from "@/lib/utils";

const DISMISS_KEY = "fc-install-dismissed";

/** "Installa l'app" card. `compact` = dismissible strip (Emiciclo), full = Profilo / Landing. */
export function InstallAppCard({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { mode, install } = useInstallPrompt();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(() => compact && localStorage.getItem(DISMISS_KEY) === "1");

  if (mode === "installed") {
    return compact ? null : (
      <div className={cn("card-ink flex items-center gap-3 p-4", className)} data-testid="install-app-installed">
        <img src="/icons/icon-192.png?v=3" alt="" className="h-10 w-10 rounded-[10px]" />
        <p className="flex-1 text-sm"><b className="font-serif">FantaPolitica è installata.</b> La trovi tra le app del telefono.</p>
        <Check className="h-5 w-5 text-emerald" />
      </div>
    );
  }
  if (hidden) return null;

  const onInstall = async () => {
    if (mode === "prompt") {
      if (await install()) toast.success("FantaPolitica è sulla schermata Home");
      return;
    }
    setOpen((o) => !o);
  };

  return (
    <div className={cn("card-ink overflow-hidden", compact ? "p-3" : "p-4", className)} data-testid="install-app-card">
      <div className="flex items-center gap-3">
        <img src="/icons/icon-192.png?v=3" alt="Icona FantaPolitica" className={cn("rounded-[10px] border-[1.5px] border-ink", compact ? "h-10 w-10" : "h-12 w-12")} />
        <div className="min-w-0 flex-1">
          <p className="font-serif text-[15px] font-bold leading-tight">Installa FantaPolitica</p>
          <p className="text-[12px] leading-snug text-muted-ink">Icona sul telefono, apertura a schermo intero in un tap.</p>
        </div>
        <button onClick={onInstall} className="btn-ink shrink-0 px-3 py-2 text-[13px]" data-testid="install-app-button">
          <Download className="h-4 w-4" /> Installa
        </button>
        {compact && (
          <button onClick={() => { localStorage.setItem(DISMISS_KEY, "1"); setHidden(true); }} aria-label="Nascondi"
            className="rounded-full p-1 text-muted-ink transition-colors duration-150 hover:text-ink" data-testid="install-app-dismiss-button">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {open && (
        <ol className="mt-3 space-y-2 border-t border-rule pt-3 text-[13px] animate-rise" data-testid="install-app-steps">
          {mode === "ios" ? (
            <>
              <li className="flex items-center gap-2"><Share className="h-4 w-4 text-cobalt" /> In Safari tocca <b>Condividi</b> in basso</li>
              <li className="flex items-center gap-2"><SquarePlus className="h-4 w-4 text-cobalt" /> Scegli <b>Aggiungi alla schermata Home</b></li>
              <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald" /> Conferma con <b>Aggiungi</b></li>
            </>
          ) : (
            <>
              <li className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-cobalt" /> Apri il menu <b>⋮</b> del browser</li>
              <li className="flex items-center gap-2"><SquarePlus className="h-4 w-4 text-cobalt" /> Tocca <b>Installa app</b> o <b>Aggiungi a schermata Home</b></li>
            </>
          )}
        </ol>
      )}
    </div>
  );
}
