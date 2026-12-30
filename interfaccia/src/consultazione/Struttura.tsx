import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Logo } from "@/components/layout/Logo";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const VOCI: [string, string][] = [["/", "Home"], ["/senatori", "Classifica"], ["/sedute", "Sedute"], ["/deputati", "Deputati"], ["/punteggi", "Punteggi"]];

export function Struttura() {
  const { pathname } = useLocation();
  useEffect(() => window.scrollTo(0, 0), [pathname]);
  return (
    <div className="flex min-h-dvh flex-col bg-paper paper-grain">
      <p className="bg-ink px-4 py-2 text-center text-[13px] font-semibold text-paper">
        Versione di prova: si consulta, non si gioca ancora. <Link to="/punteggi" className="underline underline-offset-2">I punteggi non sono definitivi</Link>
      </p>
      <header className="border-b-[1.5px] border-ink bg-paper">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 pt-3 sm:flex-row sm:items-end sm:justify-between">
          <Link to="/" className="text-[28px] leading-none sm:pb-3"><Logo /></Link>
          <nav aria-label="Sezioni" className="-mx-2 flex justify-between overflow-x-auto sm:mx-0">
            {VOCI.map(([to, nome]) => (
              <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => cn("shrink-0 border-b-[3px] px-2 py-2.5 text-sm font-bold sm:px-3", isActive ? "border-politica" : "border-transparent text-muted-ink hover:text-ink")}>
                {nome}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-7"><Outlet /></main>
      <footer className="border-t border-rule px-4 py-6 text-center text-[13px] leading-relaxed text-muted-ink">
        Dati: <a className="underline" href="https://dati.senato.it" target="_blank" rel="noreferrer">Senato della Repubblica</a> (CC BY 3.0) e{" "}
        <a className="underline" href="https://dati.camera.it" target="_blank" rel="noreferrer">Camera dei deputati</a> (CC BY-SA 4.0), rielaborati.
        <br />Progetto indipendente, non collegato a Camera, Senato o partiti.
      </footer>
    </div>
  );
}

export function Tondo({ p, size = 40 }: { p: { nome: string; cognome: string }; size?: number }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] border-ink bg-white font-serif font-extrabold"
      style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(p.nome, p.cognome)}
    </span>
  );
}

export function Titolo({ children, sotto }: { children: React.ReactNode; sotto?: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h1 className="font-serif text-[32px] font-black leading-tight sm:text-[40px]">{children}</h1>
      {sotto && <p className="mt-1 max-w-prose text-[15px] text-muted-ink">{sotto}</p>}
    </div>
  );
}

export function Attesa({ errore }: { errore: boolean }) {
  return <p className="py-16 text-center text-muted-ink" role="status">{errore ? "Non riesco a caricare i dati. Riprova tra qualche minuto." : "Caricamento…"}</p>;
}
