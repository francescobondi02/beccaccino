import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter, Route, Routes, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import GameRoom from "@/pages/GameRoom";
import { ApiError } from "@/lib/api";

const mocks = vi.hoisted(() => {
  type ConnectionStatus = "connected" | "disconnected" | "reconnecting";

  return {
    apiGet: vi.fn<(path: string) => Promise<unknown>>(),
    apiPost: vi.fn(),
    callbacks: {
      roomChanged: null as (() => void) | null,
      joined: null as (() => void) | null,
    },
    statusListeners: new Set<(status: ConnectionStatus) => void>(),
    leaveRoom: vi.fn(),
    unregisterRoom: vi.fn(),
    authOptions: undefined as unknown,
  };
});

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    apiGet: mocks.apiGet,
    apiPost: mocks.apiPost,
  };
});
vi.mock("@/hooks/useAuth", () => ({
  useAuth: (options: unknown) => (mocks.authOptions = options, {
    user: { id: 1, username: "alice" },
    loading: false,
    error: null,
    retry: vi.fn(),
  }),
}));
vi.mock("@/components/Header", () => ({
  default: function Header() {
    const navigate = useNavigate();
    return (
      <div data-testid="header">
        <button onClick={() => navigate("/")}>Gioca</button>
      </div>
    );
  },
}));
vi.mock("@/sockets/roomHandlers", () => ({
  registerRoomHandlers: (
    _roomCode: string,
    onJoined?: () => void,
  ) => {
    mocks.callbacks.joined = onJoined ?? null;
    return mocks.unregisterRoom;
  },
  leaveRoom: mocks.leaveRoom,
}));
vi.mock("@/sockets/socketClient", () => ({
  subscribe: (
    event: string,
    callback: (...args: never[]) => void,
  ) => {
    const key = { room_changed: "roomChanged" }[event] as keyof typeof mocks.callbacks;
    mocks.callbacks[key] = callback;
    return () => {
      mocks.callbacks[key] = null;
    };
  },
  getConnectionStatus: () => "connected",
  onConnectionStatusChange: (
    listener: (
      status: "connected" | "disconnected" | "reconnecting"
    ) => void,
  ) => {
    mocks.statusListeners.add(listener);
    return () => mocks.statusListeners.delete(listener);
  },
}));
vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

const alice = {
  id: 10,
  userId: 1,
  seat: 0,
  team: 0,
  isReady: false,
  user: { id: 1, username: "alice" },
};

const bob = {
  id: 11,
  userId: 2,
  seat: 1,
  team: null,
  isReady: false,
  user: { id: 2, username: "bob" },
};

const carla = { ...bob, id: 12, userId: 3, user: { id: 3, username: "carla" } };

function room(players: unknown[]) {
  return {
    id: 20,
    code: "ROOM",
    started: false,
    finished: false,
    isPractice: false,
    botTier: null,
    pausedAt: null,
    players,
  };
}

async function changeRoom(nextRoom: unknown) {
  mocks.apiGet.mockResolvedValue(nextRoom);
  await act(async () => mocks.callbacks.roomChanged?.());
}

function renderGameRoom() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
    <BrowserRouter>
      <Routes>
        <Route path="/room/:roomCode" element={<GameRoom />} />
        <Route path="/" element={<p>Lobby</p>} />
        <Route path="/lobby" element={<p>Lobby</p>} />
        <Route path="/game/:roomCode" element={<p>Tavolo</p>} />
      </Routes>
    </BrowserRouter>
    </QueryClientProvider>,
  );
}

describe("GameRoom state synchronization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiGet.mockReset();
    mocks.apiPost.mockReset();
    mocks.apiPost.mockResolvedValue({ success: true });
    window.history.replaceState({}, "", "/room/ROOM");
    mocks.statusListeners.clear();
    Object.keys(mocks.callbacks).forEach((key) => {
      mocks.callbacks[key as keyof typeof mocks.callbacks] = null;
    });
  });

  it("refetches the room on room_changed", async () => {
    mocks.apiGet.mockResolvedValue(room([{ ...alice, team: null }, bob]));

    renderGameRoom();

    expect(await screen.findByText("Giocatori: 2 / 4")).toBeInTheDocument();
    expect(screen.getByText("alice")).toBeInTheDocument();
    expect(screen.getByText("bob")).toBeInTheDocument();
    expect(screen.getByTestId("ready-button")).toBeDisabled();

    await changeRoom(room([
      { ...alice, team: 1, isReady: true },
      { ...bob, team: 1, isReady: true },
      carla,
    ]));

    expect(await screen.findByText("carla")).toBeInTheDocument();
    expect(screen.getByText("Giocatori: 3 / 4")).toBeInTheDocument();
    expect(screen.queryByTestId("seat-0-button")).not.toBeInTheDocument();
    expect(screen.getByTestId("ready-button")).toHaveTextContent("Non pronto");
  });

  it("sits on the tapped seat and enables readiness", async () => {
    mocks.apiGet.mockResolvedValueOnce(room([{ ...alice, team: null }, bob]));
    mocks.apiGet.mockResolvedValue(room([{ ...alice, team: 1 }, bob]));
    renderGameRoom();

    fireEvent.click(await screen.findByTestId("seat-1-button"));

    await waitFor(() => expect(mocks.apiPost).toHaveBeenCalledWith(
      "/rooms/ROOM/choose-team", { team: 1, seat: 1 },
    ));
    await waitFor(() => expect(screen.getByTestId("ready-button")).toBeEnabled());
    expect(screen.queryByTestId("seat-1-button")).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Sei nella squadra 2!");
  });

  it("offers a manual invite link and returns focus to sharing when closed", async () => {
    mocks.apiGet.mockResolvedValue(room([alice]));
    renderGameRoom();
    const share = await screen.findByRole("button", { name: "Condividi link" });
    share.focus();
    fireEvent.click(share);

    expect(await screen.findByRole("textbox", { name: "Link di invito" }))
      .toHaveValue(`${window.location.origin}/room/ROOM`);
    fireEvent.click(screen.getByRole("button", { name: "Chiudi" }));

    await waitFor(() => expect(share).toHaveFocus());
  });

  it("configures virtual bots and lets an arriving friend take a placeholder", async () => {
    mocks.apiGet.mockResolvedValue(room([{ ...alice, isReady: true }]));
    mocks.apiPost.mockResolvedValueOnce({ ...room([alice]), botTier: "medio" });
    mocks.apiPost.mockResolvedValue({ ...room([alice]), botTier: "forte" });
    renderGameRoom();
    await screen.findByText("Giocatori: 1 / 4");

    expect(screen.queryByRole("radio", { name: "Facile" })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Studente" })).toBeDisabled();
    fireEvent.click(screen.getByRole("switch", { name: "Completa i posti liberi con bot" }));

    await waitFor(() => expect(mocks.apiPost).toHaveBeenCalledWith(
      "/rooms/ROOM/bots", { tier: "medio" },
    ));
    fireEvent.click(screen.getByRole("radio", { name: "Studente" }));

    await waitFor(() => expect(mocks.apiPost).toHaveBeenCalledWith(
      "/rooms/ROOM/bots", { tier: "forte" },
    ));
    expect(await screen.findAllByText(/bot se resta libero/)).toHaveLength(3);
    expect(screen.getByTestId("ready-button")).toHaveTextContent("Sono pronto!");
    expect(screen.getByText("Giocatori: 1 / 4")).toBeInTheDocument();

    await changeRoom({ ...room([alice, bob]), botTier: "forte" });

    expect(await screen.findByText("bob")).toBeInTheDocument();
    // Bob has not chosen a seat yet, so every free seat is still open and he waits beside the table.
    expect(screen.getAllByText(/bot se resta libero/)).toHaveLength(3);
    expect(screen.getByText("Giocatori: 2 / 4")).toBeInTheDocument();
  });

  it("syncs bot settings and reset readiness from another participant", async () => {
    mocks.apiGet.mockResolvedValue(room([{ ...alice, isReady: true }]));
    renderGameRoom();
    await screen.findByText("Giocatori: 1 / 4");

    await changeRoom({ ...room([alice]), botTier: "medio" });

    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Neonato" })).toBeChecked());
    expect(screen.getByRole("switch", { name: "Completa i posti liberi con bot" })).toBeChecked();
    expect(screen.getAllByText(/bot se resta libero/)).toHaveLength(3);
    expect(screen.getByTestId("ready-button")).toHaveTextContent("Sono pronto!");
  });

  it("disables bots without hiding the available difficulty choices", async () => {
    mocks.apiGet.mockResolvedValue({ ...room([alice]), botTier: "esperto" });
    mocks.apiPost.mockResolvedValue(room([alice]));
    renderGameRoom();

    fireEvent.click(await screen.findByRole("switch", { name: "Completa i posti liberi con bot" }));

    await waitFor(() => expect(mocks.apiPost).toHaveBeenCalledWith(
      "/rooms/ROOM/bots", { tier: null },
    ));
    expect(await screen.findAllByRole("button", { name: /^Siediti nella squadra/ })).toHaveLength(3);
    expect(screen.queryByText(/bot se resta libero/)).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Anziano al bar" })).toBeDisabled();
    expect(screen.getByText("Ogni modifica ai bot azzera i pronti di tutti.")).toBeVisible();
  });

  it("keeps the previous bot setting and reports configuration failures", async () => {
    mocks.apiGet.mockResolvedValue(room([alice]));
    mocks.apiPost.mockRejectedValue(new ApiError(503, "Bot non disponibili"));
    renderGameRoom();

    fireEvent.click(await screen.findByRole("switch", { name: "Completa i posti liberi con bot" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Bot non disponibili"));
    expect(screen.getByRole("switch", { name: "Completa i posti liberi con bot" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Completa i posti liberi con bot" })).toBeEnabled();
  });

  it("keeps difficulty focus while saving and ignores overlapping bot changes", async () => {
    let finishSave!: (value: unknown) => void;
    mocks.apiGet.mockResolvedValue({ ...room([alice]), botTier: "medio" });
    mocks.apiPost.mockReturnValueOnce(new Promise((resolve) => { finishSave = resolve; }));
    renderGameRoom();
    const forte = await screen.findByRole("radio", { name: "Studente" });
    forte.focus();
    fireEvent.click(forte);

    expect(forte).toBeEnabled();
    expect(forte).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("switch", { name: "Completa i posti liberi con bot" }));
    expect(mocks.apiPost).toHaveBeenCalledOnce();

    await act(async () => finishSave({ ...room([alice]), botTier: "forte" }));

    expect(forte).toBeChecked();
    expect(forte).toHaveFocus();
  });

  it("reports unavailable bots and leaves ready controls usable for retry", async () => {
    mocks.apiGet.mockResolvedValue({ ...room([alice]), botTier: "forte" });
    mocks.apiPost.mockRejectedValue(new ApiError(503, "Bot service unavailable"));
    renderGameRoom();
    await screen.findByText("Giocatori: 1 / 4");

    fireEvent.click(screen.getByTestId("ready-button"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(
      "Bot non disponibili. Riprova tra poco.",
    ));
    expect(screen.getByTestId("ready-button")).toBeEnabled();
    expect(screen.getByTestId("ready-button")).toHaveTextContent("Sono pronto!");
  });

  it("hydrates authoritative room state only after the server confirms rejoining", async () => {
    mocks.apiGet.mockImplementation((path) => {
      if (path !== "/rooms/ROOM") {
        return Promise.reject(new Error(`Unexpected request: ${path}`));
      }
      return Promise.resolve(
        mocks.apiGet.mock.calls.length === 1 ? room([alice]) : room([alice, bob]),
      );
    });

    renderGameRoom();
    expect(await screen.findByText("Giocatori: 1 / 4")).toBeInTheDocument();

    act(() => {
      mocks.statusListeners.forEach((listener) => listener("connected"));
    });
    expect(mocks.apiGet).toHaveBeenCalledTimes(1);

    act(() => {
      mocks.statusListeners.forEach((listener) => listener("disconnected"));
    });
    expect(screen.getByText("Connessione persa. Riconnessione automatica...")).toBeInTheDocument();

    act(() => {
      mocks.statusListeners.forEach((listener) => listener("connected"));
    });
    expect(mocks.apiGet).toHaveBeenCalledTimes(1);

    act(() => {
      mocks.callbacks.joined?.();
    });

    expect(await screen.findByText("bob")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText("Giocatori: 2 / 4")).toBeInTheDocument(),
    );
    expect(mocks.apiGet).toHaveBeenCalledTimes(2);
  });

  it("leaves the socket room on an ordinary unmount", async () => {
    mocks.apiGet.mockResolvedValue(room([alice]));

    const { unmount } = renderGameRoom();
    await screen.findByText("Giocatori: 1 / 4");
    unmount();

    expect(mocks.unregisterRoom).toHaveBeenCalledOnce();
    expect(mocks.leaveRoom).toHaveBeenCalledWith("ROOM");
    expect(mocks.apiPost).not.toHaveBeenCalled();
  });

  it("removes persistent membership when Gioca leaves the waiting room", async () => {
    mocks.apiGet.mockResolvedValue(room([{ ...alice, isReady: true }, bob]));
    renderGameRoom();
    await screen.findByText("Giocatori: 2 / 4");

    fireEvent.click(screen.getByRole("button", { name: "Gioca" }));

    expect(await screen.findByText("Lobby")).toBeInTheDocument();
    await waitFor(() => expect(mocks.apiPost).toHaveBeenCalledWith(
      "/rooms/ROOM/leave",
      { onlyIfWaiting: true },
    ));
    expect(mocks.apiPost).toHaveBeenCalledOnce();
  });

  it("does not send a second departure after explicitly leaving", async () => {
    mocks.apiGet.mockResolvedValue(room([alice, bob]));
    renderGameRoom();
    await screen.findByText("Giocatori: 2 / 4");

    fireEvent.click(screen.getByTestId("leave-room-button"));

    expect(await screen.findByText("Lobby")).toBeInTheDocument();
    expect(mocks.apiPost).toHaveBeenCalledWith("/rooms/ROOM/leave", { onlyIfWaiting: true });
    expect(mocks.apiPost).toHaveBeenCalledOnce();
  });

  it("reports an unsuccessful automatic departure", async () => {
    mocks.apiGet.mockResolvedValue(room([alice, bob]));
    mocks.apiPost.mockRejectedValue(new Error("Network unavailable"));
    renderGameRoom();
    await screen.findByText("Giocatori: 2 / 4");

    fireEvent.click(screen.getByRole("button", { name: "Gioca" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(
      "Errore nel lasciare la stanza",
    ));
  });

  it("returns to the game if it starts before automatic departure completes", async () => {
    mocks.apiGet.mockResolvedValue(room([alice, bob]));
    mocks.apiPost.mockRejectedValue(
      new ApiError(409, "Cannot leave an active multiplayer game"),
    );
    renderGameRoom();
    await screen.findByText("Giocatori: 2 / 4");

    fireEvent.click(screen.getByRole("button", { name: "Gioca" }));

    expect(await screen.findByText("Tavolo")).toBeInTheDocument();
    expect(mocks.apiPost).toHaveBeenCalledOnce();
  });

  it("joins through an invite link before subscribing to the room", async () => {
    let finishJoin!: (value: unknown) => void;
    mocks.apiGet
      .mockRejectedValueOnce(new ApiError(403, "Not a player"))
      .mockResolvedValue(room([alice, bob]));
    mocks.apiPost.mockReturnValueOnce(new Promise((resolve) => { finishJoin = resolve; }));
    renderGameRoom();

    await waitFor(() => expect(mocks.apiPost).toHaveBeenCalledWith("/rooms/ROOM/join"));
    expect(mocks.callbacks.joined).toBeNull();
    await act(async () => finishJoin(room([alice, bob])));

    expect(await screen.findByText("Giocatori: 2 / 4")).toBeInTheDocument();
    expect(mocks.callbacks.joined).toEqual(expect.any(Function));
    expect(mocks.authOptions).toEqual({ redirectOnFail: "/?join=ROOM" });
  });

  it("sends an invited player already seated elsewhere to that game", async () => {
    mocks.apiGet.mockRejectedValue(new ApiError(403, "Not a player"));
    mocks.apiPost.mockRejectedValue(
      new ApiError(409, "Already in a room", { error: "Already in a room", activeRoomCode: "LIVE01" }),
    );
    renderGameRoom();

    expect(await screen.findByText("Tavolo")).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith("Sei già in una partita attiva");
  });

  it("does not try to leave a room that failed to load", async () => {
    mocks.apiGet.mockRejectedValue(new ApiError(404, "Room not found"));
    renderGameRoom();

    expect(await screen.findByText("Lobby")).toBeInTheDocument();
    expect(mocks.apiPost).not.toHaveBeenCalled();
  });

  it("goes to the table when room_changed reports the start, keeping socket membership", async () => {
    mocks.apiGet.mockResolvedValue(room([alice]));

    renderGameRoom();
    await screen.findByText("Giocatori: 1 / 4");

    await changeRoom({ ...room([alice]), started: true });

    expect(await screen.findByText("Tavolo")).toBeInTheDocument();
    expect(mocks.unregisterRoom).toHaveBeenCalledOnce();
    expect(mocks.leaveRoom).not.toHaveBeenCalled();
    expect(mocks.apiPost).not.toHaveBeenCalled();
  });

  it("preserves an already-started game loaded without a socket start event", async () => {
    mocks.apiGet.mockResolvedValue({ ...room([alice]), started: true });
    const { unmount } = renderGameRoom();
    await screen.findByText("Tavolo");

    window.history.pushState({}, "", "/game/ROOM");
    unmount();

    expect(mocks.apiPost).not.toHaveBeenCalled();
    expect(mocks.leaveRoom).not.toHaveBeenCalled();
  });
});
