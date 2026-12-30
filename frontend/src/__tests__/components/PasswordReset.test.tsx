import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthDialog from "@/components/AuthDialog";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import ResetPassword from "@/pages/ResetPassword";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ setUser: vi.fn() }) }));
vi.mock("@/lib/googleClientId", () => ({ GOOGLE_CLIENT_ID: undefined }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const fetchMock = vi.fn<typeof fetch>();
const answer = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const lastBody = () => JSON.parse(fetchMock.mock.calls.at(-1)![1]!.body as string);

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock;
});
afterEach(() => window.history.replaceState(null, "", "/"));

describe("Forgot password", () => {
  it("asks for a link and confirms without saying whether the account exists", async () => {
    fetchMock.mockResolvedValue(answer(202, { status: "sent" }));
    render(<ForgotPasswordForm />);

    fireEvent.change(screen.getByTestId("forgot-email-input"), { target: { value: " Alice@Example.com " } });
    await act(async () => { fireEvent.click(screen.getByTestId("forgot-submit")); });

    expect(fetchMock.mock.calls[0][0]).toBe("/api/users/forgot-password");
    expect(lastBody()).toEqual({ email: "Alice@Example.com" });
    expect(screen.getByTestId("forgot-sent")).toHaveTextContent("Se esiste un account");
    expect(screen.getByRole("button", { name: /Invia di nuovo tra/ })).toBeDisabled();
  });

  it("rejects a malformed email without calling the server, and explains a rate limit", async () => {
    render(<ForgotPasswordForm />);
    fireEvent.change(screen.getByTestId("forgot-email-input"), { target: { value: "nope" } });
    await act(async () => { fireEvent.click(screen.getByTestId("forgot-submit")); });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("email valida");

    fetchMock.mockResolvedValue(answer(429, { error: "Too many requests" }));
    fireEvent.change(screen.getByTestId("forgot-email-input"), { target: { value: "a@b.it" } });
    await act(async () => { fireEvent.click(screen.getByTestId("forgot-submit")); });
    expect(screen.getByRole("alert")).toHaveTextContent("Troppe richieste");
  });

  it("is reachable from the login view and goes back", () => {
    render(<AuthDialog open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByTestId("email-input"), { target: { value: "a@b.it" } });
    fireEvent.click(screen.getByTestId("forgot-link"));
    expect(screen.getByTestId("forgot-email-input")).toHaveValue("a@b.it");
    fireEvent.click(screen.getByTestId("forgot-back"));
    expect(screen.getByTestId("auth-submit-button")).toBeInTheDocument();
  });

  it("shows the privacy note only when registering", () => {
    render(<AuthDialog open onOpenChange={vi.fn()} />);
    expect(screen.queryByTestId("forgot-link")).toBeInTheDocument();
    expect(screen.queryByTestId("auth-privacy-note")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("toggle-auth-mode"));
    expect(screen.getByTestId("auth-privacy-note")).toHaveTextContent("almeno 14 anni");
    expect(screen.queryByTestId("forgot-link")).not.toBeInTheDocument();
  });
});

describe("Reset password page", () => {
  const open = (query = "?token=" + "a".repeat(43)) => {
    window.history.replaceState(null, "", `/reset-password${query}`);
    render(<MemoryRouter><ResetPassword /></MemoryRouter>);
  };
  const fill = (password: string, confirm: string) => {
    fireEvent.change(screen.getByTestId("reset-password-input"), { target: { value: password } });
    fireEvent.change(screen.getByTestId("reset-confirm-input"), { target: { value: confirm } });
  };

  it("sends the token and the new password, then removes the token from the address bar", async () => {
    fetchMock.mockResolvedValue(answer(200, { status: "reset" }));
    open();
    expect(window.location.search).toBe("");

    fill("brand-new-pass", "brand-new-pass");
    await act(async () => { fireEvent.click(screen.getByTestId("reset-submit")); });

    expect(lastBody()).toEqual({ token: "a".repeat(43), password: "brand-new-pass" });
    expect(screen.getByText("Fatto!")).toBeInTheDocument();
  });

  it("checks the two passwords match and are long enough before asking the server", async () => {
    open();
    fill("brand-new-pass", "different-pass");
    await act(async () => { fireEvent.click(screen.getByTestId("reset-submit")); });
    expect(screen.getByRole("alert")).toHaveTextContent("non coincidono");
    fill("abc", "abc");
    await act(async () => { fireEvent.click(screen.getByTestId("reset-submit")); });
    expect(screen.getByRole("alert")).toHaveTextContent("almeno 6");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("offers a new link when the link is expired or missing", async () => {
    fetchMock.mockResolvedValue(answer(400, { error: "This link is invalid or has expired" }));
    open();
    fill("brand-new-pass", "brand-new-pass");
    await act(async () => { fireEvent.click(screen.getByTestId("reset-submit")); });
    expect(screen.getByText("Link scaduto")).toBeInTheDocument();
    expect(screen.getByTestId("forgot-email-input")).toBeInTheDocument();
  });

  it("shows the expired screen at once without a token", async () => {
    open("");
    await waitFor(() => expect(screen.getByText("Link scaduto")).toBeInTheDocument());
  });
});
