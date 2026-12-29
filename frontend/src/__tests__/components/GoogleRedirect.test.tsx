import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GoogleCallback from "@/pages/GoogleCallback";
import { finishGoogleRedirect, startGoogleRedirect } from "@/lib/googleRedirect";

const auth = vi.hoisted(() => ({ setUser: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
const navigate = vi.hoisted(() => vi.fn());
vi.mock("react-router-dom", async (original) => ({ ...(await original<typeof import("react-router-dom")>()), useNavigate: () => navigate }));

const idToken = (nonce: string) => `h.${btoa(JSON.stringify({ nonce }))}.s`;
const assign = vi.fn();

// Starts a sign-in and returns the state and nonce that were sent to Google.
function start() {
  startGoogleRedirect("client-id");
  const url = new URL(assign.mock.calls[0][0]);
  return { state: url.searchParams.get("state")!, nonce: url.searchParams.get("nonce")!, url };
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  vi.stubGlobal("location", { ...window.location, origin: "https://becca.test", pathname: "/lobby", search: "", hash: "", assign });
});
afterEach(() => vi.unstubAllGlobals());

describe("Google redirect sign-in", () => {
  it("sends the person to Google with an ID-token request and returns the token for the matching state", () => {
    const { state, nonce, url } = start();
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("redirect_uri")).toBe("https://becca.test/auth/google");
    expect(url.searchParams.get("response_type")).toBe("id_token");

    expect(finishGoogleRedirect(`#id_token=${idToken(nonce)}&state=${state}`)).toEqual({ credential: idToken(nonce), returnTo: "/lobby" });
  });

  it("rejects an answer with a wrong state or nonce, or one this browser never asked for", () => {
    const { state, nonce } = start();
    expect(finishGoogleRedirect(`#id_token=${idToken(nonce)}&state=other`)).toBeNull();

    start();
    expect(finishGoogleRedirect(`#id_token=${idToken("other")}&state=${state}`)).toBeNull();
    expect(finishGoogleRedirect(`#id_token=${idToken(nonce)}&state=${state}`)).toBeNull();
  });

  it("signs in on the callback page and goes back where the person was", async () => {
    const { state, nonce } = start();
    window.location.hash = `#id_token=${idToken(nonce)}&state=${state}`;
    global.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 5, username: "Alice" }), { status: 200 }));

    await act(async () => { render(<MemoryRouter><GoogleCallback /></MemoryRouter>); });

    expect(auth.setUser).toHaveBeenCalledWith({ id: 5, username: "Alice" });
    expect(navigate).toHaveBeenCalledWith("/lobby", { replace: true });
  });

  it("asks for the password when an account with that email exists", async () => {
    const { state, nonce } = start();
    window.location.hash = `#id_token=${idToken(nonce)}&state=${state}`;
    global.fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "exists", code: "google_email_in_use", username: "mallory" }), { status: 409 }));

    await act(async () => { render(<MemoryRouter><GoogleCallback /></MemoryRouter>); });

    expect(screen.getByLabelText(/Password di mallory/)).toBeInTheDocument();
    expect(auth.setUser).not.toHaveBeenCalled();
  });
});
