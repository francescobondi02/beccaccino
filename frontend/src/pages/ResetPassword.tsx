import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import BeccaMark from "@/components/BeccaMark";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, apiPost } from "@/lib/api";
import "@/styles/google-signin.css";

type Phase = "form" | "done" | "expired";

// Opened from the link in the reset email: the token is read once and removed from the address bar.
export default function ResetPassword() {
  const navigate = useNavigate();
  const token = useRef<string | null>(null);
  const [phase, setPhase] = useState<Phase>("form");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (token.current === null) token.current = new URLSearchParams(window.location.search).get("token") ?? "";
  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
    if (!token.current) setPhase("expired");
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 6) return setError("La password deve avere almeno 6 caratteri.");
    if (password.length > 72) return setError("La password può avere al massimo 72 caratteri.");
    if (password !== confirm) return setError("Le due password non coincidono.");
    setBusy(true);
    setError(null);
    try {
      await apiPost("/users/reset-password", { token: token.current, password });
      setPhase("done");
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 400 && /link/i.test(failure.message)) setPhase("expired");
      else setError(failure instanceof ApiError && failure.status === 429
        ? "Troppi tentativi: riprova tra un minuto."
        : "Non riesco a salvare la password. Riprova.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="app-login">
      <div className="app-login-card" data-testid="reset-password">
        <div className="app-login-brand"><BeccaMark size={44} /><b>BECCA</b></div>
        {phase === "done" ? (
          <>
            <span className="app-login-check" aria-hidden="true"><Check /></span>
            <h1>Fatto!</h1>
            <p>La tua password è stata cambiata. Per sicurezza, gli altri dispositivi dovranno accedere di nuovo.</p>
            <Button type="button" variant="gradient" size="lg" className="w-full" onClick={() => navigate("/?play", { replace: true })} data-testid="reset-go-login">Accedi</Button>
          </>
        ) : phase === "expired" ? (
          <>
            <h1>Link scaduto</h1>
            <p>Questo link non è più valido: è scaduto oppure è già stato usato. Chiedine uno nuovo.</p>
            <div className="app-login-form"><ForgotPasswordForm /></div>
            <button type="button" className="app-login-back" onClick={() => navigate("/", { replace: true })}>Torna alla home</button>
          </>
        ) : (
          <>
            <h1>Nuova password</h1>
            <p>Scegline una che non usi altrove. Almeno 6 caratteri.</p>
            <form className="app-login-form" onSubmit={submit} noValidate>
              <Label htmlFor="reset-password">Nuova password</Label>
              <div className="group relative">
                <Lock aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="reset-password" data-testid="reset-password-input" type={show ? "text" : "password"} className="bg-secondary border-border pl-10 pr-11" autoComplete="new-password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} />
                <button type="button" onClick={() => setShow((value) => !value)} aria-label={show ? "Nascondi password" : "Mostra password"} aria-pressed={show} className="absolute right-1 top-1/2 flex h-8 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
              <Label htmlFor="reset-confirm">Ripetila</Label>
              <Input id="reset-confirm" data-testid="reset-confirm-input" type={show ? "text" : "password"} className="bg-secondary border-border" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit" variant="gradient" size="lg" disabled={busy} data-testid="reset-submit">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Salvataggio in corso" /> : "Salva la password"}
              </Button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
