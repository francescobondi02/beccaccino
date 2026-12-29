import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import BeccaMark from "@/components/BeccaMark";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useGoogleSignIn } from "@/hooks/useGoogleSignIn";
import { GOOGLE_CLIENT_ID } from "@/lib/googleClientId";
import { isInstalledApp } from "@/lib/installGuide";
import "@/styles/app-login.css";

const CODE_PATTERN = /^[A-Z0-9]{6}$/;

// Opened in the real browser from the installed app: confirms a Google sign-in for the app.
export default function AppLogin() {
  const [params] = useSearchParams();
  const code = (params.get("code") ?? "").replace(/[\s-]/g, "").toUpperCase();
  const [done, setDone] = useState(false);
  const [password, setPassword] = useState("");
  const google = useGoogleSignIn({
    handoffCode: code,
    onDone: () => setDone(true),
    onError: (message) => toast.error(message),
  });
  // The installed app has its own cookies: confirming there would show no Google accounts.
  const insideApp = isInstalledApp();

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copiato: incollalo nel tuo browser");
    } catch {
      toast.error("Non riesco a copiare il link");
    }
  };

  let body: React.ReactNode;
  if (!CODE_PATTERN.test(code) || !GOOGLE_CLIENT_ID) {
    body = (
      <>
        <h1>Link non valido</h1>
        <p>Torna all'app BECCA e premi di nuovo "Continua con Google".</p>
      </>
    );
  } else if (done) {
    body = (
      <>
        <span className="app-login-check" aria-hidden="true"><Check /></span>
        <h1>Fatto!</h1>
        <p>Torna all'app BECCA: ti sto già facendo entrare. Puoi chiudere questa pagina.</p>
      </>
    );
  } else if (google.pendingLink) {
    body = (
      <>
        <h1>Collega il tuo account</h1>
        <p>Esiste già un account con questa email: <strong>{google.pendingLink.username}</strong>. Inserisci la sua password per collegare Google.</p>
        <form className="app-login-form" onSubmit={(event) => { event.preventDefault(); void google.link(password); }}>
          <Label htmlFor="app-login-password">Password di {google.pendingLink.username}</Label>
          <Input id="app-login-password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} className="bg-secondary border-border" />
          <Button type="submit" variant="gradient" size="lg" disabled={google.busy || !password}>
            {google.busy ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Collegamento in corso" /> : "Collega e conferma"}
          </Button>
          <Button type="button" variant="outline" disabled={google.busy} onClick={google.createSeparate}>Crea un account nuovo</Button>
          <button type="button" className="app-login-back" onClick={google.cancelLink}>Indietro</button>
        </form>
      </>
    );
  } else {
    body = (
      <>
        <p className="app-login-eyebrow">ACCESSO DALL'APP</p>
        <h1>Conferma l'accesso</h1>
        <p>Nell'app BECCA vedi questo stesso codice?</p>
        <div className="handoff-code" aria-label={`Codice ${code.split("").join(" ")}`}>
          <span>CODICE</span>
          <b>{code.slice(0, 3)} {code.slice(3)}</b>
        </div>
        <p className="app-login-warning">Se non l'hai chiesto tu, chiudi questa pagina: il link potrebbe servire a far entrare qualcun altro nel tuo posto.</p>
        {insideApp ? (
          <div className="app-login-notice" role="note">
            <p>Questa pagina è aperta dentro l'app, dove Google non vede i tuoi account. Copia il link e aprilo in Safari o Chrome.</p>
            <Button type="button" variant="outline" onClick={() => void copyLink()}><Copy className="mr-2 h-4 w-4" aria-hidden="true" /> Copia link</Button>
          </div>
        ) : (
          <div className="app-login-google" aria-busy={google.busy}>
            <GoogleSignInButton onSuccess={(credential) => void google.signIn(credential)} />
          </div>
        )}
      </>
    );
  }

  return (
    <main className="app-login">
      <div className="app-login-card" data-testid="app-login">
        <div className="app-login-brand"><BeccaMark size={44} /><b>BECCA</b></div>
        {body}
      </div>
    </main>
  );
}
