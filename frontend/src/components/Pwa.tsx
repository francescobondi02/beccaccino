import { useEffect, useState } from "react";
import { Download, Smartphone, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallButton() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(() =>
    window.matchMedia?.("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone === true),
  );
  const [instructions, setInstructions] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const capture = (event: Event) => {
      if (!("prompt" in event) || !("userChoice" in event)) return;
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const complete = () => { setInstalled(true); setPrompt(null); setInstructions(false); };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", complete);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", complete);
    };
  }, []);

  const install = async () => {
    if (!prompt) { setInstructions(true); return; }
    setBusy(true);
    try {
      await prompt.prompt();
      await prompt.userChoice;
      setPrompt(null);
    } catch (error) {
      console.error("Unable to install BECCA:", error);
      toast.error("Impossibile avviare l'installazione. Riprova dal menu del browser.");
    } finally {
      setBusy(false);
    }
  };

  if (installed) return null;
  return (
    <>
      <button type="button" className="pwa-install" aria-label="Installa BECCA" disabled={busy} onClick={() => void install()}>
        <Download size={18} aria-hidden="true" /><span>Installa</span>
      </button>
      <Dialog open={instructions} onOpenChange={setInstructions}>
        <DialogContent className="pwa-install-dialog">
          <DialogHeader>
            <DialogTitle>BECCA, sulla tua Home.</DialogTitle>
            <DialogDescription>Stesso gioco, senza cercare la scheda. Gratis, senza passare dallo store.</DialogDescription>
          </DialogHeader>
          <p><strong>iPhone e iPad</strong><br />Apri in Safari, tocca Condividi e scegli "Aggiungi alla schermata Home".</p>
          <p><strong>Android e computer</strong><br />Dal menu di Chrome o Edge scegli "Installa app" o "Aggiungi alla schermata Home".</p>
          <p className="text-sm text-muted-foreground">Serve HTTPS (o localhost). L'installazione dipende dal browser; per giocare serve una connessione.</p>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function OfflineNotice() {
  const [offline, setOffline] = useState(() => !navigator.onLine);
  useEffect(() => {
    const disconnect = () => setOffline(true);
    const connect = () => setOffline(false);
    window.addEventListener("offline", disconnect);
    window.addEventListener("online", connect);
    return () => {
      window.removeEventListener("offline", disconnect);
      window.removeEventListener("online", connect);
    };
  }, []);
  return offline ? (
    <div className="pwa-offline" role="status"><WifiOff size={18} aria-hidden="true" />Sei offline. Per giocare serve una connessione.</div>
  ) : null;
}

// Shown by CSS only on phones held upright: BECCA is played sideways, like the native app.
export function RotateNotice() {
  return (
    <div className="rotate-notice" role="alert">
      <Smartphone aria-hidden="true" />
      <strong>Ruota il telefono</strong>
      <span>BECCA si gioca in orizzontale. La partita ti aspetta.</span>
    </div>
  );
}
