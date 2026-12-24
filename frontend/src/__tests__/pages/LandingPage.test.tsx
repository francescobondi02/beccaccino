import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LandingPage from "@/pages/LandingPage";

const auth = vi.hoisted(() => ({
  user: null as { id: number; username: string } | null,
  loading: false,
  error: null,
  retry: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/components/Header", () => ({ default: () => <header /> }));
vi.mock("@/components/AuthDialog", () => ({
  default: ({ open, onAuthenticated }: { open: boolean; onAuthenticated: () => void }) =>
    open ? <button onClick={onAuthenticated}>Conferma accesso</button> : null,
}));

function Destination() {
  const { search } = useLocation();
  return <p>Lobby{search}</p>;
}

function renderLanding(path = "/") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/lobby" element={<Destination />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("LandingPage", () => {
  beforeEach(() => {
    auth.user = null;
  });

  it("keeps the landing page accessible to signed-in players without room controls", () => {
    auth.user = { id: 1, username: "alice" };
    renderLanding();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("NON È SOLO FORTUNA.");
    expect(screen.queryByTestId("create-room-button")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("hero-primary-action"));
    expect(screen.getByText("Lobby")).toBeInTheDocument();
  });

  it("names the product Beccaccino Online above the headline", () => {
    renderLanding();
    expect(screen.getByText("BECCACCINO").parentElement).toHaveTextContent("BECCACCINOONLINE");
  });

  it("continues to rooms after signing in from the play button", () => {
    renderLanding();
    fireEvent.click(screen.getByTestId("hero-primary-action"));
    fireEvent.click(screen.getByRole("button", { name: "Conferma accesso" }));
    expect(screen.getByText("Lobby")).toBeInTheDocument();
  });

  it("links directly to Wikipedia rules without opening an in-app dialog", () => {
    renderLanding();
    const rules = screen.getByRole("link", { name: /Come si gioca/ });
    expect(rules).toHaveAttribute("href", "https://it.wikipedia.org/wiki/Marafone#Regole");
    expect(rules).toHaveAttribute("target", "_blank");
    expect(rules).toHaveAccessibleName(/Wikipedia.*nuova scheda/);
    fireEvent.click(rules);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("uses the same play action for both landing calls to action", () => {
    auth.user = { id: 1, username: "alice" };
    renderLanding();
    const actions = screen.getAllByRole("button", { name: "FAMMI GIOCARE" });
    expect(actions).toHaveLength(2);
    fireEvent.click(actions[1]);
    expect(screen.getByText("Lobby")).toBeInTheDocument();
  });

  it("preserves invitation codes through sign-in", () => {
    renderLanding("/?join=ABC123");
    fireEvent.click(screen.getByRole("button", { name: "Conferma accesso" }));
    expect(screen.getByText("Lobby?join=ABC123")).toBeInTheDocument();
  });

  it("forwards legacy invitation links for signed-in players", () => {
    auth.user = { id: 1, username: "alice" };
    renderLanding("/?join=ABC123");
    expect(screen.getByText("Lobby?join=ABC123")).toBeInTheDocument();
  });

  it("opens sign-in for a protected lobby link", () => {
    renderLanding("/?play=1");
    expect(screen.getByRole("button", { name: "Conferma accesso" })).toBeInTheDocument();
  });
});
