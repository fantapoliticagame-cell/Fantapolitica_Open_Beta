import { NavLink, Link } from "react-router-dom";
import { Logo } from "@/components/layout/Logo";
import { useCallback, useState } from "react";
import { Landmark, ShoppingBag, Trophy, UserRound, Loader2, Shield, BookOpen, Scale, Search, Star, Newspaper } from "lucide-react";
import { QuickSearch, useSlashShortcut } from "@/components/game/QuickSearch";
import { Kbd } from "@/components/game/Kbd";
import { useGameState, useMe } from "@/lib/hooks";
import { useCountdown } from "@/components/game/AuctionPanel";
import { fmtDay } from "@/lib/format";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/app", label: "Emiciclo", icon: Landmark, end: true },
  { to: "/app/bollettino", label: "Bollettino", icon: Newspaper },
  { to: "/app/mercato", label: "Rimpasto", icon: ShoppingBag },
  { to: "/app/leghe", label: "Leghe", icon: Trophy },
  { to: "/app/profilo", label: "Profilo", icon: UserRound },
];

export function GameClock() {
  const { data: st } = useGameState();
  const left = useCountdown(st?.lock_at ?? null); // daily lock 23:59 Europe/Rome (server-anchored)
  if (!st) return null;
  return (
    <div className="flex items-center gap-2 text-[11px] font-semibold text-muted-ink" data-testid="game-clock">
      <span className="pill shrink-0 whitespace-nowrap border-emerald bg-emerald/10 text-emerald" data-testid="market-status-pill">Modifiche aperte</span>
      <span className="num truncate">{st.gw_label}</span>
      <span className="num shrink-0" data-testid="market-countdown">
        {left === "scaduta" ? "· attivazione alle 00:00" : `· blocco 23:59 tra ${left}`}
      </span>
      {st.job?.running && <Loader2 className="h-3.5 w-3.5 animate-spin text-gold" aria-label="Aggiornamento in corso" />}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data: st } = useGameState();
  const { data: me } = useMe();
  const [searching, setSearching] = useState(false);
  const openSearch = useCallback(() => setSearching(true), []);
  useSlashShortcut(openSearch);
  return (
    <div className="min-h-dvh bg-paper paper-grain lg:flex">
      <SideNav isAdmin={me?.role === "admin"} lastSync={st?.last_sync_date} onSearch={openSearch} />
      <QuickSearch open={searching} onOpenChange={setSearching} />
      <div className="mx-auto flex min-h-dvh max-w-md flex-col border-x-[1.5px] border-ink/10 bg-paper lg:mx-0 lg:max-w-none lg:flex-1 lg:border-x-0 lg:bg-transparent">
        <header className="sticky top-0 z-40 border-b-[1.5px] border-ink bg-paper/95 px-4 pb-2 pt-3 backdrop-blur-md lg:px-10 lg:py-3.5">
          <div className="flex items-center justify-between lg:hidden">
            <Link to="/app" className="font-serif text-[22px] font-black tracking-tight" data-testid="app-logo">
              <Logo />
            </Link>
            <div className="flex items-center gap-2">
              {me?.role === "admin" && (
                <Link to="/admin" className="pill bg-ink text-paper" data-testid="admin-link">
                  <Shield className="h-3 w-3" /> Admin
                </Link>
              )}
              <span className="text-[11px] font-semibold text-muted-ink" data-testid="game-date">Dati al {fmtDay(st?.last_sync_date)}</span>
            </div>
          </div>
          <div className="mt-1.5 lg:mx-auto lg:mt-0 lg:flex lg:max-w-[1180px] lg:items-center lg:justify-between">
            <GameClock />
            <span className="hidden text-[12px] font-semibold text-muted-ink lg:inline" data-testid="game-date-desktop">Open Data aggiornati al {fmtDay(st?.last_sync_date)}</span>
          </div>
        </header>
        {st?.is_preseason && (
          <div className="border-b border-ink bg-gold-bg px-4 py-1.5 text-[11px] font-semibold text-[#0D3F86] lg:px-10 lg:text-center lg:text-[12px]" data-testid="preseason-banner">
            Beta · Lega Nazionale dall’1 al 31 dicembre 2026 con i dati reali di Camera, Senato e Governo · la competizione ufficiale parte dopo le elezioni 2027
          </div>
        )}
        <main className="flex-1 px-4 pb-28 pt-4 lg:px-10 lg:pb-14 lg:pt-8">
          <div className="lg:mx-auto lg:max-w-[1180px]">{children}</div>
        </main>
        <nav className="fixed bottom-0 left-0 right-0 z-50 mx-auto flex max-w-md items-center justify-around border-t-[1.5px] border-ink bg-paper/95 px-2 py-1.5 backdrop-blur-md lg:hidden" data-testid="bottom-nav">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              data-testid={`nav-${t.label.toLowerCase()}`}
              className={({ isActive }) =>
                cn(
                  "flex min-h-[48px] min-w-[68px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-2 text-[11px] font-bold transition-colors duration-150",
                  isActive ? "bg-ink text-paper" : "text-muted-ink hover:text-ink",
                )
              }
            >
              <t.icon className="h-5 w-5" />
              {t.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}

/** Desktop-only left rail: brand, main sections, Regia shortcut and sources. */
function SideNav({ isAdmin, lastSync, onSearch }: { isAdmin: boolean; lastSync?: string | null; onSearch: () => void }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col border-r-[1.5px] border-ink bg-paper px-5 py-7 lg:flex" data-testid="side-nav">
      <Link to="/app" className="font-serif text-[30px] font-black leading-none tracking-tight" data-testid="side-nav-logo">
        <Logo />
      </Link>
      <p className="kicker mt-2 !text-[9px] leading-relaxed">Il fantagioco della politica italiana</p>
      <div className="mt-5 h-[3px] bg-ink" />
      <button onClick={onSearch} className="mt-5 flex w-full items-center gap-2.5 rounded-[12px] border-[1.5px] border-ink bg-white px-3 py-2.5 text-left text-[13px] text-muted-ink transition-[box-shadow,transform] duration-150 hover:-translate-y-px hover:shadow-[3px_3px_0_0_var(--color-ink)]" data-testid="side-nav-search-button">
        <Search className="h-4 w-4" /> <span className="flex-1">Cerca un politico</span> <Kbd>/</Kbd>
      </button>
      <nav className="mt-4 space-y-1.5">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            data-testid={`side-nav-${t.label.toLowerCase()}`}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 rounded-[12px] border-[1.5px] px-3.5 py-2.5 text-[15px] font-bold transition-[background-color,color,border-color,transform] duration-150 active:translate-y-px",
                isActive ? "border-ink bg-ink text-paper shadow-[3px_3px_0_0_var(--color-gold)]" : "border-transparent text-muted-ink hover:border-ink hover:text-ink",
              )
            }
          >
            <t.icon className="h-5 w-5 transition-transform duration-150 group-hover:-rotate-6" />
            {t.label}
          </NavLink>
        ))}
        <NavLink to="/app/osservati" data-testid="side-nav-osservati"
          className={({ isActive }) => cn("group flex items-center gap-3 rounded-[12px] border-[1.5px] px-3.5 py-2.5 text-[15px] font-bold transition-[background-color,color,border-color,transform] duration-150 active:translate-y-px",
            isActive ? "border-ink bg-ink text-paper shadow-[3px_3px_0_0_var(--color-gold)]" : "border-transparent text-muted-ink hover:border-ink hover:text-ink")}>
          <Star className="h-5 w-5 transition-transform duration-150 group-hover:-rotate-6" /> Osservati
        </NavLink>
        <NavLink to="/app/confronta" data-testid="side-nav-confronta"
          className={({ isActive }) => cn("group flex items-center gap-3 rounded-[12px] border-[1.5px] px-3.5 py-2.5 text-[15px] font-bold transition-[background-color,color,border-color,transform] duration-150 active:translate-y-px",
            isActive ? "border-ink bg-ink text-paper shadow-[3px_3px_0_0_var(--color-gold)]" : "border-transparent text-muted-ink hover:border-ink hover:text-ink")}>
          <Scale className="h-5 w-5 transition-transform duration-150 group-hover:-rotate-6" /> Confronto
        </NavLink>
        <NavLink to="/regolamento" data-testid="side-nav-regolamento"
          className="flex items-center gap-3 rounded-[12px] border-[1.5px] border-transparent px-3.5 py-2.5 text-[15px] font-bold text-muted-ink transition-[color,border-color] duration-150 hover:border-ink hover:text-ink">
          <BookOpen className="h-5 w-5" /> Regolamento
        </NavLink>
      </nav>
      {isAdmin && (
        <Link to="/admin" className="on-dark mt-4 flex items-center gap-2 rounded-[12px] bg-ink px-3.5 py-2.5 text-[14px] font-bold text-paper transition-transform duration-150 hover:-translate-y-px" data-testid="side-nav-admin">
          <Shield className="h-4 w-4 text-gold" /> Console di Regia
        </Link>
      )}
      <div className="mt-auto space-y-2 border-t border-rule pt-4 text-[11px] leading-relaxed text-muted-ink">
        <p>Dati al <b className="text-ink">{fmtDay(lastSync)}</b> da dati.camera.it, dati.senato.it e governo.it.</p>
        <p>Gioco gratuito · nessuna scommessa · <Link className="underline" to="/privacy" data-testid="side-nav-privacy">Privacy</Link></p>
      </div>
    </aside>
  );
}

export function SourcesFooter() {
  return (
    <p className="mt-8 text-center text-[11px] leading-relaxed text-muted-ink" data-testid="sources-footer">
      Fonti ufficiali: <a className="underline" href="https://dati.camera.it" target="_blank" rel="noreferrer">dati.camera.it</a> ·{" "}
      <a className="underline" href="https://dati.senato.it" target="_blank" rel="noreferrer">dati.senato.it</a> ·{" "}
      <a className="underline" href="https://www.governo.it" target="_blank" rel="noreferrer">governo.it</a>
      {" "}· <Link className="underline" to="/privacy" data-testid="footer-privacy-link">Privacy e note legali</Link>
      <br />Gioco gratuito di abilità statistica e divulgazione civica. Nessun denaro in ingresso né premi. La scelta dei politici non rappresenta l'orientamento politico dell'utente.
    </p>
  );
}
