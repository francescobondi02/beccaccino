import { useCallback, useRef, useState } from "react";
import { apiPost, ApiError } from "@/lib/api";

export interface SignedInUser {
  id: number;
  username: string;
  email?: string;
}

// A password account already uses the email of the Google account that just signed in.
export interface PendingLink {
  credential: string;
  username: string;
}

interface Options {
  /** Set when this browser confirms a sign-in for the installed app: no session is kept here. */
  handoffCode?: string;
  /** `user` is null for a handoff, which the app collects itself. */
  onDone: (user: SignedInUser | null, linked: boolean) => void;
  onError: (message: string) => void;
}

function describe(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.status === 410) return "Il codice è scaduto: riparti dall'app.";
  return error instanceof Error ? error.message : fallback;
}

// Google sign-in with the link step for an existing password account, for the dialog and the app page.
export function useGoogleSignIn({ handoffCode, onDone, onError }: Options) {
  const [busy, setBusy] = useState(false);
  const [pendingLink, setPendingLink] = useState<PendingLink | null>(null);
  const handlers = useRef({ onDone, onError });
  handlers.current = { onDone, onError };

  const body = useCallback(
    (credential: string, extra: Record<string, unknown> = {}) => ({ credential, ...extra, ...(handoffCode ? { handoffCode } : {}) }),
    [handoffCode],
  );

  const signIn = useCallback(async (credential: string, createNew = false) => {
    setBusy(true);
    try {
      const response = await apiPost<SignedInUser>("/users/google", body(credential, createNew ? { createNew } : {}));
      handlers.current.onDone(handoffCode ? null : response, false);
    } catch (error) {
      if (error instanceof ApiError && error.body?.code === "google_email_in_use") {
        setPendingLink({ credential, username: error.body.username ?? "" });
      } else {
        console.error("Auth error:", error);
        handlers.current.onError(describe(error, "Errore durante l'autenticazione"));
      }
    } finally {
      setBusy(false);
    }
  }, [body, handoffCode]);

  const link = useCallback(async (password: string) => {
    if (!pendingLink || !password) return;
    setBusy(true);
    try {
      const response = await apiPost<SignedInUser>("/users/google/link", body(pendingLink.credential, { password }));
      setPendingLink(null);
      handlers.current.onDone(handoffCode ? null : response, true);
    } catch (error) {
      handlers.current.onError(error instanceof ApiError && error.status === 401 ? "Password non corretta" : describe(error, "Errore durante il collegamento"));
    } finally {
      setBusy(false);
    }
  }, [body, handoffCode, pendingLink]);

  const createSeparate = useCallback(() => {
    if (!pendingLink) return;
    const { credential } = pendingLink;
    setPendingLink(null);
    void signIn(credential, true);
  }, [pendingLink, signIn]);

  const cancelLink = useCallback(() => setPendingLink(null), []);

  return { busy, pendingLink, signIn, link, createSeparate, cancelLink };
}
