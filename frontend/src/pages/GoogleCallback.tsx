import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import BeccaMark from "@/components/BeccaMark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useGoogleSignIn } from "@/hooks/useGoogleSignIn";
import { finishGoogleRedirect } from "@/lib/googleRedirect";
import "@/styles/google-signin.css";

// Where Google sends the person back after the full-page sign-in of the installed app.
export default function GoogleCallback() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [password, setPassword] = useState("");
  const returnTo = useRef("/");
  const started = useRef(false);
  const google = useGoogleSignIn({
    onDone: (user, linked) => {
      toast.success(linked ? "Account collegato!" : "Accesso effettuato!");
      setUser(user);
      navigate(returnTo.current, { replace: true });
    },
    onError: (message) => {
      toast.error(message);
      navigate("/", { replace: true });
    },
  });
  const { signIn } = google;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const answer = finishGoogleRedirect(window.location.hash);
    if (!answer) {
      toast.error("Accesso con Google non riuscito. Riprova.");
      navigate("/", { replace: true });
      return;
    }
    returnTo.current = answer.returnTo;
    window.history.replaceState(null, "", window.location.pathname);
    void signIn(answer.credential);
  }, [navigate, signIn]);

  return (
    <main className="app-login">
      <div className="app-login-card" data-testid="google-callback">
        <div className="app-login-brand"><BeccaMark size={44} /><b>BECCA</b></div>
        {google.pendingLink ? (
          <>
            <h1>Collega il tuo account</h1>
            <p>Esiste già un account con questa email: <strong>{google.pendingLink.username}</strong>. Inserisci la sua password per collegare Google.</p>
            <form className="app-login-form" onSubmit={(event) => { event.preventDefault(); void google.link(password); }}>
              <Label htmlFor="google-link-password">Password di {google.pendingLink.username}</Label>
              <Input id="google-link-password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} className="bg-secondary border-border" />
              <Button type="submit" variant="gradient" size="lg" disabled={google.busy || !password}>
                {google.busy ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Collegamento in corso" /> : "Collega e accedi"}
              </Button>
              <Button type="button" variant="outline" disabled={google.busy} onClick={google.createSeparate}>Crea un account nuovo</Button>
              <button type="button" className="app-login-back" onClick={() => navigate("/", { replace: true })}>Annulla</button>
            </form>
          </>
        ) : (
          <p role="status" className="app-login-wait"><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Accesso con Google in corso…</p>
        )}
      </div>
    </main>
  );
}
