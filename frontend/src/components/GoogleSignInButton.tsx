import { useEffect, useRef } from "react";
import { GOOGLE_CLIENT_ID as CLIENT_ID } from "@/lib/googleClientId";

const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

interface GoogleIdentity {
  accounts: {
    id: {
      initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

let scriptLoad: Promise<GoogleIdentity> | null = null;
let initializedWith: GoogleIdentity | null = null;
// Google keeps the callback it was initialised with, so it calls through this.
let onCredential: ((credential: string) => void) | null = null;

function loadGoogle(): Promise<GoogleIdentity> {
  if (window.google) return Promise.resolve(window.google);
  scriptLoad ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => (window.google ? resolve(window.google) : reject(new Error("Google script missing")));
    script.onerror = () => { scriptLoad = null; reject(new Error("Google script blocked")); };
    document.head.appendChild(script);
  });
  return scriptLoad;
}

// Google's own button: it returns a signed ID token that the backend verifies.
export default function GoogleSignInButton({ onSuccess }: { onSuccess: (credential: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(onSuccess);
  latest.current = onSuccess;

  useEffect(() => {
    const clientId = CLIENT_ID;
    if (!clientId) return;
    let active = true;
    const forward = (credential: string) => latest.current(credential);
    onCredential = forward;
    loadGoogle().then((google) => {
      if (!active || !container.current) return;
      if (initializedWith !== google) {
        google.accounts.id.initialize({
          client_id: clientId,
          callback: ({ credential }) => onCredential?.(credential),
        });
        initializedWith = google;
      }
      google.accounts.id.renderButton(container.current, {
        type: "standard",
        theme: "filled_black",
        size: "large",
        shape: "rectangular",
        text: "continue_with",
        locale: "it",
        width: Math.min(400, Math.max(200, container.current.clientWidth)),
      });
    }).catch(() => undefined);
    return () => {
      active = false;
      if (onCredential === forward) onCredential = null;
    };
  }, []);

  if (!CLIENT_ID) return null;
  return <div ref={container} className="google-signin" data-testid="google-signin" />;
}
