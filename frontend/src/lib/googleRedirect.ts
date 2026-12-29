const KEY = "becca.googleRedirect";
export const GOOGLE_CALLBACK_PATH = "/auth/google";

const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

// Full-page Google sign-in for the installed app: the one place Google's button cannot show any account.
export function startGoogleRedirect(clientId: string) {
  const state = randomToken();
  const nonce = randomToken();
  sessionStorage.setItem(KEY, JSON.stringify({ state, nonce, returnTo: window.location.pathname + window.location.search }));
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: window.location.origin + GOOGLE_CALLBACK_PATH,
    response_type: "id_token",
    scope: "openid email profile",
    state,
    nonce,
    prompt: "select_account",
    hl: "it",
  });
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
}

function tokenNonce(idToken: string): unknown {
  try {
    const payload = idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return (JSON.parse(atob(payload)) as { nonce?: unknown }).nonce;
  } catch {
    return undefined;
  }
}

// Reads Google's answer from the URL fragment. Returns null unless it answers a sign-in this browser started.
export function finishGoogleRedirect(hash: string): { credential: string; returnTo: string } | null {
  const stored = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  if (!stored) return null;
  const { state, nonce, returnTo } = JSON.parse(stored) as { state: string; nonce: string; returnTo: string };
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const credential = params.get("id_token");
  if (!credential || params.get("state") !== state || tokenNonce(credential) !== nonce) return null;
  return { credential, returnTo };
}
