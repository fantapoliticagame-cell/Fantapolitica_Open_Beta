import { EmblemPicker, type EmblemValue } from "@/components/game/EmblemPicker";
import { useState } from "react";
import { Logo } from "@/components/layout/Logo";
import { Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Wand2, ArrowRight, Check } from "lucide-react";
import { apiPost, errorMessage } from "@/lib/api";
import { useMe, useSquad, useSquadAction, useGameState } from "@/lib/hooks";
import { EMBLEM_COLORS, ROLE_PLURAL } from "@/lib/format";
import type { RoleSlot, Squad } from "@/lib/types";
import { cn } from "@/lib/utils";

const SLOTS: [RoleSlot, number, number][] = [["GOVERNMENT", 3, 1], ["DEPUTY", 5, 2], ["SENATOR", 3, 1]];

export function SlotCounter({ squad }: { squad: Squad }) {
  return (
    <div className="grid grid-cols-3 gap-1.5" data-testid="slot-counter">
      {SLOTS.map(([r, s, b]) => {
        const st = squad.members.filter((m) => m.slot_type === "STARTER" && m.role_slot === r).length;
        const be = squad.members.filter((m) => m.slot_type === "BENCH" && m.role_slot === r).length;
        const done = st === s && be === b;
        return (
          <div key={r} className={cn("rounded-[10px] border-[1.5px] border-ink px-2 py-1.5 text-center transition-colors duration-200", done ? "bg-ink text-paper" : "bg-white")}>
            <p className="text-[10px] font-bold uppercase tracking-wider">{ROLE_PLURAL[r]}</p>
            <p className="num text-sm">{st}/{s} · {be}/{b}</p>
          </div>
        );
      })}
    </div>
  );
}

export default function Onboarding() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const { data: squad } = useSquad(!!me?.has_squad);
  const { data: st } = useGameState();
  const [name, setName] = useState("");
  const [emblem, setEmblem] = useState<EmblemValue>({ iconId: "emiciclo", c1: EMBLEM_COLORS[2], c2: EMBLEM_COLORS[4] });
  const create = useMutation({
    mutationFn: () => apiPost<Squad>("/squad", { name, color1: emblem.c1, color2: emblem.c2, icon_id: emblem.iconId }),
    onSuccess: (s) => {
      qc.setQueryData(["squad"], s);
      qc.invalidateQueries({ queryKey: ["me"] });
      toast.success(`Nasce la coalizione "${s.name}"`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const auto = useSquadAction<undefined>("/squad/me/autocomplete", "Coalizione completata dentro il budget");

  if (me?.has_squad && squad?.complete) return <Navigate to="/app" replace />;
  const step = me?.has_squad || create.isSuccess ? 2 : 1;

  return (
    <div className="min-h-dvh bg-paper paper-grain">
      <div className="mx-auto max-w-md px-5 py-8">
        <p className="font-serif text-2xl font-black"><Logo /></p>
        <div className="mt-4 flex gap-2" data-testid="onboarding-steps">
          {["Identità", "Squadra"].map((s, i) => (
            <div key={s} className={cn("flex-1 rounded-full border-[1.5px] border-ink py-1 text-center text-[11px] font-bold", step > i ? "bg-ink text-paper" : "bg-white")}>
              {step > i + 1 ? <Check className="mr-1 inline h-3 w-3" /> : null}{i + 1}. {s}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="mt-6 animate-rise">
            <h1 className="font-serif text-[34px] font-black leading-tight">Fonda la tua Coalizione</h1>
            <p className="mt-2 text-muted-ink">Un nome, uno stemma e due colori. Tutto modificabile in seguito.</p>
            <div className="mt-6 card-ink p-5">
              <label className="kicker" htmlFor="squad-name">Nome della Coalizione</label>
              <input id="squad-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="es. Patto della Crostata"
                className="mb-5 mt-1 w-full rounded-[10px] border-[1.5px] border-ink bg-white px-3 py-2.5 font-serif text-lg font-bold outline-none focus:ring-2 focus:ring-gold" data-testid="onboarding-name-input" />
              <EmblemPicker value={emblem} onChange={setEmblem} prefix="onboarding" />
            </div>
            <button className="btn-ink mt-6 w-full text-base" disabled={name.trim().length < 2 || create.isPending} onClick={() => create.mutate()} data-testid="onboarding-create-button">
              Continua <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {step === 2 && squad && (
          <div className="mt-6 animate-rise">
            <h1 className="font-serif text-[34px] font-black leading-tight">Schiera la tua squadra</h1>
            <p className="mt-2 text-muted-ink">11 titolari + 4 riserve entro 500 crediti. Scegli tu, uno per uno, i politici della tua Coalizione dal Rimpasto.</p>
            <p className="mt-2 text-[13px] text-muted-ink" data-testid="onboarding-lock-rule">Appena completi i 15 politici la Coalizione scende subito in campo, già da oggi. Dopo, ogni cambio salvato entro le 23:59 diventa attivo alle 00:00 del giorno dopo.</p>
            <div className="mt-5 card-ink p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-serif text-lg font-bold">{squad.name}</p>
                <span className="pill bg-gold-bg num" data-testid="onboarding-credits">{squad.credits} crediti</span>
              </div>
              <SlotCounter squad={squad} />
            </div>
            {!squad.complete && <button className="btn-ink mt-5 w-full text-base" onClick={() => nav("/app/mercato")} data-testid="onboarding-market-button">Componi dal Rimpasto <ArrowRight className="h-4 w-4" /></button>}
            {me?.role === "admin" && (
              <button className="btn-paper mt-3 w-full" disabled={auto.isPending || !squad.can_edit || squad.complete} onClick={() => auto.mutate(undefined)} data-testid="onboarding-autocomplete-button">
                <Wand2 className="h-4 w-4" /> {auto.isPending ? "Composizione in corso…" : "Auto-completa (solo admin)"}
              </button>
            )}
            {squad.complete && (
              <button className="btn-paper mt-3 w-full" onClick={() => nav("/app")} data-testid="onboarding-go-emiciclo-button">Vai all'Emiciclo <ArrowRight className="h-4 w-4" /></button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
