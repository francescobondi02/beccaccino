import { Bot, Check, Plus } from "lucide-react";
import type { RoomPlayer } from "@contract/rooms";
import { BOT_TIER_LABELS, type SelectableBotTier } from "@/lib/botTiers";
import { canTakeSeat, SEAT_PLACES, waitingRoomSeats } from "@/rooms/waitingRoomState";

interface WaitingRoomTableProps {
  players: RoomPlayer[];
  currentUserId: number | null;
  hasBots: boolean;
  disabled?: boolean;
  onSit: (seat: number) => void;
}

const SPOTS = ["bottom", "left", "top", "right"] as const;

function initials(username: string): string {
  return username.split(" ").map((name) => name[0]).join("").toUpperCase().slice(0, 2);
}

// The waiting room as the table it will become: four fixed seats, taken by tapping a free one.
export default function WaitingRoomTable({ players, currentUserId, hasBots, disabled = false, onSit }: WaitingRoomTableProps) {
  const seats = waitingRoomSeats(players);
  const me = players.find((player) => player.userId === currentUserId) ?? null;
  const unseated = players.filter((player) => player.team === null);
  const teamCount = (team: number) => players.filter((player) => player.team === team).length;

  return (
    <div className="waiting-table" role="group" aria-label="I quattro posti al tavolo">
      <div className="waiting-table-felt" aria-hidden="true">
        {[0, 1].map((team) => (
          <span key={team} className="waiting-table-legend" data-team={team}>Squadra {team + 1} · {teamCount(team)}/2</span>
        ))}
      </div>
      {seats.map((player, seat) => {
        const team = seat % 2;
        const place = SEAT_PLACES[seat];
        const spot = SPOTS[seat];
        if (player) {
          const mine = player.userId === currentUserId;
          const bot = player.botModel !== null;
          return (
            <div key={seat} className="waiting-seat" data-spot={spot} data-team={team} data-me={mine} data-ready={player.isReady}
              data-testid={`seat-${seat}`}>
              <span className="waiting-seat-avatar" aria-hidden="true">{bot ? <Bot size={20} /> : initials(player.user.username)}</span>
              <span className="waiting-seat-text">
                <span className="waiting-seat-name" title={player.user.username}>{player.user.username}</span>
                <span className="waiting-seat-status">
                  {bot ? `Bot · ${BOT_TIER_LABELS[player.botModel as SelectableBotTier] ?? player.botModel}` : <>
                    {player.isReady && <Check aria-hidden="true" size={13} />}
                    {mine ? "Tu · " : ""}{player.isReady ? "Pronto" : "Non pronto"}
                  </>}
                </span>
              </span>
            </div>
          );
        }
        if (canTakeSeat(players, me, seat)) {
          return (
            <button key={seat} type="button" className="waiting-seat" data-spot={spot} data-team={team} data-open="true" disabled={disabled}
              onClick={() => onSit(seat)} data-testid={`seat-${seat}-button`}
              aria-label={`Siediti nella squadra ${team + 1}, ${place}`}>
              <span className="waiting-seat-avatar" aria-hidden="true"><Plus size={20} /></span>
              <span className="waiting-seat-text">
                <span className="waiting-seat-name">Siediti qui</span>
                <span className="waiting-seat-status">Squadra {team + 1}{hasBots ? " · bot se resta libero" : ""}</span>
              </span>
            </button>
          );
        }
        return (
          <div key={seat} className="waiting-seat" data-spot={spot} data-team={team} data-empty="true" data-testid={`seat-${seat}`}>
            <span className="waiting-seat-avatar" aria-hidden="true">{hasBots ? <Bot size={20} /> : null}</span>
            <span className="waiting-seat-text">
              <span className="waiting-seat-name">{hasBots ? "Bot alla partenza" : "Posto libero"}</span>
              <span className="waiting-seat-status">Squadra {team + 1}</span>
            </span>
          </div>
        );
      })}
      {unseated.length > 0 && (
        <div className="waiting-table-unseated">
          <span>In attesa di un posto:</span>
          {unseated.map((player) => <strong key={player.id}>{player.user.username}</strong>)}
        </div>
      )}
    </div>
  );
}
