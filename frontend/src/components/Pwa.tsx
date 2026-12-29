import { useEffect, useState } from "react";
import { Smartphone, WifiOff } from "lucide-react";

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
