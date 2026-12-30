import { useEffect, useState } from "react";
import { Loader2, Mail, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, apiPost } from "@/lib/api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_SECONDS = 60;

// Asks for a reset link. The answer is the same whether or not the email has an account, so the screen says "if".
export default function ForgotPasswordForm({ initialEmail = "" }: { initialEmail?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const submit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const address = email.trim();
    if (!EMAIL_PATTERN.test(address)) {
      setError("Inserisci un'email valida");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiPost("/users/forgot-password", { email: address });
      setSentTo(address);
      setWait(RESEND_SECONDS);
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 429
        ? "Troppe richieste: riprova tra qualche minuto."
        : "Non riesco a inviare la richiesta. Controlla la connessione e riprova.");
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <div className="forgot-sent" role="status" data-testid="forgot-sent">
        <span className="forgot-sent-icon" aria-hidden="true"><MailCheck /></span>
        <p>Se esiste un account con <strong>{sentTo}</strong>, ti abbiamo mandato un link per scegliere una nuova password.</p>
        <p className="forgot-hint">Il link vale un'ora. Non lo trovi? Guarda nella posta indesiderata.</p>
        <Button type="button" variant="outline" className="w-full" disabled={busy || wait > 0} onClick={() => void submit()}>
          {wait > 0 ? `Invia di nuovo tra ${wait}s` : "Invia di nuovo"}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="forgot-form space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="forgot-email">Email dell'account</Label>
        <div className="group relative">
          <Mail aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
          <Input
            id="forgot-email"
            data-testid="forgot-email-input"
            type="email"
            className="bg-secondary border-border pl-10"
            placeholder="nome@esempio.it"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            value={email}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "forgot-error" : undefined}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        {error && <p id="forgot-error" role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <Button type="submit" variant="gradient" className="w-full" size="lg" disabled={busy} data-testid="forgot-submit">
        {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />Invio in corso...</> : "Mandami il link"}
      </Button>
    </form>
  );
}
