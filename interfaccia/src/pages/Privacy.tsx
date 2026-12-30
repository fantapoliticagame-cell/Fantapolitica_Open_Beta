import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { SourcesFooter } from "@/components/layout/AppShell";
import { LEGAL } from "@/lib/legal";

/** Informativa privacy (GDPR artt. 13-14) + note legali. Editable in one place; to be reviewed by a lawyer before the official season. */
const UPDATED = "30 novembre 2026";

const SECTIONS: { id: string; title: string; body: React.ReactNode }[] = [
  {
    id: "titolare",
    title: "1. Titolare del trattamento",
    body: (
      <>
        <p>Titolare: <b data-testid="privacy-owner">{LEGAL.owner ?? "il gestore di FantaPolitica (dati identificativi in fase di pubblicazione, prima dell'avvio della stagione ufficiale)"}</b>.</p>
        <p className="mt-1">Per ogni richiesta privacy e per le rettifiche dei dati dei politici: <a href={`mailto:${LEGAL.privacyEmail}`} className="font-semibold underline" data-testid="privacy-contact-email">{LEGAL.privacyEmail}</a>, oppure il <Link to="/rettifica" className="font-semibold underline" data-testid="privacy-rettifica-link">modulo di rettifica</Link>. Notifiche e riepilogo email si gestiscono in autonomia dal Profilo.</p>
      </>
    ),
  },
  {
    id: "dati",
    title: "2. Quali dati trattiamo",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li><b>Account</b>: indirizzo email e, se usi Google, nome e immagine del profilo, gestiti dal servizio di autenticazione. Non usiamo password: accedi con Google o con un link via email.</li>
        <li><b>Dati di gioco</b>: nome e stemma della Coalizione, scelte di Rimpasto, offerte d'asta, leghe e punteggi.</li>
        <li><b>Notifiche push</b> (solo se le attivi): un identificativo tecnico del dispositivo fornito dal browser. Le notifiche non contengono mai le tue offerte.</li>
        <li><b>Preferenze</b>: quali avvisi ricevere e se vuoi il riepilogo email.</li>
        <li><b>Segnalazioni di errore</b>: il testo della segnalazione; per il modulo pubblico anche nome, email e ruolo, usati solo per rispondere. Per limitare gli abusi conserviamo per 2 giorni un'impronta anonima della connessione (mai l'indirizzo IP in chiaro).</li>
      </ul>
    ),
  },
  {
    id: "finalita",
    title: "3. Perché e su quale base giuridica",
    body: (
      <ul className="list-disc space-y-1 pl-5">
        <li>Far funzionare il gioco, le classifiche e le leghe: esecuzione del servizio che richiedi (art. 6.1.b GDPR).</li>
        <li>Riepilogo settimanale via email sui <i>tuoi</i> punteggi: legittimo interesse a informarti sul servizio che usi (art. 6.1.f), con disiscrizione in un tap da ogni email o dal Profilo. Non contiene pubblicità.</li>
        <li>Notifiche push: tuo consenso (art. 6.1.a), dato attivandole e revocabile in ogni momento dal Profilo o dalle impostazioni del telefono.</li>
        <li>Sicurezza e prevenzione degli abusi: legittimo interesse (art. 6.1.f).</li>
      </ul>
    ),
  },
  {
    id: "no",
    title: "4. Cosa non facciamo",
    body: <>Nessuna pubblicità, nessuna profilazione politica degli utenti, nessuna vendita o cessione di dati, nessun cookie di tracciamento o di terze parti per marketing. Scegliere un politico in squadra è una scelta di gioco e non rappresenta l'orientamento politico dell'utente: non la usiamo per altri scopi.</>,
  },
  {
    id: "fornitori",
    title: "5. Fornitori e trasferimenti",
    body: <>Ci appoggiamo a fornitori nominati responsabili del trattamento: hosting dell'applicazione (Emergent), autenticazione (Clerk), invio email (Resend) e i servizi push del tuo browser (Google, Apple, Mozilla). Alcuni hanno sede negli Stati Uniti: i trasferimenti avvengono sulla base del Data Privacy Framework UE-USA o delle Clausole Contrattuali Standard della Commissione europea.</>,
  },
  {
    id: "conservazione",
    title: "6. Per quanto tempo",
    body: <>I dati di account e di gioco restano finché mantieni l'account. I dispositivi push vengono disattivati quando revochi il permesso o il browser li fa scadere. I registri tecnici degli invii sono conservati per il tempo necessario a evitare doppioni e a gestire eventuali contestazioni. Nome ed email lasciati nel modulo di rettifica vengono cancellati 12 mesi dopo la chiusura della richiesta. Ogni domenica salviamo una copia di sicurezza dei dati di gioco (Coalizioni, leghe, formazioni e punteggi, identificati solo dal codice anonimo dell'account, senza email): ogni copia viene cancellata dopo 90 giorni, quindi anche i dati di un account eliminato spariscono dai backup entro quel termine.</>,
  },
  {
    id: "diritti",
    title: "7. I tuoi diritti",
    body: <>Puoi chiedere accesso, rettifica, cancellazione, limitazione, portabilità e opporti al trattamento (artt. 15-22 GDPR), e revocare il consenso alle notifiche in ogni momento. Dal Profilo puoi scaricare subito tutti i tuoi dati in un file ed eliminare l'account in autonomia: cancelliamo email, nome, preferenze e accesso, e le tue Coalizioni restano in classifica solo come «Coalizione ritirata», senza dati che ti identifichino. Hai diritto di proporre reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).</>,
  },
  {
    id: "politici",
    title: "8. Dati dei parlamentari e dei membri del Governo",
    body: <>Il gioco usa solo informazioni pubbliche sull'attività istituzionale (presenze, votazioni, atti del Consiglio dei Ministri) pubblicate come Open Data da Camera dei Deputati, Senato della Repubblica e Governo, sempre con il link all'atto ufficiale. I dati riguardano esclusivamente il ruolo pubblico, sono trattati per finalità di divulgazione civica e non comprendono informazioni sulla vita privata. I punteggi derivano da regole automatiche pubblicate nel Regolamento e non esprimono giudizi sulle persone. Per segnalare un errore o chiedere una rettifica usa il <Link to="/rettifica" className="underline">modulo di rettifica</Link>, il pulsante «Segnala» nella scheda di ogni politico, oppure scrivi al contatto indicato al punto 1: verifichiamo sulla fonte ufficiale e, se il dato è errato, lo correggiamo.</>,
  },
  {
    id: "ritratti",
    title: "9. Ritratti stilizzati",
    body: <>I ritratti a fumetto sono elaborazioni grafiche automatiche, uguali per tutti nello stile, di fotografie pubblicate su Wikimedia Commons con licenze che consentono opere derivate (CC0, pubblico dominio, CC BY, CC BY-SA); foto di agenzie o con licenze «non commerciale» o «non opere derivate» non vengono mai usate. Ogni ritratto riporta nella scheda autore, licenza e link alla foto originale; quelli derivati da foto CC BY-SA sono distribuiti con la stessa licenza. L'immagine di chi ricopre una carica pubblica è riprodotta solo in collegamento con l'attività istituzionale (art. 97 L. 633/1941), con uno stile non offensivo e senza alterazioni denigratorie. Chi è ritratto può chiederne la rimozione tramite il <Link to="/rettifica" className="underline">modulo di rettifica</Link>: il ritratto viene nascosto e sostituito dalle iniziali. Se non esiste una foto libera, usiamo le iniziali.</>,
  },
  {
    id: "legale",
    title: "10. Note legali",
    body: <>FantaPolitica è un gioco gratuito di abilità statistica e divulgazione civica: nessun pagamento per partecipare, nessuna scommessa, nessun premio in denaro o di valore. Non è affiliato né approvato da Camera dei Deputati, Senato della Repubblica o Presidenza del Consiglio dei Ministri. Nomi e dati delle istituzioni sono usati solo per citare la fonte. I contenuti che gli utenti creano (nomi delle Coalizioni e delle leghe) devono essere rispettosi: nomi offensivi o diffamatori possono essere modificati o rimossi dal gestore.</>,
  },
];

export default function Privacy() {
  return (
    <div className="min-h-dvh bg-paper paper-grain">
      <div className="mx-auto max-w-2xl px-5 py-6">
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-ink transition-colors duration-150 hover:text-ink" data-testid="privacy-back-link"><ArrowLeft className="h-4 w-4" /> FantaPolitica</Link>
        <p className="kicker mt-6 text-gold">Privacy e note legali</p>
        <h1 className="mt-1 font-serif text-[34px] font-black leading-tight" data-testid="privacy-title">Informativa privacy</h1>
        <p className="mt-2 text-sm text-muted-ink">Ultimo aggiornamento: {UPDATED}. Scritta in chiaro: cosa raccogliamo, perché, e come scegli tu.</p>
        <div className="mt-6 space-y-5">
          {SECTIONS.map((s) => (
            <section key={s.id} className="card-ink p-4" data-testid={`privacy-section-${s.id}`}>
              <h2 className="font-serif text-lg font-bold">{s.title}</h2>
              <div className="mt-2 text-[14px] leading-relaxed text-ink/85">{s.body}</div>
            </section>
          ))}
        </div>
        <SourcesFooter />
      </div>
    </div>
  );
}
