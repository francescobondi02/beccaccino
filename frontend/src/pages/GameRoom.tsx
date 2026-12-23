import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Bot, Check, Loader2, LogOut, Share2, Users } from "lucide-react";
import { toast } from "sonner";
import AuthErrorState from "@/components/AuthErrorState";
import ConnectionBanner from "@/components/ConnectionBanner";
import Header from "@/components/Header";
import WaitingRoomPlayers from "@/components/rooms/WaitingRoomPlayers";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useWaitingRoom } from "@/hooks/useWaitingRoom";
import { apiPost, ApiError } from "@/lib/api";
import CardsIcon from "@/components/CardsIcon";
import { BOT_TIER_LABELS, type SelectableBotTier } from "@/lib/botTiers";
import { handleActiveRoomConflict } from "@/lib/roomRedirect";
import { waitingRoomSlots } from "@/rooms/waitingRoomState";
import "@/styles/waiting-room.css";

const GameRoom = () => {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const {
    user,
    loading: authLoading,
    error: authError,
    retry: retryAuth,
  } = useAuth({ redirectOnFail: `/?join=${roomCode}` });
  const userId = user?.id ?? null;
  const [isUpdating, setIsUpdating] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const shareButton = useRef<HTMLButtonElement>(null);
  const inviteUrl = `${window.location.origin}/room/${roomCode}`;

  const handleLoadError = useCallback(
    (error: unknown) => {
      if (handleActiveRoomConflict(error, navigate)) return;
      if (error instanceof ApiError) {
        if (error.status === 404) {
          toast.error("La stanza non esiste più");
        } else if (error.status === 403) {
          toast.error("Non sei un giocatore in questa stanza");
        } else {
          toast.error("Errore nel caricamento della stanza");
        }
      } else {
        console.error("Error fetching room:", error);
        toast.error("Impossibile caricare i dati della stanza");
      }
      navigate("/lobby");
    },
    [navigate],
  );

  const handleLeaveError = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 409) {
        toast.error("La partita è già iniziata: ti riportiamo al tavolo.");
        navigate(`/game/${roomCode}`);
        return;
      }
      console.error("Errore nel lasciare la stanza:", error);
      toast.error("Errore nel lasciare la stanza");
    },
    [navigate, roomCode],
  );

  const {
    room,
    isLoading,
    connectionStatus,
    leaveWaitingRoom,
    refreshRoom,
    configureBots,
  } = useWaitingRoom({
    roomCode,
    userId,
    onLoadError: handleLoadError,
    onLeaveError: handleLeaveError,
  });
  const myPlayer =
    room?.players.find((player) => player.userId === userId) ?? null;
  const playerSlots = waitingRoomSlots(room, userId);

  useEffect(() => {
    if (!room?.started || !roomCode) return;

    toast.success("La partita sta per iniziare! Ti portiamo al tavolo.");
    navigate(`/game/${roomCode}`);
  }, [room?.started, navigate, roomCode]);

  const handleReady = async () => {
    if (!myPlayer || !userId || isUpdating) return;
    const isReady = !myPlayer.isReady;

    setIsUpdating(true);
    try {
      const data = await apiPost<{ allReady?: boolean }>(
        `/rooms/${roomCode}/ready`,
        { isReady },
      );
      void refreshRoom();
      toast.success(isReady ? "Sei pronto!" : "Non più pronto");

      if (data.allReady && (room?.players.length === 4 || room?.botTier)) {
        toast.success("Tutti pronti! La partita sta per iniziare...");
      }
    } catch (error) {
      console.error("Error setting ready:", error);
      toast.error(
        error instanceof ApiError && error.status === 503
          ? "Bot non disponibili. Riprova tra poco."
          : error instanceof Error
            ? error.message
            : "Errore nell'impostare lo stato",
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleConfigureBots = async (tier: string | null) => {
    if (isUpdating || room?.started) return;
    setIsUpdating(true);
    try {
      await configureBots(tier);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Errore nella configurazione dei bot",
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleShareLink = async () => {
    if (!navigator.clipboard?.writeText) {
      setInviteOpen(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success("Link di invito copiato!");
    } catch {
      toast.error("Copia automatica non riuscita. Copia il link qui sotto.");
      setInviteOpen(true);
    }
  };

  const handleLeaveRoom = async () => {
    if (await leaveWaitingRoom()) {
      toast.success("Hai lasciato la stanza");
      navigate("/lobby");
    }
  };

  const handleChooseTeam = async (team: number) => {
    if (!userId) return;

    try {
      await apiPost(`/rooms/${roomCode}/choose-team`, { team });
      void refreshRoom();
      toast.success(`Sei nella squadra ${team + 1}!`);
    } catch (error) {
      console.error("Error choosing team:", error);
      toast.error(
        error instanceof Error ? error.message : "Errore nella scelta della squadra",
      );
    }
  };

  if (authError) {
    return <AuthErrorState onRetry={retryAuth} />;
  }

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="bg-gradient-card border-border/50">
          <CardContent className="p-8 text-center">
            <Loader2 className="h-12 w-12 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground text-lg">
              Caricamento stanza...
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="bg-gradient-card border-border/50">
          <CardContent className="p-8 text-center">
            <p className="text-destructive text-lg">Stanza non trovata</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const team0Players = room.players.filter((player) => player.team === 0).length;
  const team1Players = room.players.filter((player) => player.team === 1).length;

  return (
    <div className="circolo-shell">
      <ConnectionBanner status={connectionStatus} />
      <Header onBeforeNavigate={leaveWaitingRoom} />

      <main className="waiting-room-main">
        <div className="waiting-room-heading">
          <div>
            <p className="circolo-kicker">Sala d'attesa · 2 squadre, 4 posti</p>
            <h1>Il tavolo è <em>quasi pronto.</em></h1>
            <p className="text-muted-foreground">Invita gli amici, scegli la squadra e mettiti pronto.</p>
          </div>
          <div className="waiting-room-invite">
            <div>
              <span className="text-xs text-muted-foreground">Codice stanza</span>
              <strong data-testid="room-code-display"><span className="sr-only">Stanza: </span>{roomCode}</strong>
            </div>
            <Button ref={shareButton} variant="outline" onClick={() => void handleShareLink()}>
              <Share2 aria-hidden="true" />
              Condividi link
            </Button>
          </div>
        </div>

        <div className="waiting-room-layout">
          <section aria-labelledby="waiting-players-title" className="waiting-room-players">
            <div className="waiting-room-section-heading">
              <h2 id="waiting-players-title"><Users aria-hidden="true" />Chi c'è al tavolo</h2>
              <span className="text-sm text-muted-foreground">Giocatori: {room.players.length} / 4</span>
            </div>
            {myPlayer?.team === null && (
              <div className="waiting-room-team-choice">
                <p className="text-sm text-muted-foreground">
                  Scegli una squadra prima di poterti mettere pronto
                </p>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => void handleChooseTeam(0)}
                    disabled={team0Players >= 2}
                    data-testid="team-0-button"
                  >
                    Squadra 1 ({team0Players}/2)
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => void handleChooseTeam(1)}
                    disabled={team1Players >= 2}
                    data-testid="team-1-button"
                  >
                    Squadra 2 ({team1Players}/2)
                  </Button>
                </div>
              </div>
            )}
            <WaitingRoomPlayers players={playerSlots} currentUserId={userId} />
          </section>

          <section aria-labelledby="waiting-bots-title" className="waiting-room-bots" aria-busy={isUpdating}>
            <div className="waiting-room-section-heading">
              <h2 id="waiting-bots-title"><Bot aria-hidden="true" />Si parte anche in pochi.</h2>
            </div>
            <p className="text-sm text-muted-foreground">Mancano amici? I bot possono occupare i posti liberi.</p>
            <label className="waiting-room-bot-toggle">
              <span>Completa i posti liberi con bot</span>
              <input
                type="checkbox"
                role="switch"
                checked={Boolean(room.botTier)}
                disabled={room.started}
                aria-disabled={isUpdating}
                onChange={(event) => void handleConfigureBots(event.target.checked ? "medio" : null)}
                aria-describedby="room-bot-description"
              />
            </label>
            <fieldset className="waiting-room-difficulty" disabled={!room.botTier || room.started}>
              <legend>Difficoltà dei bot</legend>
              <div>
                {(Object.keys(BOT_TIER_LABELS) as SelectableBotTier[]).map((tier) => (
                  <label key={tier}>
                    <input
                      type="radio"
                      name="room-bot-tier"
                      value={tier}
                      checked={room.botTier === tier}
                      aria-disabled={isUpdating}
                      onChange={() => void handleConfigureBots(tier)}
                    />
                    <span>{BOT_TIER_LABELS[tier]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <p id="room-bot-description" className="text-sm text-muted-foreground">
              {room.botTier
                ? "I bot entrano quando tutti sono pronti. Fino ad allora, ogni posto resta libero per un amico."
                : "Bot disattivati: aspettiamo quattro giocatori."}
            </p>
            <p className="waiting-room-bot-warning">Ogni modifica ai bot azzera i pronti di tutti.</p>
            {room.botTier && (
              <p className="text-xs text-muted-foreground">La partita conta per la classifica e non si può mettere in pausa.</p>
            )}
          </section>
        </div>

        <div className="waiting-room-footer">
          <div role="status" className="text-sm text-muted-foreground">
            {myPlayer?.team == null
              ? "Scegli una squadra per continuare."
              : myPlayer.isReady
                ? "Sei pronto. Aspettiamo gli altri giocatori."
                : room.botTier
                  ? "Quando tutti sono pronti, si parte. Ai posti liberi pensano i bot."
                  : "Si parte quando tutti e quattro sono pronti."}
          </div>
          <div className="waiting-room-actions">
            <Button
              variant="ghost"
              size="lg"
              className="text-muted-foreground"
              onClick={() => void handleLeaveRoom()}
              data-testid="leave-room-button"
            >
              <LogOut aria-hidden="true" />
              Lascia la stanza
            </Button>
            <Button
              variant={myPlayer?.isReady ? "secondary" : "default"}
              size="lg"
              onClick={() => void handleReady()}
              className="waiting-room-ready"
              disabled={!myPlayer || myPlayer.team === null || isUpdating}
              data-testid="ready-button"
            >
              {isUpdating ? <Loader2 className="animate-spin" aria-hidden="true" /> : myPlayer?.isReady ? <Check aria-hidden="true" /> : <CardsIcon />}
              {isUpdating ? "Preparo il tavolo..." : myPlayer?.isReady ? "Non pronto" : "Sono pronto!"}
            </Button>
          </div>
        </div>
      </main>
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent onCloseAutoFocus={(event) => {
          event.preventDefault();
          shareButton.current?.focus();
        }}>
          <DialogHeader>
            <DialogTitle>Invita i tuoi amici</DialogTitle>
            <DialogDescription>Seleziona e copia il link, oppure condividi il codice {roomCode}.</DialogDescription>
          </DialogHeader>
          <Input aria-label="Link di invito" value={inviteUrl} readOnly onFocus={(event) => event.target.select()} />
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default GameRoom;
