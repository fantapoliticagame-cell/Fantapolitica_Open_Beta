import { Link } from "react-router-dom";
import { Logo } from "@/components/layout/Logo";
import { useRules } from "@/lib/hooks";
import { SourcesFooter } from "@/components/layout/AppShell";

function Cell({ v }: { v: number | null }) {
  if (v === null || v === undefined) return <span className="text-muted-ink">—</span>;
  return <span className={`num ${v > 0 ? "text-emerald" : "text-coral"}`}>{v > 0 ? `+${v}` : v}</span>;
}

export default function Regolamento() {
  const { data: r } = useRules();
  return (
    <div className="min-h-dvh bg-paper paper-grain">
      <div className="mx-auto max-w-3xl px-5 py-6">
        <Link to="/" className="font-serif text-2xl font-black" data-testid="rules-home-link"><Logo /></Link>
        <div className="rule-double mt-2" />
        <p className="kicker mt-5">Regolamento ufficiale · Anno 1</p>
        <h1 className="font-serif text-[38px] font-black leading-tight">Come si fanno i punti</h1>
        <p className="mt-2 text-muted-ink">100% deterministico: ogni punto deriva da dati pubblici di Camera, Senato e Governo, con link all'atto ufficiale. Al Senato i coefficienti sono più alti per compensare il minor numero di voti elettronici nominali.</p>

        {r && (
          <>
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="rules-squad-structure">
              {[["Budget", `${r.budget} crediti`], ["Titolari", "3 Gov · 5 Dep · 3 Sen"], ["Riserve", "1 Gov · 2 Dep · 1 Sen"], ["Capitano", `x${r.captain_multiplier} punti e malus`]].map(([k, v]) => (
                <div key={k} className="card-ink p-3"><p className="kicker !text-[9px]">{k}</p><p className="text-sm font-bold leading-snug">{v}</p></div>
              ))}
            </div>
            <div className="mt-5 card-ink overflow-x-auto" data-testid="rules-scoring-table">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-ink text-paper">
                  <tr className="text-left text-[10px] uppercase tracking-wider">
                    <th className="px-3 py-2">Azione (fonte Open Data)</th><th className="px-2 py-2 text-center">Camera</th><th className="px-2 py-2 text-center">Senato</th><th className="px-2 py-2 text-center">Governo</th>
                  </tr>
                </thead>
                <tbody>
                  {r.scoring.map((s) => (
                    <tr key={s.key} className="border-b border-rule last:border-0">
                      <td className="px-3 py-2.5">
                        <span className="font-semibold">{s.label}</span>
                        {!s.automated && <span className="pill ml-2 bg-paper-toned !text-[9px]">in arrivo</span>}
                        {s.cap_note && <span className="block text-[11px] text-muted-ink">{s.cap_note}</span>}
                        {s.gov_note && <span className="block text-[11px] text-muted-ink">Governo: {s.gov_note}</span>}
                      </td>
                      <td className="px-2 text-center"><Cell v={s.CAMERA} /></td>
                      <td className="px-2 text-center"><Cell v={s.SENATO} /></td>
                      <td className="px-2 text-center"><Cell v={s.GOVERNO} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="mt-6 space-y-3 text-[15px] leading-relaxed">
          <h2 className="font-serif text-2xl font-black">Budget e quotazioni</h2>
          <div className="card-ink space-y-2 p-4" data-testid="regolamento-economy">
            <p>Ogni Coalizione ha <b>500 crediti</b> per 15 politici. Le quotazioni vanno da <b>15 a 85 crediti</b> e si aggiornano ogni domenica alle 20:00 (massimo ±6 crediti a settimana), in base a ruolo e rendimento.</p>
            <ul className="list-disc space-y-1 pl-5 text-[14px]" data-testid="regolamento-price-tiers">
              <li><b>Top · 65–85:</b> Presidente del Consiglio, Vicepremier, Ministri di Economia, Interno, Esteri, Giustizia, Difesa e Infrastrutture, leader nazionali di partito.</li>
              <li><b>Alta · 45–60:</b> gli altri Ministri e i Capigruppo parlamentari di Camera e Senato.</li>
              <li><b>Media · 28–42:</b> Viceministri, Sottosegretari e gli “stakanovisti”, cioè il 35% più presente in Aula di ogni Camera.</li>
              <li><b>Economica · 15–26:</b> tutti gli altri parlamentari, ordinati per presenze.</li>
            </ul>
            <p className="font-semibold" data-testid="regolamento-balance-note">Con 500 crediti non si può schierare una squadra di soli big o Capigruppo. La chiave per vincere è affiancare 2–3 big a parlamentari economici ma sempre presenti in Aula: controlla lo storico di ottobre e novembre nelle schede.</p>
          </div>
          <h2 className="font-serif text-2xl font-black">La formazione e il blocco giornaliero</h2>
          <div className="card-ink space-y-2 bg-gold-bg p-4" data-testid="regolamento-lock-rule">
            <p><b>Ogni giorno, fino alle 23:59</b> (ora italiana), puoi modificare liberamente la Coalizione: acquisti e cessioni nel Rimpasto entro i 500 crediti, scambi titolare/riserva, ordine delle riserve e Capitano. Non ci sono limiti di cambi.</p>
            <p><b>Sostituzione immediata:</b> svincoli un politico e metti subito al suo posto un altro dello stesso ruolo (il budget include il rimborso dello svincolato). Il nuovo entra subito nella tua Coalizione, ma <b>fa punti solo per le attività dalle 00:00 in poi</b>; chi esce continua a fare punti fino alle 23:59. Lo stesso vale per Capitano, scambi titolare/riserva e ordine delle riserve: si vedono subito e contano dalle 00:00. I crediti si scalano (o rientrano) subito anche per i cambi in attesa, e fino alle 23:59 puoi annullare ogni cambio recuperando i crediti.</p>
            <p><b>Primo accesso:</b> quando componi per la prima volta i 15 politici, la Coalizione scende in campo subito, già dal giorno stesso. <b>Slot vuoti:</b> se cedi un politico senza sostituirlo, dal giorno dopo quello slot vale 0 punti.</p>
            <p><b>Punti del giorno:</b> gli eventi del giorno D (pubblicati alle 08:00 del giorno D+1) valgono solo per la formazione attiva alle 00:00 del giorno D. <b>Ordine delle riserve:</b> se due riserve hanno lo stesso ruolo, entra per prima quella indicata prima.</p>
          </div>
          <h2 className="font-serif text-2xl font-black">Il calendario della settimana</h2>
          <p><b>Ogni giorno 23:59</b> — chiusura delle modifiche per il giorno dopo. <b>Ogni giorno 00:00</b> — i cambi in attesa diventano la formazione attiva. <b>Ogni mattina 08:00</b> — aggiornamento con votazioni, missioni e atti del giorno prima; se un titolare quel giorno è fermo a 0,00 pt senza sedute (missione integrale o nessuna seduta), subentra la prima riserva attiva dello stesso ruolo, giorno per giorno. <b>Domenica 20:00</b> — consolidamento: il bonus/malus presenze settimanale viene ripartito in proporzione ai giorni in cui il politico è stato tuo titolare (x2 nei giorni da Capitano), poi nuove quotazioni.</p>
          <p><b>Missioni neutrali:</b> le votazioni in cui un parlamentare è ufficialmente in missione sono escluse dal calcolo presenze. <b>Isolamento del Governo:</b> i membri dell'Esecutivo sono valutati solo su Consiglio dei Ministri, fiducie incassate e atti varati.</p>
          <p data-testid="regolamento-leagues-note"><b>Lega Nazionale (Listone):</b> cambi illimitati ogni giorno, attivi dalle 00:00; più Coalizioni possono avere gli stessi politici. <b>Leghe private ad asta:</b> i giocatori <b>non hanno mai gli stessi politici</b> — ogni politico appartiene in esclusiva a una sola Coalizione della lega, per questo si assegna con l'Asta a buste chiuse (va al miglior offerente allo scadere del turno). Anche nelle leghe ad asta la rosa completa scende in campo subito e ogni cambio successivo vale dalle 00:00 del giorno dopo.</p>
          <p className="text-muted-ink text-sm" data-testid="regolamento-fonti-note">Emendamenti, OdG, relatori e leggi definitive arrivano ogni notte dalle votazioni ufficiali di Camera e Senato: contano solo quando la fonte indica il nome del parlamentare. Se un nome può riferirsi a più persone, il punto non viene assegnato. Il Question Time non è pubblicato negli Open Data: per i ministri contano le Comunicazioni del Governo in Aula al Senato.</p>
        </div>
        <SourcesFooter />
      </div>
    </div>
  );
}
