import { Fragment, type ReactNode } from "react";
import Header from "@/components/Header";

export const PRIVACY_UPDATED = "30 dicembre 2026";
const CONTACT = "francesco.bondi02@gmail.com";

type Section = { id: string; title: string; body: ReactNode };

const SECTIONS: Section[] = [
  {
    id: "titolare",
    title: "1. Chi tratta i tuoi dati",
    body: (
      <>
        <p>Il titolare del trattamento è <strong>Francesco Bondi</strong>, Ravenna (RA), Italia, che gestisce BECCA come progetto personale e gratuito, senza scopo di lucro.</p>
        <p>Per qualsiasi richiesta sui tuoi dati puoi scrivere a <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. Non è stato nominato un Responsabile della protezione dei dati (DPO), perché non è richiesto.</p>
      </>
    ),
  },
  {
    id: "dati",
    title: "2. Quali dati raccogliamo",
    body: (
      <>
        <p><strong>Dati dell'account</strong>, che ci dai tu o che riceviamo da Google se scegli di accedere con Google:</p>
        <ul>
          <li>nome utente (visibile agli altri giocatori), indirizzo email, password (conservata solo in forma cifrata, mai in chiaro);</li>
          <li>con "Continua con Google": l'identificativo del tuo account Google, l'email e il nome del profilo Google, che usiamo per creare l'account e proporti un nome utente. Non riceviamo la tua password Google.</li>
        </ul>
        <p><strong>Dati di gioco</strong>: stanze a cui partecipi, posto e squadra, carte giocate, punteggi, partite concluse, statistiche personali e posizione in classifica. I messaggi della chat di tavolo viaggiano in tempo reale tra i giocatori presenti e non vengono salvati.</p>
        <p><strong>Notifiche push</strong>, solo se le attivi: l'indirizzo tecnico che il tuo browser ci fornisce per inviarti l'avviso "è il tuo turno" e le relative chiavi di cifratura.</p>
        <p><strong>Dati tecnici</strong>: indirizzo IP, data e ora e tipo di richiesta, registrati nei log dei server per sicurezza e diagnosi, e usati temporaneamente per limitare i tentativi ripetuti (accessi, richieste di reimpostazione password).</p>
        <p>Non raccogliamo dati di pagamento, posizione, contatti, foto né categorie particolari di dati. Non usiamo strumenti di analisi, pubblicità o profilazione.</p>
      </>
    ),
  },
  {
    id: "finalita",
    title: "3. Perché li usiamo e su quale base",
    body: (
      <>
        <ul>
          <li><strong>Creare e gestire il tuo account, farti giocare, mostrare statistiche e classifica, reimpostare la password</strong>. Base: esecuzione del servizio che hai richiesto (art. 6.1.b GDPR). Senza questi dati non possiamo offrirti il servizio.</li>
          <li><strong>Sicurezza, prevenzione di abusi e tentativi di accesso non autorizzato, funzionamento tecnico</strong>. Base: legittimo interesse del titolare (art. 6.1.f GDPR) a proteggere il servizio e gli utenti.</li>
          <li><strong>Notifiche push "è il tuo turno"</strong>. Base: il tuo consenso (art. 6.1.a GDPR), che puoi revocare in ogni momento da Profilo, "Disattiva notifiche", o dalle impostazioni del browser, senza conseguenze per il resto del servizio.</li>
          <li><strong>Obblighi di legge</strong>, se un'autorità competente ce lo richiede (art. 6.1.c GDPR).</li>
        </ul>
        <p>Non prendiamo decisioni automatizzate che producano effetti giuridici su di te. I bot che giocano al tavolo sono avversari o compagni artificiali e non analizzano i tuoi dati personali.</p>
      </>
    ),
  },
  {
    id: "cookie",
    title: "4. Cookie e archiviazione nel dispositivo",
    body: (
      <>
        <p>BECCA usa <strong>solo strumenti tecnici</strong>, necessari al funzionamento, per i quali la normativa non richiede il tuo consenso preventivo:</p>
        <ul>
          <li>un cookie di sessione, <code>authToken</code>, riservato al sito (HttpOnly, sicuro, durata massima 7 giorni), che ti tiene collegato dopo l'accesso. Si elimina uscendo dall'account;</li>
          <li>piccole preferenze nel browser (per esempio se hai già visto la guida di installazione) e una memoria temporanea per completare l'accesso con Google;</li>
          <li>la copia offline della pagina di avvio, che non contiene dati personali.</li>
        </ul>
        <p>Non usiamo cookie di profilazione né di terze parti per pubblicità o statistiche. Solo quando apri la finestra di accesso, e solo se l'accesso con Google è attivo, il browser carica uno script di Google, che può trattare dati tecnici come l'indirizzo IP e impostare propri cookie secondo la sua informativa.</p>
      </>
    ),
  },
  {
    id: "destinatari",
    title: "5. Con chi li condividiamo",
    body: (
      <>
        <p>I dati non vengono venduti né ceduti a terzi per loro finalità. Ci affidiamo a fornitori che li trattano per nostro conto come responsabili del trattamento (art. 28 GDPR), solo per far funzionare BECCA:</p>
        <ul>
          <li><strong>Render</strong>: ospita il server dell'applicazione;</li>
          <li><strong>Neon</strong>: ospita il database (regione Francoforte, Germania);</li>
          <li><strong>Vercel</strong>: ospita e distribuisce il sito;</li>
          <li><strong>Resend</strong>: invia le email di servizio, come il link per reimpostare la password;</li>
          <li><strong>Google</strong>: per l'accesso con Google, se lo scegli;</li>
          <li><strong>i servizi di notifica del tuo browser o sistema</strong> (Apple, Google, Mozilla o Microsoft), che recapitano le notifiche push se le attivi.</li>
        </ul>
        <p><strong>Altri giocatori</strong>: il tuo nome utente, le tue vittorie e le tue statistiche di base sono visibili agli altri utenti nelle stanze e nella classifica pubblica. Per questo ti consigliamo di non usare il tuo nome e cognome reali come nome utente.</p>
      </>
    ),
  },
  {
    id: "trasferimenti",
    title: "6. Trasferimenti fuori dall'Unione europea",
    body: (
      <p>Alcuni fornitori sono società con sede negli Stati Uniti. Quando i dati sono trattati fuori dallo Spazio economico europeo, il trasferimento avviene sulla base di una decisione di adeguatezza della Commissione europea (EU-US Data Privacy Framework) oppure delle clausole contrattuali standard approvate dalla Commissione, previste dai contratti dei fornitori. Puoi chiederci informazioni sulle garanzie adottate scrivendo all'indirizzo indicato al punto 1.</p>
    ),
  },
  {
    id: "conservazione",
    title: "7. Per quanto tempo li conserviamo",
    body: (
      <ul>
        <li><strong>Account e dati di gioco</strong>: finché l'account esiste.</li>
        <li><strong>Eliminazione dell'account</strong> (Profilo, "Gestione account"): il nome utente e l'email vengono sostituiti da valori anonimi, la password e il collegamento a Google sono cancellati, così come le iscrizioni alle notifiche. Le partite già giocate restano in forma anonima, perché fanno parte dello storico degli altri giocatori.</li>
        <li><strong>Link di reimpostazione password</strong>: valido un'ora, poi cancellato; conserviamo solo la sua impronta cifrata, non il link.</li>
        <li><strong>Sessione di accesso</strong>: fino a 7 giorni o fino all'uscita dall'account.</li>
        <li><strong>Log tecnici</strong>: per il periodo limitato previsto dai fornitori di hosting, necessario a garantire sicurezza e diagnosi.</li>
      </ul>
    ),
  },
  {
    id: "diritti",
    title: "8. I tuoi diritti",
    body: (
      <>
        <p>In ogni momento puoi chiedere l'accesso ai tuoi dati, la rettifica, la cancellazione, la limitazione del trattamento, la portabilità dei dati che ci hai fornito e puoi opporti al trattamento basato sul legittimo interesse. Puoi revocare il consenso alle notifiche quando vuoi.</p>
        <p>Il nome utente si cambia e l'account si elimina da solo dal Profilo. Per tutto il resto scrivi a <a href={`mailto:${CONTACT}`}>{CONTACT}</a>: rispondiamo entro 30 giorni. Per sicurezza potremmo chiederti di confermare la tua identità.</p>
        <p>Se ritieni che il trattamento violi la legge, puoi proporre reclamo al Garante per la protezione dei dati personali (<a href="https://www.garanteprivacy.it" target="_blank" rel="noopener noreferrer">garanteprivacy.it</a>) o all'autorità del tuo Paese.</p>
      </>
    ),
  },
  {
    id: "minori",
    title: "9. Minori",
    body: <p>BECCA è pensato per chi ha almeno 14 anni, età minima per prestare da solo il consenso al trattamento dei dati in Italia. Se hai meno di 14 anni, chiedi a un genitore o a chi esercita la responsabilità genitoriale prima di registrarti. Se scopriamo un account di un minore di 14 anni creato senza questo consenso, lo eliminiamo.</p>,
  },
  {
    id: "sicurezza",
    title: "10. Sicurezza",
    body: <p>Le connessioni sono cifrate (HTTPS), le password sono conservate con un algoritmo di hashing sicuro, l'accesso ai dati è limitato e i tentativi ripetuti di accesso sono rallentati. Nessun sistema è sicuro al cento per cento: se un evento mettesse a rischio i tuoi dati, ti avviseremo e informeremo il Garante nei casi e nei tempi previsti dalla legge.</p>,
  },
  {
    id: "modifiche",
    title: "11. Modifiche a questa informativa",
    body: <p>Se cambiamo il modo in cui trattiamo i dati aggiorneremo questa pagina e la data qui sotto. Se le modifiche sono importanti te lo diremo anche nell'app.</p>,
  },
];

export default function Privacy() {
  return (
    <div className="circolo-shell">
      <Header />
      <main className="legal-page" id="main-content">
        <h1>Informativa sulla privacy</h1>
        <p className="legal-meta">Ai sensi degli artt. 13 e 14 del Regolamento (UE) 2016/679 (GDPR). Ultimo aggiornamento: {PRIVACY_UPDATED}.</p>
        <nav aria-label="Indice" className="legal-toc">
          {SECTIONS.map((section) => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}
        </nav>
        {SECTIONS.map((section) => (
          <Fragment key={section.id}>
            <section id={section.id} className="legal-section" aria-labelledby={`${section.id}-title`}>
              <h2 id={`${section.id}-title`}>{section.title}</h2>
              {section.body}
            </section>
          </Fragment>
        ))}
      </main>
    </div>
  );
}
