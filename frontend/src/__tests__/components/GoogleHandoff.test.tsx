import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthDialog from "@/components/AuthDialog";
import AppLogin from "@/pages/AppLogin";

const auth = vi.hoisted(() => ({ setUser: vi.fn() }));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/googleClientId", () => ({ GOOGLE_CLIENT_ID: "test-client-id" }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { toast } from "sonner";

const fetchMock = vi.fn<typeof fetch>();
const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const calls = () => fetchMock.mock.calls.map(([url, init]) => ({ url: String(url), body: init?.body ? JSON.parse(init.body as string) : undefined }));

const standalone = () =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("standalone"), addEventListener() {}, removeEventListener() {} }));

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock;
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Google sign-in inside the installed app", () => {
  it("hands the sign-in to the browser and collects the session once it is confirmed", async () => {
    standalone();
    const open = vi.fn();
    vi.stubGlobal("open", open);
    fetchMock.mockImplementation(async (url) => {
      if (String(url).endsWith("/google/handoff")) return answer(201, { code: "ABC234", secret: "s3cret", expiresInSeconds: 300 });
      const polled = calls().filter((call) => call.url.endsWith("/handoff/claim")).length;
      return polled < 2 ? answer(202, { status: "pending" }) : answer(200, { id: 5, username: "Alice" });
    });
    render(<AuthDialog open onOpenChange={vi.fn()} />);

    expect(screen.queryByTestId("google-signin")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("google-app-button"));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });

    expect(screen.getByTestId("handoff-panel")).toHaveTextContent("ABC 234");
    fireEvent.click(screen.getByTestId("handoff-open"));
    expect(open).toHaveBeenCalledWith(`${window.location.origin}/app-login?code=ABC234`, "_blank", "noopener,noreferrer");

    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(auth.setUser).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });

    expect(auth.setUser).toHaveBeenCalledWith({ id: 5, username: "Alice" });
    expect(calls().find((call) => call.url.endsWith("/handoff/claim"))?.body).toEqual({ code: "ABC234", secret: "s3cret" });
  });

  it("offers a new code when the first one expires", async () => {
    standalone();
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith("/google/handoff") ? answer(201, { code: "ABC234", secret: "s" }) : answer(410, { error: "expired" }));
    render(<AuthDialog open onOpenChange={vi.fn()} />);

    fireEvent.click(screen.getByTestId("google-app-button"));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2100); });

    expect(screen.getByRole("button", { name: "Riprova" })).toBeInTheDocument();
    expect(screen.getByText(/Il codice è scaduto/)).toBeInTheDocument();
  });

  it("stops asking when the dialog is cancelled", async () => {
    standalone();
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith("/google/handoff") ? answer(201, { code: "ABC234", secret: "s" }) : answer(202, { status: "pending" }));
    render(<AuthDialog open onOpenChange={vi.fn()} />);

    fireEvent.click(screen.getByTestId("google-app-button"));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2100); });
    const before = calls().length;
    fireEvent.click(screen.getByRole("button", { name: "Annulla" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });

    expect(calls().length).toBe(before);
  });
});

describe("Confirming the sign-in in the real browser", () => {
  const signInWithGoogle = async () => {
    const initialize = vi.fn();
    window.google = { accounts: { id: { initialize, renderButton: vi.fn() } } };
    render(<MemoryRouter initialEntries={["/app-login?code=abc-234"]}><AppLogin /></MemoryRouter>);
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByTestId("app-login")).toHaveTextContent("ABC 234");
    await act(async () => { initialize.mock.calls[0][0].callback({ credential: "id-token" }); });
  };

  it("confirms the code for the app and keeps no session here", async () => {
    fetchMock.mockResolvedValue(answer(200, { handoff: "approved" }));

    await signInWithGoogle();

    expect(calls()[0].body).toEqual({ credential: "id-token", handoffCode: "ABC234" });
    expect(screen.getByText("Fatto!")).toBeInTheDocument();
    expect(auth.setUser).not.toHaveBeenCalled();
  });

  it("asks for the password when an account with that email exists, then confirms", async () => {
    fetchMock
      .mockResolvedValueOnce(answer(409, { error: "exists", code: "google_email_in_use", username: "mallory" }))
      .mockResolvedValueOnce(answer(200, { handoff: "approved" }));

    await signInWithGoogle();
    fireEvent.change(screen.getByLabelText(/Password di mallory/), { target: { value: "secure123" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Collega e conferma" })); });

    expect(calls()[1]).toEqual({ url: "/api/users/google/link", body: { credential: "id-token", password: "secure123", handoffCode: "ABC234" } });
    expect(screen.getByText("Fatto!")).toBeInTheDocument();
  });

  it("tells the person to restart from the app when the code expired", async () => {
    fetchMock.mockResolvedValue(answer(410, { error: "expired" }));

    await signInWithGoogle();

    expect(toast.error).toHaveBeenCalledWith("Il codice è scaduto: riparti dall'app.");
    expect(screen.queryByText("Fatto!")).not.toBeInTheDocument();
  });

  it("shows no sign-in for a missing or malformed code", () => {
    render(<MemoryRouter initialEntries={["/app-login?code=12"]}><AppLogin /></MemoryRouter>);
    expect(screen.getByText("Link non valido")).toBeInTheDocument();
    expect(screen.queryByTestId("google-signin")).not.toBeInTheDocument();
  });

  it("does not offer Google inside the installed app, where it sees no accounts", () => {
    standalone();
    render(<MemoryRouter initialEntries={["/app-login?code=ABC234"]}><AppLogin /></MemoryRouter>);
    expect(screen.queryByTestId("google-signin")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Copia link/ })).toBeInTheDocument();
  });
});
