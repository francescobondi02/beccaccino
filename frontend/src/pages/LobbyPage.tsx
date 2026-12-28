import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Zap } from "lucide-react";
import { toast } from "sonner";
import AuthErrorState from "@/components/AuthErrorState";
import Header from "@/components/Header";
import CardLoader from "@/components/CardLoader";
import LobbyActions from "@/components/lobby/LobbyActions";
import NewGameFab from "@/components/lobby/NewGameFab";
import LobbyRoomLists from "@/components/lobby/LobbyRoomLists";
import { useAuth } from "@/hooks/useAuth";
import { useConnectionStatus } from "@/hooks/useConnectionStatus";
import { useLobbyRooms } from "@/hooks/useLobbyRooms";
import { apiPost } from "@/lib/api";
import { handleActiveRoomConflict } from "@/lib/roomRedirect";

const LobbyPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const joinCode = searchParams.get("join");
  const {
    user,
    loading: authLoading,
    error: authError,
    retry: retryAuth,
  } = useAuth({ redirectOnFail: joinCode ? `/?play=1&join=${encodeURIComponent(joinCode)}` : "/?play=1" });
  const userId = user?.id ?? null;
  const [roomCode, setRoomCode] = useState(
    () => searchParams.get("join")?.toUpperCase() ?? "",
  );
  const [resumingRoomCode, setResumingRoomCode] = useState<string | null>(null);
  const [isEnteringRoom, setIsEnteringRoom] = useState(false);
  const roomRequestPending = useRef(false);
  const isConnected = useConnectionStatus() === "connected";
  const {
    availableRooms,
    ordinaryActiveGames,
    pausedPracticeGames,
    isLoading,
  } = useLobbyRooms(userId);

  const handlePractice = () => {
    navigate("/practice");
  };

  const handleResumePractice = async (code: string) => {
    setResumingRoomCode(code);
    try {
      await apiPost<{ success: boolean; paused: boolean }>(
        `/rooms/${code}/resume`,
        {},
      );
      navigate(`/game/${code}`);
    } catch (error) {
      console.error("Error resuming practice room:", error);
      toast.error("Impossibile riprendere l'allenamento");
      setResumingRoomCode(null);
    }
  };

  const enterRoom = async (
    request: () => Promise<string>,
    success: string,
    failure: string,
  ) => {
    if (roomRequestPending.current) return;
    roomRequestPending.current = true;
    setIsEnteringRoom(true);
    try {
      const code = await request();
      toast.success(success);
      navigate(`/room/${code}`);
    } catch (error) {
      if (handleActiveRoomConflict(error, navigate)) return;
      console.error("Error entering room:", error);
      toast.error(error instanceof Error ? error.message : failure);
    } finally {
      roomRequestPending.current = false;
      setIsEnteringRoom(false);
    }
  };

  const handleCreateRoom = () =>
    enterRoom(
      async () => (await apiPost<{ code: string }>("/rooms", {})).code,
      "Stanza creata!",
      "Impossibile creare la stanza",
    );

  const joinRoom = (code: string) =>
    enterRoom(
      async () => {
        await apiPost(`/rooms/${code}/join`);
        return code;
      },
      `Accesso alla stanza ${code}`,
      "Impossibile entrare nella stanza",
    );

  const handleJoinByCode = () => {
    const code = roomCode.trim();
    if (!code) {
      toast.error("Inserisci un codice stanza");
      return;
    }
    void joinRoom(code);
  };

  if (authError) {
    return <AuthErrorState onRetry={retryAuth} />;
  }

  if (authLoading || !user) {
    return <CardLoader label="Verifica sessione" />;
  }

  return (
    <>
      <Header />
      <div className="arcade-lobby">
        <a className="club-skip" href="#main-content">Vai al contenuto</a>
        <main id="main-content" className="arcade-lounge arcade-hub" tabIndex={-1}>
          <div className="arcade-hub-head">
            <span className="club-eyebrow"><Zap size={14} aria-hidden="true" /> PRONTO A GIOCARE?</span>
            <h1>SCEGLI COME <em>GIOCARE.</em></h1>
            <p>Crea una stanza, entra con il codice degli amici o allenati contro i bot.</p>
          </div>
          <div className="arcade-lobby-grid">
            <LobbyActions
              roomCode={roomCode}
              onRoomCodeChange={setRoomCode}
              onCreateRoom={() => void handleCreateRoom()}
              onPractice={handlePractice}
              onJoinByCode={handleJoinByCode}
              disabled={isEnteringRoom}
            />
            <LobbyRoomLists
              availableRooms={availableRooms}
              ordinaryActiveGames={ordinaryActiveGames}
              pausedPracticeGames={pausedPracticeGames}
              isConnected={isConnected}
              isLoading={isLoading}
              resumingRoomCode={resumingRoomCode}
              onJoin={(code) => void joinRoom(code)}
              onOpenGame={({ code, started }) =>
                navigate(`/${started === false ? "room" : "game"}/${code}`)
              }
              onResumePractice={(code) => void handleResumePractice(code)}
            />
          </div>
        </main>
        <NewGameFab
          roomCode={roomCode}
          onRoomCodeChange={setRoomCode}
          onCreateRoom={() => void handleCreateRoom()}
          onPractice={handlePractice}
          onJoinByCode={handleJoinByCode}
          disabled={isEnteringRoom}
        />
      </div>
    </>
  );
};

export default LobbyPage;
