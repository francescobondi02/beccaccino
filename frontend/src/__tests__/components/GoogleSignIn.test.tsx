import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import AuthDialog from "@/components/AuthDialog";

const auth = vi.hoisted(() => ({ setUser: vi.fn() }));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/googleClientId", () => ({ GOOGLE_CLIENT_ID: "test-client-id" }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const fetchMock = vi.fn<typeof fetch>();

describe("Google sign-in in AuthDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = fetchMock;
  });

  it("sends the Google credential to the backend and signs the user in", async () => {
    const initialize = vi.fn();
    const renderButton = vi.fn();
    window.google = { accounts: { id: { initialize, renderButton } } };
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ id: 7, username: "Alice" }), { status: 200 }));
    const onAuthenticated = vi.fn();

    render(<AuthDialog open onOpenChange={vi.fn()} onAuthenticated={onAuthenticated} />);

    await waitFor(() => expect(renderButton).toHaveBeenCalled());
    expect(initialize).toHaveBeenCalledWith(expect.objectContaining({ client_id: "test-client-id" }));

    initialize.mock.calls[0][0].callback({ credential: "id-token" });

    await waitFor(() => expect(auth.setUser).toHaveBeenCalledWith({ id: 7, username: "Alice" }));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/users/google");
    expect(JSON.parse(init?.body as string)).toEqual({ credential: "id-token" });
    expect(onAuthenticated).toHaveBeenCalled();
  });
});

describe("Google sign-in when a password account has the same email", () => {
  const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

  const startGoogleSignIn = async () => {
    const initialize = vi.fn();
    window.google = { accounts: { id: { initialize, renderButton: vi.fn() } } };
    render(<AuthDialog open onOpenChange={vi.fn()} />);
    await waitFor(() => expect(initialize).toHaveBeenCalled());
    initialize.mock.calls[0][0].callback({ credential: "id-token" });
    await screen.findByText("Collega il tuo account");
  };

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = fetchMock;
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(answer(409, { error: "exists", code: "google_email_in_use", username: "mallory" }));
  });

  it("links the accounts with the password", async () => {
    await startGoogleSignIn();
    expect(screen.getByText("mallory", { selector: "strong" })).toBeInTheDocument();
    fetchMock.mockResolvedValueOnce(answer(200, { id: 3, username: "mallory" }));

    fireEvent.change(screen.getByTestId("link-password-input"), { target: { value: "secure123" } });
    fireEvent.click(screen.getByTestId("link-submit-button"));

    await waitFor(() => expect(auth.setUser).toHaveBeenCalledWith({ id: 3, username: "mallory" }));
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("/api/users/google/link");
    expect(JSON.parse(init?.body as string)).toEqual({ credential: "id-token", password: "secure123" });
  });

  it("creates a separate account on request", async () => {
    await startGoogleSignIn();
    fetchMock.mockResolvedValueOnce(answer(200, { id: 9, username: "Alice" }));

    fireEvent.click(screen.getByTestId("link-separate-button"));

    await waitFor(() => expect(auth.setUser).toHaveBeenCalledWith({ id: 9, username: "Alice" }));
    expect(JSON.parse(fetchMock.mock.calls[1][1]?.body as string)).toEqual({ credential: "id-token", createNew: true });
  });

  it("stays on the link step after a wrong password", async () => {
    await startGoogleSignIn();
    fetchMock.mockResolvedValueOnce(answer(401, { error: "Invalid credentials" }));

    fireEvent.change(screen.getByTestId("link-password-input"), { target: { value: "nope" } });
    fireEvent.click(screen.getByTestId("link-submit-button"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Password non corretta"));
    expect(auth.setUser).not.toHaveBeenCalled();
    expect(screen.getByText("Collega il tuo account")).toBeInTheDocument();
  });
});
