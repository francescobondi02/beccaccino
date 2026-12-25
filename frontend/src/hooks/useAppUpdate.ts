import { useEffect } from "react";
import { toast } from "sonner";

export function useAppUpdate() {
  useEffect(() => {
    if (!import.meta.env.PROD) return;

    let active = true;
    let notified = false;
    const serviceWorker = "serviceWorker" in navigator
      ? navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
      : null;
    void serviceWorker?.catch((error) => {
      console.warn("Unable to register offline support:", error);
      if (active) toast.error("Supporto offline non disponibile. Puoi continuare a giocare online.");
    });

    const reload = async () => {
      if (!serviceWorker) { window.location.reload(); return; }
      try {
        const registration = await serviceWorker;
        if (registration) {
          await registration.update();
          if (registration.waiting) {
            navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
            registration.waiting.postMessage("SKIP_WAITING");
            return;
          }
        }
      } catch (error) {
        console.warn("Unable to activate app update:", error);
      }
      window.location.reload();
    };

    const check = async () => {
      if (document.visibilityState === "hidden" || notified) return;

      try {
        const response = await fetch("/version.json", { cache: "no-store" });
        if (!response.ok) throw new Error(`Version check failed: ${response.status}`);
        const data: unknown = await response.json();
        if (
          !data || typeof data !== "object" || !("version" in data) ||
          typeof data.version !== "string" || !data.version
        ) {
          throw new Error("Invalid app version");
        }
        if (!active || notified || data.version === import.meta.env.VITE_APP_VERSION) return;

        notified = true;
        toast("Aggiornamento disponibile", {
          id: "app-update",
          duration: Infinity,
          description: "Ricarica la pagina quando vuoi, anche a fine partita.",
          action: {
            label: "Ricarica",
            onClick: () => { void reload(); },
          },
        });
      } catch (error) {
        console.warn("Unable to check for app updates:", error);
      }
    };

    void check();
    const interval = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
}
