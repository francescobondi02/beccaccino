import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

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
