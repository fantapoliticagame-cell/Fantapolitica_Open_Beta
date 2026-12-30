import { EmblemPicker, type EmblemValue } from "@/components/game/EmblemPicker";
import { StrategyGuideLink } from "@/components/game/StrategyGuide";
import { useState } from "react";
import { Link } from "react-router-dom";
import { UserButton, useClerk } from "@clerk/react";
import { ScrollText, LogOut } from "lucide-react";
import { useSquad } from "@/lib/hooks";
import { Emblem } from "@/components/game/Avatar";
import { SourcesFooter } from "@/components/layout/AppShell";
import { fmtPts, ptsColor } from "@/lib/format";
import { InstallAppCard } from "@/components/layout/InstallApp";
import { NotificationsCard } from "@/components/game/NotificationsCard";
import { MyDataCard } from "@/components/game/MyDataCard";

export default function Profilo() {
  const { data: squad } = useSquad();
  const { signOut } = useClerk();
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState("");
  const [emblem, setEmblem] = useState<EmblemValue>({ iconId: "emiciclo", c1: "", c2: "" });
  const update = useMutationPatch();
  if (!squad) return <p className="text-muted-ink">Caricamento…</p>;
  const spent = squad.members.reduce((s, m) => s + m.purchase_price, 0);
  const value = squad.members.reduce((s, m) => s + m.politician.price, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="kicker">Passaporto della Coalizione</p>
        <UserButton />
      </div>
      <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-4 lg:order-2">
        <InstallAppCard />
        <NotificationsCard />
      </div>
      <div className="space-y-4">
      <section className="card-ink p-5 text-center" data-testid="profile-passport">
        {!edit && <div className="flex justify-center"><span className="animate-snap"><Emblem c1={squad.color1} c2={squad.color2} iconId={squad.icon_id} size={84} /></span></div>}
        {edit ? (
          <div className="mt-3 space-y-3 text-left">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className="w-full rounded-[10px] border-[1.5px] border-ink bg-white px-3 py-2 font-serif text-lg font-bold outline-none focus:ring-2 focus:ring-gold" data-testid="profile-name-input" />
            <EmblemPicker value={emblem} onChange={setEmblem} prefix="profile" />
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-paper" onClick={() => setEdit(false)} data-testid="profile-cancel-button">Annulla</button>
              <button className="btn-ink" disabled={name.trim().length < 2 || update.isPending} onClick={() => update.mutate({ name, color1: emblem.c1, color2: emblem.c2, icon_id: emblem.iconId }, { onSuccess: () => setEdit(false) })} data-testid="profile-save-button">Salva</button>
            </div>
          </div>
        ) : (
          <>
            <h1 className="mt-2 font-serif text-[28px] font-black leading-tight" data-testid="profile-squad-name">{squad.name}</h1>
            <button className="mt-1 text-sm font-semibold text-cobalt underline-offset-2 hover:underline" onClick={() => { setName(squad.name); setEmblem({ iconId: squad.icon_id, c1: squad.color1, c2: squad.color2 }); setEdit(true); }} data-testid="profile-edit-button">Modifica nome e stemma</button>
          </>
        )}
      </section>

      <section className="grid grid-cols-2 gap-2" data-testid="profile-stats">
        {[
          ["Punti totali", fmtPts(squad.total_points, false)],
          ["Lega Nazionale", squad.national_rank ? `${squad.national_rank}°` : "—"],
          ["Valore rosa", `${value}`],
          ["Crediti liberi", `${squad.credits}`],
        ].map(([l, v]) => (
          <div key={l} className="card-ink p-3">
            <p className="kicker !text-[9px]">{l}</p>
            <p className="num text-2xl">{v}</p>
          </div>
        ))}
      </section>
      <p className="text-center text-[11px] text-muted-ink">Spesi all'acquisto: {spent} crediti · plusvalenza {fmtPts(value - spent)}</p>

      <StrategyGuideLink variant="card" />


      {squad.history.length > 0 && (
        <section className="card-ink p-4">
          <p className="kicker mb-2">Storico pagelle</p>
          {squad.history.map((h) => (
            <div key={h.gw} className="flex justify-between border-b border-rule py-1.5 text-sm last:border-0"><span>{h.label}</span><span className={`num ${ptsColor(h.points)}`}>{fmtPts(h.points)}</span></div>
          ))}
        </section>
      )}

      <MyDataCard />
      <div className="grid grid-cols-2 gap-2">
        <Link to="/regolamento" className="btn-paper" data-testid="profile-rules-link"><ScrollText className="h-4 w-4" /> Regolamento</Link>
        <button className="btn-paper" onClick={() => signOut({ redirectUrl: "/" })} data-testid="profile-signout-button"><LogOut className="h-4 w-4" /> Esci</button>
      </div>
      </div>
      </div>
      <SourcesFooter />
    </div>
  );
}

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiPatch, errorMessage } from "@/lib/api";
import type { Squad } from "@/lib/types";

function useMutationPatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; color1: string; color2: string; icon_id: string }) => apiPatch<Squad>("/squad/me", body),
    onSuccess: (s) => {
      qc.setQueryData(["squad"], s);
      qc.invalidateQueries({ queryKey: ["leagues"] });
      toast.success("Coalizione aggiornata");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}
