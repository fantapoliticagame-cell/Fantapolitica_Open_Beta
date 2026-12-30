import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { BookOpen, CalendarClock, ChevronDown, Landmark, Scale, Sparkles, Tv } from "lucide-react";

/** Static strategy guide for the December beta (no API, no data: pure information). */
const TIPS = [
  {
    key: "volti-tv",
    icon: Tv,
    title: "Non comprare solo i “volti da TV”",
    body: (
      <>
        I big della politica costano tanto, ma non sempre sono in Aula. Apri le schede dei politici: lo storico di ottobre e novembre mostra
        presenze, voti e atti settimana per settimana. Premia chi ha <b>presenze costanti</b>: un parlamentare poco noto ma sempre presente
        spesso rende più di un leader spesso assente. Con <b>500 crediti</b> una squadra di soli big o Capigruppo non è possibile: punta su{" "}
        <b>2–3 big</b> e completa con parlamentari economici (15–26 crediti) ma molto presenti in Aula.
      </>
    ),
  },
  {
    key: "bilancia",
    icon: Scale,
    title: "Bilancia Governo, Camera, Senato e Panchina",
    body: (
      <>
        I <b>membri del Governo</b> fanno punti con i provvedimenti varati in Consiglio dei Ministri e con le fiducie. La <b>Camera</b> vota
        elettronicamente più spesso del Senato, quindi le presenze dei deputati si muovono di più. La <b>riserva</b> entra solo se il titolare
        chiude la settimana a 0,00 punti per missione o perché non ci sono state sedute: un titolare con un malus non viene sostituito. Il{" "}
        <b>Capitano</b> raddoppia sia i bonus sia i malus: sceglilo tra i più affidabili.
      </>
    ),
  },
  {
    key: "beta",
    icon: Sparkles,
    title: "Speciale Beta di dicembre",
    body: (
      <>
        Dicembre è il mese della <b>Legge di Bilancio</b>: contano presenze, voti in Aula e in CdM, fiducie e cambi di gruppo, e il voto finale
        sul Bilancio vale di più. Sono già attive anche le voci nuove: <b>emendamenti e OdG approvati</b>, <b>relatori</b>,{" "}
        <b>leggi approvate in via definitiva</b> e <b>Comunicazioni del Governo in Aula</b> (il Question Time non è pubblicato negli Open Data).
        Valgono solo quando la fonte ufficiale indica il nome del politico. La classifica della Lega Nazionale conta dall’1 al 31 dicembre.
      </>
    ),
  },
  {
    key: "calendario",
    icon: CalendarClock,
    title: "Calendario e Rimpasto",
    body: (
      <>
        Il <b>Rimpasto è sempre aperto</b> e i cambi sono illimitati: ogni modifica salvata <b>entro le 23:59</b> diventa attiva{" "}
        <b>alle 00:00 del giorno dopo</b>, mentre la formazione di oggi continua a fare punti. Controlla il calendario dei lavori d'Aula e
        schiera la sera prima chi voterà domani. I punteggi si aggiornano <b>ogni mattina alle 08:00</b>; il bonus presenze della domenica
        va ai tuoi titolari in proporzione ai giorni in cui li hai schierati.
      </>
    ),
  },
] as const;

export function StrategyTips({ compact = false }: { compact?: boolean }) {
  return (
    <ol className={compact ? "space-y-3" : "space-y-4"} data-testid="strategy-tips">
      {TIPS.map((t, i) => (
        <li key={t.key} className={compact ? "flex gap-3" : "card-ink flex gap-3 p-4"} data-testid={`strategy-tip-${t.key}`}>
          <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-ink bg-paper text-[13px]">{i + 1}</span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-serif text-[17px] font-bold leading-tight"><t.icon className="h-4 w-4 shrink-0 text-gold" /> {t.title}</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-muted-ink">{t.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const CLOSED_KEY = "fp-strategy-guide-closed";

/** Collapsible box for the Rimpasto page: open on the first visit, closed by default once the player closes it. */
export function StrategyGuideBox() {
  const [open, setOpen] = useState(() => localStorage.getItem(CLOSED_KEY) !== "1");
  const toggle = () => {
    if (open) localStorage.setItem(CLOSED_KEY, "1");
    setOpen(!open);
  };
  return (
    <section className="card-ink bg-paper p-0" data-testid="strategy-guide-box">
      <button className="flex w-full items-center gap-2 p-3 text-left" onClick={toggle} aria-expanded={open} data-testid="strategy-guide-toggle">
        <BookOpen className="h-4 w-4 shrink-0 text-gold" />
        <span className="flex-1 font-serif text-[15px] font-bold leading-snug">Prima volta su FantaPolitica? Leggi i 4 consigli strategici</span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden" data-testid="strategy-guide-content">
            <div className="border-t border-rule px-3 pb-3 pt-3">
              <StrategyTips compact />
              <Link to="/app/guida" className="mt-3 inline-block text-[12px] font-semibold underline underline-offset-2" data-testid="strategy-guide-full-link">Apri il Vademecum Strategico completo</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** Small entry card (Profilo) / inline link (Bollettino) to the full guide. */
export function StrategyGuideLink({ variant }: { variant: "card" | "inline" }) {
  if (variant === "inline")
    return (
      <Link to="/app/guida" className="inline-flex items-center gap-1 text-[12px] font-semibold text-muted-ink underline underline-offset-2 transition-colors hover:text-ink" data-testid="bollettino-guide-link">
        <BookOpen className="h-3.5 w-3.5" /> Nuovo in gioco? Leggi il Vademecum Strategico
      </Link>
    );
  return (
    <Link to="/app/guida" className="card-ink card-ink-hover flex items-center gap-3 p-4" data-testid="profile-vademecum-link">
      <Landmark className="h-6 w-6 shrink-0 text-gold" />
      <div className="flex-1">
        <p className="font-serif text-lg font-bold">Vademecum Strategico</p>
        <p className="text-[12px] text-muted-ink">I 4 consigli per impostare la Coalizione nella Beta di dicembre.</p>
      </div>
    </Link>
  );
}
