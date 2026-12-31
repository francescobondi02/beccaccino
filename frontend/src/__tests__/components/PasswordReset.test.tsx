import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AuthDialog from "@/components/AuthDialog";

const auth = vi.hoisted(() => ({ setUser: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/googleClientId", () => ({ GOOGLE_CLIENT_ID: undefined }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const fetchMock = vi.fn<typeof fetch>();
const answer = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const calls = () => fetchMock.mock.calls.map(([url, init]) => ({ url: String(url), body: init?.body ? JSON.parse(init.body as string) : undefined }));

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockReset();
  global.fetch = fetchMock;
});

// Opens the dialog on the reset flow, with an email already typed in the login form.
async function openFlow(email = "alice@example.com") {
  render(<AuthDialog open onOpenChange={vi.fn()} />);
  fireEvent.change(screen.getByTestId("email-input"), { target: { value: email } });
  fireEvent.click(screen.getByTestId("forgot-link"));
}
const typeCode = (code: string) => fireEvent.change(screen.getByTestId("otp-input"), { target: { value: code } });

describe("Password reset flow", () => {
  it("goes from email to code to new password and signs the person in", async () => {
    fetchMock
      .mockResolvedValueOnce(answer(202, { status: "sent" }))
      .mockResolvedValueOnce(answer(200, { ticket: "t".repeat(43) }))
      .mockResolvedValueOnce(answer(200, { id: 7, username: "alice" }));
    await openFlow();

    expect(screen.getByTestId("reset-email-input")).toHaveValue("alice@example.com");
    await act(async () => { fireEvent.click(screen.getByTestId("reset-send")); });
    expect(screen.getByText("Controlla la posta")).toBeInTheDocument();

    const otp = screen.getByTestId("otp-input");
    expect(otp).toHaveAttribute("autocomplete", "one-time-code");
    expect(otp).toHaveAttribute("inputmode", "numeric");
    await act(async () => { typeCode("48a2 916"); });
    expect(calls()[1]).toEqual({ url: "/api/users/reset-password/verify", body: { email: "alice@example.com", code: "482916" } });

    fireEvent.change(screen.getByTestId("reset-password-input"), { target: { value: "brand-new-pass" } });
    await act(async () => { fireEvent.click(screen.getByTestId("reset-save")); });
    expect(calls()[2]).toEqual({ url: "/api/users/reset-password", body: { ticket: "t".repeat(43), password: "brand-new-pass" } });
    expect(auth.setUser).toHaveBeenCalledWith({ id: 7, username: "alice" });
  });

  it("checks the email first and keeps non-digits out of the code", async () => {
    await openFlow("nope");
    await act(async () => { fireEvent.click(screen.getByTestId("reset-send")); });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("email valida");
  });

  it("clears the cells and explains a wrong code, and offers a new one only after the wait", async () => {
    fetchMock.mockResolvedValueOnce(answer(202)).mockResolvedValueOnce(answer(400, { error: "This code is invalid or has expired" }));
    await openFlow();
    await act(async () => { fireEvent.click(screen.getByTestId("reset-send")); });
    expect(screen.getByTestId("reset-resend")).toBeDisabled();

    await act(async () => { typeCode("000000"); });
    expect(screen.getByRole("alert")).toHaveTextContent("Codice non valido o scaduto");
    expect(screen.getByTestId("otp-input")).toHaveValue("");
  });

  it("explains a rate limit on the first step", async () => {
    fetchMock.mockResolvedValueOnce(answer(429, { error: "Too many requests" }));
    await openFlow();
    await act(async () => { fireEvent.click(screen.getByTestId("reset-send")); });
    expect(screen.getByRole("alert")).toHaveTextContent("Troppi tentativi");
  });

  it("goes back one step at a time and out of the flow", async () => {
    fetchMock.mockResolvedValueOnce(answer(202));
    await openFlow();
    await act(async () => { fireEvent.click(screen.getByTestId("reset-send")); });
    fireEvent.click(screen.getByTestId("reset-back"));
    expect(screen.getByTestId("reset-email-input")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("reset-back"));
    expect(screen.getByTestId("auth-submit-button")).toBeInTheDocument();
  });

  it("shows the privacy note only when registering", () => {
    render(<AuthDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByTestId("forgot-link")).toBeInTheDocument();
    expect(screen.queryByTestId("auth-privacy-note")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("toggle-auth-mode"));
    expect(screen.getByTestId("auth-privacy-note")).toHaveTextContent("almeno 14 anni");
    expect(screen.queryByTestId("forgot-link")).not.toBeInTheDocument();
  });
});
