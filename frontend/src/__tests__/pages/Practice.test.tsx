import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Practice from "@/pages/Practice";

const mocks = vi.hoisted(() => ({ apiPost: vi.fn(), navigate: vi.fn() }));
vi.mock("@/lib/api", async () => ({
  ...(await vi.importActual<typeof import("@/lib/api")>("@/lib/api")),
  apiPost: mocks.apiPost,
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: 1, username: "alice" }, loading: false, error: null, retry: vi.fn() }),
}));
vi.mock("@/components/Header", () => ({ default: () => <header /> }));
vi.mock("react-router-dom", async () => ({
  ...(await vi.importActual<typeof import("react-router-dom")>("react-router-dom")),
  useNavigate: () => mocks.navigate,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

describe("Practice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiPost.mockResolvedValue({ code: "ABC123" });
  });

  it("starts with Studente and sends the chosen difficulty", async () => {
    render(<MemoryRouter><Practice /></MemoryRouter>);
    expect(screen.getByRole("radio", { name: "Studente" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Anziano al bar" }));
    fireEvent.click(screen.getByTestId("start-practice-button"));
    await waitFor(() => expect(mocks.apiPost).toHaveBeenCalledWith("/rooms/practice", { tier: "esperto" }));
    expect(mocks.navigate).toHaveBeenCalledWith("/game/ABC123");
  });

  it("shows you with a bot partner against two bot opponents", () => {
    render(<MemoryRouter><Practice /></MemoryRouter>);
    expect(screen.getByText("Bot socio")).toBeInTheDocument();
    expect(screen.getAllByText("Bot avversario")).toHaveLength(2);
  });
});
