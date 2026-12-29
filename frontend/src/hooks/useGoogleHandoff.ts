import { useCallback, useEffect, useRef, useState } from "react";
import { apiPost, ApiError } from "@/lib/api";
import type { SignedInUser } from "@/hooks/useGoogleSignIn";

const POLL_MS = 2000;

export interface HandoffSession {
  code: string;
  secret: string;
  link: string;
}

// The installed app cannot use the Google accounts of the real browser, so the browser confirms the
// sign-in with a short code and this hook collects the session once it does.
export function useGoogleHandoff({ onUser, onError }: { onUser: (user: SignedInUser) => void; onError: (message: string) => void }) {
  const [session, setSession] = useState<HandoffSession | null>(null);
  const [expired, setExpired] = useState(false);
  const [starting, setStarting] = useState(false);
  // Callers pass inline functions: the polling timer must not restart on every render.
  const handlers = useRef({ onUser, onError });
  handlers.current = { onUser, onError };

  const start = useCallback(async () => {
    setStarting(true);
    setExpired(false);
    try {
      const { code, secret } = await apiPost<{ code: string; secret: string }>("/users/google/handoff");
      setSession({ code, secret, link: `${window.location.origin}/app-login?code=${code}` });
    } catch (error) {
      handlers.current.onError(error instanceof Error ? error.message : "Non riesco ad avviare l'accesso con Google");
    } finally {
      setStarting(false);
    }
  }, []);

  const cancel = useCallback(() => { setSession(null); setExpired(false); }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const result = await apiPost<SignedInUser | { status: "pending" }>("/users/google/handoff/claim", { code: session.code, secret: session.secret });
        if (!active || "status" in result) return;
        window.clearInterval(timer);
        setSession(null);
        handlers.current.onUser(result);
      } catch (error) {
        if (!active || !(error instanceof ApiError) || error.status !== 410) return;
        window.clearInterval(timer);
        setSession(null);
        setExpired(true);
      }
    }, POLL_MS);
    return () => { active = false; window.clearInterval(timer); };
  }, [session]);

  return { session, expired, starting, start, cancel };
}
