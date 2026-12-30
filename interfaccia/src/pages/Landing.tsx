import { InstallAppCard } from "@/components/layout/InstallApp";
import { Logo } from "@/components/layout/Logo";
import { Link, Navigate } from "react-router-dom";
import { Show } from "@clerk/react";
import { ArrowRight, ScrollText } from "lucide-react";
import { useBulletin, useGameState, useMe } from "@/lib/hooks";
import { Avatar } from "@/components/game/Avatar";
import { SourcesFooter } from "@/components/layout/AppShell";
import { fmtDay, fmtPts, ptsColor } from "@/lib/format";
import type { BulletinRow } from "@/lib/types";

function SignedInRedirect() {
  const { data: me } = useMe();
  if (!me) return null;
  return <Navigate to={me.has_squad ? "/app" : "/onboarding"} replace />;
}

function BulletinList({ title, rows, unit, testid }: { title: string; rows: BulletinRow[]; unit: "pct" | "pts"; testid: string }) {
  return (
    <div className="card-ink p-4" data-testid={testid}>
      <p className="kicker mb-3">{title}</p>
      {rows.length === 0 && <p className="text-sm text-muted-ink">In attesa del primo consolidamento.</p>}
      <ol className="space-y-2.5">
        {rows.map((r, i) => (
          <li key={r.politician.id} className="flex items-center gap-3">
            <span className="num w-4 text-sm text-muted-ink">{i + 1}</span>
            <Avatar p={r.politician} size={34} showStatus={false} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-[15px] font-bold leading-tight">{r.politician.full_name}</p>
              <p className="truncate text-[11px] text-muted-ink">{r.politician.party_group}</p>
            </div>
            <span className={`num text-sm ${unit === "pts" ? ptsColor(r.value) : r.value >= 90 ? "text-emerald" : r.value < 50 ? "text-coral" : ""}`}>
              {unit === "pct" ? `${r.value.toFixed(0)}%` : fmtPts(r.value)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const TICKER = ["Presenze in Aula", "Fiducia superata +2", "DL varato in CdM +4", "Assenza totale −8", "Capitano x2", "Missioni neutrali", "Voto finale +1", "Senato coefficienti +", "Cambio gruppo −6"];

export default function Landing() {
  const { data: st } = useGameState();
  const { data: b } = useBulletin();
  const today = new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="min-h-dvh overflow-x-hidden bg-paper paper-grain">
      <Show when="signed-in"><SignedInRedirect /></Show>
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-5 lg:px-10 xl:max-w-7xl 2xl:max-w-[1500px] 2xl:px-16">
        <header className="border-b-[1.5px] border-ink pb-3">
          <div className="flex items-center justify-between text-[11px] font-semibold text-muted-ink">
            <span className="capitalize">{today}</span>
            <span className="hidden sm:inline">Edizione {st?.season_name ?? "—"}</span>
            <Link to="/regolamento" className="inline-flex items-center gap-1 underline-offset-2 hover:underline" data-testid="landing-rules-link"><ScrollText className="h-3.5 w-3.5" /> Regolamento</Link>
          </div>
          <h1 className="mt-3 text-center font-serif text-[46px] font-black leading-none tracking-tight sm:text-[72px]" data-testid="landing-masthead">
            <Logo />
          </h1>
          <p className="mt-2 text-center kicker">Il fantagioco della politica italiana · basato sugli Open Data</p>
        </header>
        <div className="rule-double mt-1" />
        <div className="overflow-hidden border-b border-ink py-1.5">
          <div className="flex w-max animate-ticker gap-8 whitespace-nowrap text-[12px] font-bold uppercase tracking-wider">
            {[...TICKER, ...TICKER].map((t, i) => <span key={i}>{t} <span className="text-gold">◆</span></span>)}
          </div>
        </div>

        <section className="mt-8 grid gap-8 lg:grid-cols-[1.15fr_1fr] xl:gap-14 2xl:grid-cols-[1.2fr_1fr]">
          <div className="min-w-0 animate-rise">
            <p className="kicker text-gold">Prima pagina</p>
            <h2 className="mt-2 break-words font-serif text-[34px] font-black leading-[1.05] tracking-tight sm:text-[52px] 2xl:text-[66px]">
              La politica, finalmente, si gioca sui <em className="text-gold not-italic underline decoration-[3px] underline-offset-4">fatti</em>.
            </h2>
            <p className="mt-4 max-w-prose text-[17px] leading-relaxed text-muted-ink">
              Componi la tua Coalizione con 500 crediti: 3 membri del Governo, 5 Deputati, 3 Senatori e 4 riserve, più un Capitano che raddoppia tutto.
              Ogni presenza in Aula, ogni fiducia, ogni decreto varato in Consiglio dei Ministri diventa un punteggio oggettivo, verificabile con un link all'atto ufficiale.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Show when="signed-out">
                <Link to="/sign-up" className="btn-ink text-base" data-testid="landing-signup-button">Crea la tua Coalizione <ArrowRight className="h-4 w-4" /></Link>
                <Link to="/sign-in" className="btn-paper text-base" data-testid="landing-signin-button">Accedi</Link>
              </Show>
              <Show when="signed-in">
                <Link to="/app" className="btn-ink text-base" data-testid="landing-enter-button">Entra nell'Emiciclo <ArrowRight className="h-4 w-4" /></Link>
              </Show>
            </div>
            <InstallAppCard className="mt-6 max-w-md" />
            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                ["1", "Scegli nome e stemma", "15 secondi"],
                ["2", "Schiera 11 titolari + 4 riserve", "cambi ogni giorno entro le 23:59"],
                ["3", "Sfida gli amici", "link WhatsApp in 3 tap"],
              ].map(([n, t, s]) => (
                <div key={n} className="card-ink p-3">
                  <span className="num text-2xl text-gold">{n}</span>
                  <p className="mt-1 text-[13px] font-bold leading-snug">{t}</p>
                  <p className="text-[11px] text-muted-ink">{s}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 card-ink bg-gold-bg p-4" data-testid="landing-stats">
              <p className="kicker">Aggiornamento dati</p>
              <p className="mt-1 text-sm">
                <span className="num">{b?.politicians_count ?? "—"}</span> politici in listone · <span className="num">{b?.squads_count ?? 0}</span> coalizioni ·
                dati Camera, Senato e CdM al <span className="font-bold">{fmtDay(st?.last_sync_date)}</span>
              </p>
            </div>
          </div>

          <aside className="min-w-0 space-y-4">
            <div className="flex items-baseline justify-between border-b-[1.5px] border-ink pb-1">
              <h3 className="font-serif text-2xl font-black">Bollettino ufficiale</h3>
              <span className="text-[11px] font-semibold text-muted-ink">{b?.gw_label ?? ""}</span>
            </div>
            <BulletinList title="Top 5 Stakanovisti in Aula" rows={b?.stakanovisti ?? []} unit="pct" testid="bulletin-stakanovisti" />
            <BulletinList title="Top 5 Assenteisti" rows={b?.assenteisti ?? []} unit="pct" testid="bulletin-assenteisti" />
            <BulletinList title="Migliori punteggi della settimana" rows={b?.top_scorers ?? []} unit="pts" testid="bulletin-top-scorers" />
          </aside>
        </section>
        <SourcesFooter />
      </div>
    </div>
  );
}
