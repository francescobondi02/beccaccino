import { useRef, type MouseEvent, type ReactNode } from "react";
import { ArrowRight, Bot, Hash, Loader2, Pause, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { initials } from "@/lib/utils";
import Skeleton from "@/components/Skeleton";
import type { Room } from "@contract/rooms";

interface LobbyRoomListsProps {
  availableRooms: Room[];
  ordinaryActiveGames: Room[];
  pausedPracticeGames: Room[];
  isConnected: boolean;
  isLoading: boolean;
  resumingRoomCode: string | null;
  onJoin: (roomCode: string) => void;
  onOpenGame: (game: Room) => void;
  onResumePractice: (roomCode: string) => void;
}

function RoomRow({ code, tone, badge, players, note, action }: {
  code: string;
  tone: "open" | "live" | "paused";
  badge?: string;
  players?: Room["players"];
  note?: string;
  action: ReactNode;
}) {
  const row = useRef<HTMLElement>(null);
  // The whole row is the button: a press anywhere that is not already on a control presses the row's action.
  const activate = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest("button, a")) return;
    row.current?.querySelector<HTMLButtonElement>(".arcade-room-action button:not(:disabled)")?.click();
  };
  return (
    <article ref={row} onClick={activate} className="arcade-room-row" data-tone={tone} aria-label={`Stanza ${code}`}>
      <div className="arcade-room-identity">
        <span className="arcade-room-icon" aria-hidden="true">{tone === "paused" ? <Bot size={22} /> : <Hash size={22} />}</span>
        <div>
          <div className="arcade-room-code">
            <strong>{code}</strong>
            {badge && <span className="arcade-room-badge">{badge}</span>}
          </div>
          {players && players.length > 0 && (
            <p className="arcade-room-players">
              {players.map((player) => player.user.username).join(", ")}
            </p>
          )}
        </div>
      </div>
      <div className="arcade-room-capacity">
        <div className="arcade-room-seats">
          {players ? (
            <>
              {[0, 1, 2, 3].map((slot) => {
                const player = players[slot];
                return (
                  <i key={slot} className="arcade-room-chip" aria-hidden="true" data-team={player?.team ?? undefined} data-empty={player ? undefined : ""} title={player?.user.username}>
                    {player ? initials(player.user.username) : "+"}
                  </i>
                );
              })}
              <span>{players.length} / 4 giocatori</span>
            </>
          ) : (
            <><Bot className="h-3.5 w-3.5" aria-hidden="true" /><span>{note}</span></>
          )}
        </div>
        {tone === "open" && players && (
          <span className="arcade-room-availability">
            {players.length >= 4 ? "Tavolo completo" : `${4 - players.length} ${players.length === 3 ? "posto libero" : "posti liberi"}`}
          </span>
        )}
      </div>
      <div className="arcade-room-action">{action}</div>
    </article>
  );
}

export default function LobbyRoomLists({
  availableRooms,
  ordinaryActiveGames,
  pausedPracticeGames,
  isConnected,
  isLoading,
  resumingRoomCode,
  onJoin,
  onOpenGame,
  onResumePractice,
}: LobbyRoomListsProps) {
  const hasRooms =
    availableRooms.length + ordinaryActiveGames.length + pausedPracticeGames.length >
    0;

  return (
    <div className="arcade-live-rooms space-y-6">
      <div className="arcade-rooms-heading">
        <div>
          <h2 className="text-xl font-semibold">Le tue stanze</h2>
          <p>Scegli un tavolo. Il prossimo socio ti aspetta qui.</p>
        </div>
        <div className="arcade-rooms-connection">
          <div
            className={`w-2 h-2 rounded-full ${
              isConnected ? "bg-primary animate-pulse" : "bg-muted-foreground"
            }`}
          />
          <span className="text-xs text-muted-foreground">
            {isConnected ? "Connesso" : "Non connesso"}
          </span>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3 p-4" role="status" aria-label="Caricamento stanze">
          {[0, 1, 2].map((item) => <Skeleton key={item} className="h-16" />)}
        </div>
      ) : !hasRooms ? (
        <div className="p-8 text-center">
          <Users className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground">
            Nessuna stanza disponibile al momento
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            Sii il primo a creare una stanza!
          </p>
        </div>
      ) : (
        <div className="arcade-room-scroll space-y-6 max-h-[500px] overflow-y-auto custom-scrollbar">
          {pausedPracticeGames.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-accent flex items-center gap-2">
                <Pause className="h-4 w-4" />
                Allenamenti in pausa
              </h3>
              {pausedPracticeGames.map((game) => (
                <RoomRow
                  key={game.id}
                  code={game.code}
                  tone="paused"
                  badge="IN PAUSA"
                  note="Partita contro i bot"
                  action={
                    <Button
                      size="sm"
                      onClick={() => onResumePractice(game.code)}
                      disabled={resumingRoomCode !== null}
                    >
                      Riprendi
                      {resumingRoomCode === game.code ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <ArrowRight aria-hidden="true" />
                      )}
                    </Button>
                  }
                />
              ))}
            </div>
          )}

          {ordinaryActiveGames.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold flex items-center gap-2" style={{ color: "hsl(260 100% 77%)" }}>
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "hsl(260 100% 69%)" }} />
                Partite in corso
              </h3>
              {ordinaryActiveGames.map((game) => (
                <RoomRow
                  key={game.id}
                  code={game.code}
                  tone="live"
                  badge="IN CORSO"
                  players={game.players}
                  action={<Button size="sm" onClick={() => onOpenGame(game)}>Rientra<ArrowRight aria-hidden="true" /></Button>}
                />
              ))}
            </div>
          )}

          {availableRooms.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-primary flex items-center gap-2">
                <Users className="h-4 w-4" />
                Stanze disponibili
                <span className="arcade-rooms-count" aria-hidden="true">{availableRooms.length}</span>
              </h3>
              {availableRooms.map((room) => (
                <RoomRow
                  key={room.id}
                  code={room.code}
                  tone="open"
                  players={room.players}
                  action={
                    <Button
                      size="sm"
                      onClick={() => onJoin(room.code)}
                      disabled={room.players.length >= 4}
                    >
                      {room.players.length >= 4 ? "Piena" : "Entra"}
                      {room.players.length < 4 && <ArrowRight aria-hidden="true" />}
                    </Button>
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
