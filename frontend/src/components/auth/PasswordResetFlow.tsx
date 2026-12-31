import { useEffect, useState } from "react";
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import OtpInput from "@/components/auth/OtpInput";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, apiPost } from "@/lib/api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_SECONDS = 60;

type Step = "email" | "code" | "password";
export interface ResetUser { id: number; username: string }

const STEPS: Step[] = ["email", "code", "password"];
const COPY: Record<Step, { title: string; text: (email: string) => string }> = {
  email: { title: "Password dimenticata?", text: () => "Inserisci l'email del tuo account: ti mandiamo un codice di 6 cifre." },
  code: { title: "Controlla la posta", text: (email) => `Abbiamo mandato un codice a ${email}. Vale 10 minuti.` },
  password: { title: "Nuova password", text: () => "Scegline una che non usi altrove. Poi entri subito." },
};

// Three short steps inside the login dialog: email, the 6 digit code from the mail, a new password. It ends signed in.
export default function PasswordResetFlow({ initialEmail, onBack, onSignedIn }: { initialEmail: string; onBack: () => void; onSignedIn: (user: ResetUser) => void }) {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState(initialEmail.trim());
  const [code, setCode] = useState("");
  const [ticket, setTicket] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const failure = (cause: unknown, fallback: string) =>
    cause instanceof ApiError && cause.status === 429 ? "Troppi tentativi: riprova tra qualche minuto." : fallback;

  const requestCode = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const address = email.trim();
    if (!EMAIL_PATTERN.test(address)) return setError("Inserisci un'email valida.");
    setBusy(true);
    setError(null);
    try {
      await apiPost("/users/forgot-password", { email: address });
      const resent = step === "code";
      setEmail(address);
      setCode("");
      setWait(RESEND_SECONDS);
      setStep("code");
      if (resent) toast.success("Nuovo codice inviato");
    } catch (cause) {
      setError(failure(cause, "Non riesco a inviare il codice. Controlla la connessione e riprova."));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (digits: string) => {
    setBusy(true);
    setError(null);
    try {
      const { ticket: received } = await apiPost<{ ticket: string }>("/users/reset-password/verify", { email, code: digits });
      setTicket(received);
      setStep("password");
    } catch (cause) {
      setCode("");
      setError(failure(cause, cause instanceof ApiError && cause.status === 400 ? "Codice non valido o scaduto. Riprova o chiedine uno nuovo." : "Non riesco a controllare il codice. Riprova."));
    } finally {
      setBusy(false);
    }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 6) return setError("La password deve avere almeno 6 caratteri.");
    if (password.length > 72) return setError("La password può avere al massimo 72 caratteri.");
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await apiPost<ResetUser>("/users/reset-password", { ticket, password }));
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 400) {
        setStep("email");
        setError("La sessione è scaduta: richiedi un nuovo codice.");
      } else {
        setError(failure(cause, "Non riesco a salvare la password. Riprova."));
      }
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    setError(null);
    if (step === "email") onBack();
    else setStep(step === "code" ? "email" : "code");
  };

  const copy = COPY[step];
  return (
    <>
      <DialogHeader className="auth-dialog-head">
        <DialogTitle className="text-center text-2xl">{copy.title}</DialogTitle>
        <DialogDescription className="text-center">{copy.text(email)}</DialogDescription>
      </DialogHeader>

      <ol className="reset-steps" aria-label={`Passaggio ${STEPS.indexOf(step) + 1} di 3`}>
        {STEPS.map((name, index) => <li key={name} data-done={index <= STEPS.indexOf(step) ? "" : undefined} />)}
      </ol>

      <div className="auth-dialog-form reset-step" key={step}>
        {step === "email" && (
          <form onSubmit={requestCode} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="reset-email">Email dell'account</Label>
              <div className="group relative">
                <Mail aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                <Input id="reset-email" data-testid="reset-email-input" type="email" className="bg-secondary border-border pl-10" placeholder="nome@esempio.it" autoComplete="email" autoCapitalize="none" spellCheck={false} autoFocus value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" variant="gradient" className="w-full" size="lg" disabled={busy} data-testid="reset-send">
              {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />Invio in corso...</> : "Mandami il codice"}
            </Button>
          </form>
        )}

        {step === "code" && (
          <div className="space-y-4">
            <OtpInput value={code} onChange={setCode} onComplete={(digits) => void verify(digits)} disabled={busy} invalid={Boolean(error)} />
            {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
            {busy && <p role="status" className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Controllo il codice...</p>}
            <p className="text-center text-xs text-muted-foreground">Non lo vedi? Guarda nella posta indesiderata.</p>
            <Button type="button" variant="outline" className="w-full" disabled={busy || wait > 0} onClick={() => void requestCode()} data-testid="reset-resend">
              {wait > 0 ? `Invia di nuovo tra ${wait}s` : "Invia un nuovo codice"}
            </Button>
          </div>
        )}

        {step === "password" && (
          <form onSubmit={save} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="reset-new-password">Nuova password</Label>
              <div className="group relative">
                <Lock aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                <Input id="reset-new-password" data-testid="reset-password-input" type={show ? "text" : "password"} className="bg-secondary border-border pl-10 pr-11" placeholder="Almeno 6 caratteri" autoComplete="new-password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} />
                <button type="button" onClick={() => setShow((value) => !value)} aria-label={show ? "Nascondi password" : "Mostra password"} aria-pressed={show} className="absolute right-1 top-1/2 flex h-8 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" variant="gradient" className="w-full" size="lg" disabled={busy} data-testid="reset-save">
              {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />Salvo...</> : "Salva ed entra"}
            </Button>
          </form>
        )}
      </div>

      <div className="auth-dialog-switch mt-4 text-center text-sm">
        <button type="button" onClick={back} className="inline-flex min-h-[44px] items-center gap-1 text-primary hover:underline" data-testid="reset-back">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {step === "email" ? "Torna al login" : step === "code" ? "Cambia email" : "Indietro"}
        </button>
      </div>
    </>
  );
}
