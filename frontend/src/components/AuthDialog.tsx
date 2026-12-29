import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Copy, ExternalLink, Eye, EyeOff, Loader2, Lock, Mail, User, type LucideIcon } from "lucide-react";
import { apiPost } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import GoogleAppButton from "@/components/GoogleAppButton";
import { useGoogleHandoff } from "@/hooks/useGoogleHandoff";
import { useGoogleSignIn } from "@/hooks/useGoogleSignIn";
import { GOOGLE_CLIENT_ID } from "@/lib/googleClientId";
import { isInstalledApp } from "@/lib/installGuide";
import "@/styles/app-login.css";

interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAuthenticated?: () => void;
}

interface AuthResponse {
  id: number;
  username: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface IconFieldProps extends React.ComponentProps<typeof Input> {
  label: string;
  icon: LucideIcon;
  trailing?: React.ReactNode;
}

// An input with a leading icon that lights up on focus, and an optional trailing control.
const IconField = ({ id, label, icon: Icon, trailing, className, ...input }: IconFieldProps) => (
  <div className="space-y-2">
    <Label htmlFor={id}>{label}</Label>
    <div className="group relative">
      <Icon
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary"
      />
      <Input id={id} className={`bg-secondary border-border pl-10 ${trailing ? "pr-11" : ""} ${className ?? ""}`} {...input} />
      {trailing}
    </div>
  </div>
);

const AuthDialog = ({ open, onOpenChange, onAuthenticated }: AuthDialogProps) => {
  const { setUser } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [linkPassword, setLinkPassword] = useState("");

  const complete = (data: AuthResponse, message: string) => {
    toast.success(message);
    setUser(data);
    onOpenChange(false);
    onAuthenticated?.();
  };

  const google = useGoogleSignIn({
    onDone: (user, linked) => {
      setLinkPassword("");
      if (user) complete(user, linked ? "Account collegato!" : "Accesso effettuato!");
    },
    onError: (message) => toast.error(message),
  });
  // Inside the installed app Google cannot see the browser's accounts: the browser confirms instead.
  const handoff = useGoogleHandoff({
    onUser: (user) => complete(user, "Accesso effettuato!"),
    onError: (message) => toast.error(message),
  });
  const installed = isInstalledApp();
  const busy = isLoading || google.busy;

  const handleOpenChange = (next: boolean) => {
    if (!next) { google.cancelLink(); handoff.cancel(); setLinkPassword(""); }
    onOpenChange(next);
  };

  const copyHandoffLink = async () => {
    if (!handoff.session) return;
    try {
      await navigator.clipboard.writeText(handoff.session.link);
      toast.success("Link copiato: incollalo nel tuo browser");
    } catch {
      toast.error("Non riesco a copiare il link");
    }
  };

  const fail = (error: unknown) => {
    console.error("Auth error:", error);
    toast.error(error instanceof Error ? error.message : "Errore durante l'autenticazione");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!EMAIL_PATTERN.test(email.trim())) {
      toast.error("Inserisci un'email valida");
      return;
    }
    if (!isLogin && username.trim().length < 3) {
      toast.error("Il nome utente deve avere almeno 3 caratteri");
      return;
    }

    if (!password.trim()) {
      toast.error("Inserisci una password");
      return;
    }

    if (password.length < 6) {
      toast.error("La password deve essere di almeno 6 caratteri");
      return;
    }

    setIsLoading(true);

    try {
      const endpoint = isLogin ? "/users/login" : "/users/register";
      const data = await apiPost<AuthResponse>(
        endpoint,
        isLogin
          ? { email: email.trim(), password }
          : { email: email.trim(), username: username.trim(), password },
      );
      complete(data, isLogin ? "Accesso effettuato!" : "Registrazione completata!");

      // Reset form
      setEmail("");
      setUsername("");
      setPassword("");
      setShowPassword(false);
    } catch (error) {
      fail(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="auth-dialog max-w-md bg-card" data-testid="auth-dialog">
        {handoff.session || handoff.expired ? (
          <>
        <DialogHeader className="auth-dialog-head">
          <DialogTitle className="text-center text-2xl">Continua nel browser</DialogTitle>
          <DialogDescription className="text-center">
            {handoff.expired
              ? "Il codice è scaduto. Riprova: ne generiamo uno nuovo."
              : "Dentro l'app Google non vede i tuoi account. Conferma l'accesso nel browser dove sei già connesso."}
          </DialogDescription>
        </DialogHeader>

        <div className="auth-dialog-form mt-4 space-y-4" data-testid="handoff-panel">
          {handoff.session ? (
            <>
              <div className="handoff-code" aria-label={`Codice ${handoff.session.code.split("").join(" ")}`}>
                <span>CODICE</span>
                <b>{handoff.session.code.slice(0, 3)} {handoff.session.code.slice(3)}</b>
              </div>
              <Button type="button" variant="gradient" className="w-full" size="lg" onClick={() => window.open(handoff.session!.link, "_blank", "noopener,noreferrer")} data-testid="handoff-open">
                <ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" /> Apri nel browser
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={() => void copyHandoffLink()} data-testid="handoff-copy">
                <Copy className="mr-2 h-4 w-4" aria-hidden="true" /> Copia link
              </Button>
              <p className="handoff-wait" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> In attesa della conferma dal browser…</p>
              <p className="text-center text-xs text-muted-foreground">Se la pagina si apre dentro l'app, copia il link e incollalo in Safari o Chrome.</p>
            </>
          ) : (
            <Button type="button" variant="gradient" className="w-full" size="lg" disabled={handoff.starting} onClick={() => void handoff.start()}>Riprova</Button>
          )}
        </div>

        <div className="auth-dialog-switch mt-4 text-center text-sm">
          <button type="button" onClick={handoff.cancel} className="text-primary hover:underline">Annulla</button>
        </div>
          </>
        ) : google.pendingLink ? (
          <>
        <DialogHeader className="auth-dialog-head">
          <DialogTitle className="text-center text-2xl">Collega il tuo account</DialogTitle>
          <DialogDescription className="text-center">
            Esiste già un account con questa email: <strong>{google.pendingLink?.username}</strong>.
            Inserisci la sua password per collegare Google.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => { e.preventDefault(); void google.link(linkPassword); }} className="auth-dialog-form space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="link-password">Password di {google.pendingLink?.username}</Label>
            <Input
              id="link-password"
              data-testid="link-password-input"
              type="password"
              placeholder="La tua password"
              autoComplete="current-password"
              autoFocus
              value={linkPassword}
              onChange={(e) => setLinkPassword(e.target.value)}
              className="bg-secondary border-border"
            />
          </div>
          <Button type="submit" variant="gradient" className="w-full" size="lg" disabled={busy || !linkPassword} data-testid="link-submit-button">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Collegamento in corso" /> : "Collega e accedi"}
          </Button>
          <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={google.createSeparate} data-testid="link-separate-button">
            Crea un account nuovo
          </Button>
        </form>

        <div className="auth-dialog-switch mt-4 text-center text-sm">
          <button type="button" onClick={() => { google.cancelLink(); setLinkPassword(""); }} className="text-primary hover:underline">
            Indietro
          </button>
        </div>
          </>
        ) : (
          <>
        <DialogHeader className="auth-dialog-head">
          <DialogTitle className="text-center text-2xl">
            {isLogin ? "Accedi" : "Registrati"}
          </DialogTitle>
          <DialogDescription className="text-center">
            {isLogin
              ? "Bentornato! Accedi per continuare a giocare"
              : "Crea un account per iniziare a giocare"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="auth-dialog-form space-y-4 mt-4">
          <IconField
            id="email"
            label="Email"
            icon={Mail}
            type="email"
            data-testid="email-input"
            placeholder="nome@esempio.it"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {!isLogin && (
            <IconField
              id="username"
              label="Nome utente"
              icon={User}
              data-testid="username-input"
              placeholder="Come ti vedranno al tavolo"
              autoComplete="nickname"
              maxLength={20}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          )}

          <IconField
            id="password"
            label="Password"
            icon={Lock}
            data-testid="password-input"
            type={showPassword ? "text" : "password"}
            placeholder="La tua password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Nascondi password" : "Mostra password"}
                aria-pressed={showPassword}
                className="absolute right-1 top-1/2 flex h-8 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            }
          />

          <Button
            type="submit"
            variant="gradient"
            className="w-full"
            size="lg"
            disabled={isLoading}
            data-testid="auth-submit-button"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {isLogin ? "Accesso in corso..." : "Registrazione in corso..."}
              </>
            ) : isLogin ? (
              "Accedi"
            ) : (
              "Registrati"
            )}
          </Button>

          {GOOGLE_CLIENT_ID && (
            <>
              <p className="auth-dialog-or text-center text-xs uppercase tracking-widest text-muted-foreground" aria-hidden="true">oppure</p>
              <div className="flex justify-center" aria-busy={busy}>
                {installed ? (
                  <GoogleAppButton disabled={handoff.starting || busy} onClick={() => void handoff.start()} />
                ) : (
                  <GoogleSignInButton onSuccess={(credential) => void google.signIn(credential)} />
                )}
              </div>
            </>
          )}
        </form>

        <div className="auth-dialog-switch mt-4 text-center text-sm">
          <button
            type="button"
            onClick={() => setIsLogin(!isLogin)}
            className="text-primary hover:underline"
            data-testid="toggle-auth-mode"
          >
            {isLogin
              ? "Non hai un account? Registrati"
              : "Hai già un account? Accedi"}
          </button>
        </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AuthDialog;
