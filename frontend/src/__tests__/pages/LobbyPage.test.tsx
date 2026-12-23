import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import LobbyPage from "@/pages/LobbyPage";

const mocks = vi.hoisted(() => ({
  apiGet: vi.fn<(path: string) => Promise<unknown>>(),
  apiPost: vi.fn(),
  auth: {
    user: { id: 1, username: "alice" } as {
      id: number;
      username: string;
    } | null,
    loading: false,
    error: null as Error | null,
    retry: vi.fn(),
  },
  navigate: vi.fn(),
  unregisterLobby: vi.fn(),
  leaveLobby: vi.fn(),
  reconnectLobby: null as (() => void) | null,
  lobbyChanged: null as (() => void) | null,
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    apiGet: mocks.apiGet,
    apiPost: mocks.apiPost,
  };
});
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => mocks.auth,
}));
vi.mock("@/hooks/useConnectionStatus", () => ({
  useConnectionStatus: () => "connected",
}));
vi.mock("@/components/Header", () => ({
  default: () => <div data-testid="header" />,
}));
vi.mock("@/sockets/lobbyHandlers", () => ({
  registerLobbyHandlers: (onReconnect: () => void) => {
    mocks.reconnectLobby = onReconnect;
    return mocks.unregisterLobby;
  },
  leaveLobby: mocks.leaveLobby,
}));
vi.mock("@/sockets/socketClient", () => ({
  subscribe: (_event: string, listener: () => void) => {
    mocks.lobbyChanged = listener;
    return vi.fn();
  },
}));
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>(
    "react-router-dom",
  );
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
  };
});
vi.mock("sonner", () => ({
  toast: mocks.toast,
}));

function renderLobby(path = "/lobby") {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <LobbyPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });
  return { promise, resolve, reject };
}

describe("LobbyPage room commands", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiGet.mockReset();
    mocks.apiPost.mockReset();
    mocks.reconnectLobby = null;
    mocks.lobbyChanged = null;
    mocks.auth.user = { id: 1, username: "alice" };
    mocks.auth.loading = false;
    mocks.auth.error = null;
    mocks.apiGet.mockResolvedValue({
      availableRooms: [{ id: 10, code: "LIST01", players: [] }],
      activeGames: [],
    });
  });

  it("shows a focused room hub without the landing presentation", async () => {
    mocks.apiPost.mockResolvedValue({ code: "NEW123" });
    renderLobby();
    expect(screen.getByRole("heading", { level: 1, name: "SCEGLI COME GIOCARE." })).toBeInTheDocument();
    expect(screen.queryByTestId("hero-primary-action")).not.toBeInTheDocument();
    expect(screen.queryByText(/dati demo|tavoli dimostrativi/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^(Pausa|Attiva) effetti$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Classifica/ })).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Stanze disponibili" })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("create-room-button"));
    await waitFor(() => expect(mocks.apiPost).toHaveBeenCalledWith("/rooms", {}));
    expect(mocks.navigate).toHaveBeenCalledWith("/room/NEW123");
  });

  it("does not render or fetch rooms when signed out", () => {
    mocks.auth.user = null;
    renderLobby();
    expect(screen.getByRole("status", { name: "Verifica sessione" })).toBeInTheDocument();
    expect(screen.queryByTestId("create-room-button")).not.toBeInTheDocument();
    expect(screen.queryByTestId("room-code-input")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Le tue stanze" })).not.toBeInTheDocument();
    expect(mocks.apiGet).not.toHaveBeenCalled();
    expect(mocks.reconnectLobby).toBeNull();
    expect(screen.queryByRole("link", { name: /Classifica/ })).not.toBeInTheDocument();
  });

  it("keeps an invitation code from a signed-out room link for after sign-in", () => {
    mocks.auth.user = null;
    const view = renderLobby("/lobby?join=abc123");
    mocks.auth.user = { id: 1, username: "alice" };
    view.rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/lobby?join=abc123"]}>
          <LobbyPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByRole("textbox", { name: "Codice stanza" })).toHaveValue("ABC123");
  });

  it("sends one room command at a time", async () => {
    const created = deferred<{ code: string }>();
    mocks.apiPost.mockReturnValue(created.promise);
    renderLobby();

    fireEvent.click(screen.getByTestId("create-room-button"));
    fireEvent.change(screen.getByTestId("room-code-input"), { target: { value: "ABC123" } });
    fireEvent.click(screen.getByTestId("join-by-code-button"));

    expect(mocks.apiPost).toHaveBeenCalledOnce();
    expect(screen.getByTestId("create-room-button")).toBeDisabled();
    expect(screen.getByTestId("join-by-code-button")).toBeDisabled();
    await act(async () => created.resolve({ code: "NEW123" }));
    expect(mocks.navigate).toHaveBeenCalledWith("/room/NEW123");
  });

  it("submits invitation codes through the native form", async () => {
    mocks.apiPost.mockResolvedValue({});
    renderLobby();
    const input = screen.getByRole("textbox", { name: "Codice stanza" });
    fireEvent.change(input, { target: { value: "abc123" } });
    expect(input).toHaveValue("ABC123");
    fireEvent.submit(input.closest("form")!);
    await waitFor(() => expect(mocks.apiPost).toHaveBeenCalledWith("/rooms/ABC123/join"));
    expect(mocks.navigate).toHaveBeenCalledWith("/room/ABC123");
  });

  it("joins listed and typed rooms through the same API contract", async () => {
    mocks.apiPost.mockResolvedValue({});
    renderLobby();

    fireEvent.change(screen.getByTestId("room-code-input"), {
      target: { value: " ab12 " },
    });
    fireEvent.click(screen.getByTestId("join-by-code-button"));

    await waitFor(() =>
      expect(mocks.apiPost).toHaveBeenCalledWith("/rooms/AB12/join"),
    );
    expect(mocks.navigate).toHaveBeenCalledWith("/room/AB12");

    fireEvent.click(await screen.findByRole("button", { name: "Entra" }));

    await waitFor(() =>
      expect(mocks.apiPost).toHaveBeenCalledWith("/rooms/LIST01/join"),
    );
    expect(mocks.navigate).toHaveBeenCalledWith("/room/LIST01");
  });

  it("redirects active-room conflicts instead of showing a generic error", async () => {
    mocks.apiPost.mockRejectedValue(
      new ApiError(409, "Already playing", { error: "Already playing", activeRoomCode: "LIVE01" }),
    );
    renderLobby();

    fireEvent.click(screen.getByTestId("create-room-button"));

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith("/game/LIVE01"),
    );
    expect(mocks.toast.error).toHaveBeenCalledWith(
      "Sei già in una partita attiva",
    );
  });

  it("keeps ordinary join failures separate from conflict redirects", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    mocks.apiPost.mockRejectedValue(new Error("Join unavailable"));
    renderLobby();

    fireEvent.change(screen.getByTestId("room-code-input"), {
      target: { value: "ROOM01" },
    });
    fireEvent.click(screen.getByTestId("join-by-code-button"));

    await waitFor(() =>
      expect(mocks.toast.error).toHaveBeenCalledWith("Join unavailable"),
    );
    expect(mocks.navigate).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("validates an empty typed code before sending a request", async () => {
    renderLobby();
    await screen.findByRole("button", { name: "Entra" });

    fireEvent.click(screen.getByTestId("join-by-code-button"));

    expect(mocks.toast.error).toHaveBeenCalledWith(
      "Inserisci un codice stanza",
    );
    expect(mocks.apiPost).not.toHaveBeenCalled();
  });

  it("reopens unstarted rooms in the waiting room and started ones at the table", async () => {
    mocks.apiGet.mockResolvedValue({
      availableRooms: [],
      activeGames: [
        { id: 20, code: "WAIT01", players: [], isPractice: false, pausedAt: null, started: false },
        { id: 21, code: "LIVE01", players: [], isPractice: false, pausedAt: null, started: true },
      ],
    });
    renderLobby();

    const [waiting, live] = await screen.findAllByRole("button", { name: "Rientra" });
    fireEvent.click(waiting);
    fireEvent.click(live);

    expect(mocks.navigate).toHaveBeenNthCalledWith(1, "/room/WAIT01");
    expect(mocks.navigate).toHaveBeenNthCalledWith(2, "/game/LIVE01");
  });

  it("separates paused practice games and resumes before navigating", async () => {
    mocks.apiGet.mockResolvedValue({
      availableRooms: [{ id: 10, code: "LIST01", players: [] }],
      activeGames: [
        {
          id: 20,
          code: "PAUSE1",
          players: [],
          isPractice: true,
          pausedAt: "2026-08-27T18:00:00.000Z",
        },
        {
          id: 21,
          code: "ACTIVE",
          players: [],
          isPractice: true,
          pausedAt: null,
        },
      ],
    });
    let resolveResume: (() => void) | undefined;
    mocks.apiPost.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveResume = () => resolve({ success: true, paused: false });
        }),
    );

    renderLobby();

    const pausedSection = (
      await screen.findByRole("heading", {
        name: "Allenamenti in pausa",
      })
    ).parentElement;
    const activeSection = screen.getByRole("heading", {
      name: "Partite in corso",
    }).parentElement;

    expect(pausedSection).not.toBeNull();
    expect(activeSection).not.toBeNull();
    expect(within(pausedSection!).getByText("PAUSE1")).toBeInTheDocument();
    expect(within(activeSection!).queryByText("PAUSE1")).not.toBeInTheDocument();
    expect(within(activeSection!).getByText("ACTIVE")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Stanze disponibili" }),
    ).toBeInTheDocument();

    fireEvent.click(
      within(pausedSection!).getByRole("button", { name: "Riprendi" }),
    );

    expect(mocks.apiPost).toHaveBeenCalledWith("/rooms/PAUSE1/resume", {});
    expect(mocks.navigate).not.toHaveBeenCalled();

    await act(async () => {
      resolveResume?.();
    });

    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith("/game/PAUSE1"),
    );
  });

  it("refetches rooms on lobby_changed and on reconnect", async () => {
    mocks.apiGet.mockResolvedValue({ availableRooms: [], activeGames: [{ id: 20, code: "PRACT1", players: [], isPractice: true, pausedAt: null }] });
    renderLobby();
    await screen.findByText("PRACT1");

    mocks.apiGet.mockResolvedValue({ availableRooms: [], activeGames: [{ id: 20, code: "PRACT1", players: [], isPractice: true, pausedAt: "2026-08-27T18:00:00.000Z" }] });
    await act(async () => mocks.lobbyChanged?.());
    expect(
      await screen.findByRole("heading", { name: "Allenamenti in pausa" }),
    ).toBeInTheDocument();

    mocks.apiGet.mockResolvedValue({ availableRooms: [], activeGames: [] });
    await act(async () => mocks.lobbyChanged?.());
    await waitFor(() => expect(screen.queryByText("PRACT1")).not.toBeInTheDocument());

    mocks.apiGet.mockResolvedValue({ availableRooms: [], activeGames: [{ id: 20, code: "MISSED", players: [], isPractice: true, pausedAt: "2026-08-27T19:00:00.000Z" }] });
    await act(async () => mocks.reconnectLobby?.());

    expect(await screen.findByText("MISSED")).toBeInTheDocument();
  });

  it("keeps rooms visible while a refetch is pending", async () => {
    mocks.apiGet.mockResolvedValue({ availableRooms: [], activeGames: [{ id: 20, code: "VISIBLE", players: [], isPractice: true, pausedAt: null }] });
    renderLobby();
    await screen.findByText("VISIBLE");

    const pendingFetch = deferred<unknown>();
    mocks.apiGet.mockReturnValueOnce(pendingFetch.promise);
    act(() => mocks.lobbyChanged?.());

    expect(screen.getByText("VISIBLE")).toBeInTheDocument();
    expect(screen.queryByText("Caricamento stanze...")).not.toBeInTheDocument();

    await act(async () => pendingFetch.resolve({ availableRooms: [], activeGames: [{ id: 20, code: "VISIBLE", players: [], isPractice: true, pausedAt: null }] }));
  });

  it("ignores a room fetch failure after unmount", async () => {
    const roomFetch = deferred<unknown>();
    mocks.apiGet.mockReturnValueOnce(roomFetch.promise);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    const { unmount } = renderLobby();
    await waitFor(() => expect(mocks.apiGet).toHaveBeenCalledTimes(1));
    unmount();

    await act(async () => {
      roomFetch.reject(new Error("late room failure"));
    });

    expect(consoleError).not.toHaveBeenCalled();
    expect(mocks.toast.error).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("ignores an older room response that finishes after a newer refresh", async () => {
    const olderFetch = deferred<unknown>();
    const reconnectFetch = deferred<unknown>();
    renderLobby();
    await screen.findByText("LIST01");
    mocks.apiGet
      .mockReturnValueOnce(olderFetch.promise)
      .mockReturnValueOnce(reconnectFetch.promise);

    act(() => mocks.lobbyChanged?.());
    act(() => mocks.reconnectLobby?.());

    await act(async () => {
      reconnectFetch.resolve({
        availableRooms: [],
        activeGames: [
          {
            id: 23,
            code: "CURRENT",
            players: [],
            isPractice: true,
            pausedAt: "2026-08-27T21:00:00.000Z",
          },
        ],
      });
    });
    expect(await screen.findByText("CURRENT")).toBeInTheDocument();

    await act(async () => {
      olderFetch.resolve({
        availableRooms: [],
        activeGames: [
          {
            id: 24,
            code: "STALE",
            players: [],
            isPractice: true,
            pausedAt: null,
          },
        ],
      });
    });

    expect(screen.getByText("CURRENT")).toBeInTheDocument();
    expect(screen.queryByText("STALE")).not.toBeInTheDocument();
  });
});
