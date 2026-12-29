import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiDelete, apiGet, apiPost } from "@/lib/api";

const supported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

// The Push API wants the VAPID key as bytes.
function keyBytes(base64Url: string): Uint8Array {
  const base64 = (base64Url + "=".repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

const NO_WORKER = "no-service-worker";

// `serviceWorker.ready` never settles when nothing registered a worker (dev server), so check first.
async function registration() {
  const current = await navigator.serviceWorker.getRegistration();
  if (!current) throw new Error(NO_WORKER);
  return current;
}

async function currentSubscription() {
  return (await registration()).pushManager.getSubscription();
}

export default function NotificationsToggle() {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(() => supported() && Notification.permission === "denied");

  useEffect(() => {
    if (!supported()) return;
    void currentSubscription().then((subscription) => setEnabled(Boolean(subscription))).catch(() => undefined);
  }, []);

  const enable = async () => {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") { setDenied(permission === "denied"); return; }
    const { publicKey } = await apiGet<{ publicKey: string | null }>("/push/public-key");
    if (!publicKey) { toast.error("Le notifiche non sono attive sul server."); return; }
    const subscription = await (await registration()).pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(publicKey),
    });
    await apiPost("/push/subscription", subscription.toJSON());
    setEnabled(true);
  };

  const disable = async () => {
    const subscription = await currentSubscription();
    if (subscription) {
      await apiDelete("/push/subscription", { endpoint: subscription.endpoint });
      await subscription.unsubscribe();
    }
    setEnabled(false);
  };

  const toggle = async () => {
    setBusy(true);
    try {
      await (enabled ? disable() : enable());
    } catch (error) {
      console.error("Push toggle failed:", error);
      toast.error(
        error instanceof Error && error.message === NO_WORKER
          ? "Le notifiche funzionano solo nell'app installata o nella versione di produzione."
          : "Non riesco a cambiare le notifiche. Riprova.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="arcade-notify mt-4">
      <CardHeader><CardTitle>Notifiche</CardTitle></CardHeader>
      <CardContent>
        {supported() ? (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              {denied
                ? "Le notifiche sono bloccate: riattivale dalle impostazioni del browser."
                : "Ricevi un avviso quando tocca a te e non hai il tavolo aperto."}
            </p>
            <Button type="button" variant="outline" disabled={busy || denied} onClick={() => void toggle()}>
              {enabled ? <BellOff className="mr-2 h-4 w-4" /> : <Bell className="mr-2 h-4 w-4" />}
              {enabled ? "Disattiva notifiche" : "Attiva notifiche"}
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Notifiche non disponibili qui. Su iPhone installa prima BECCA sulla schermata Home.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
