import SignalBadge from "@/components/SignalBadge";

interface SeatPlayer {
  userId: number;
  username: string;
  isTeammate?: boolean;
  botModel?: string | null;
}

interface PlayerSeatProps {
  player: SeatPlayer;
  isTurn: boolean;
  isSelf?: boolean;
  showRole?: boolean;
  countdown?: number | null;
  signal?: string | null;
  // Present only on the vertical-axis seats (self + partner), which Playwright
  // targets by testid.
  testId?: string;
  // Makes the seat a button (used by the local player to open the signal picker).
  onToggle?: () => void;
  expanded?: boolean;
}

const PlayerSeat = ({
  player,
  isTurn,
  isSelf = false,
  showRole = false,
  countdown,
  signal,
  testId,
  onToggle,
  expanded,
}: PlayerSeatProps) => {
  const testAttrs = testId
    ? {
        "data-testid": testId,
        "data-userid": player.userId,
        "data-is-turn": isTurn,
      }
    : {};
  const relation = isSelf ? "self" : player.isTeammate ? "partner" : "opponent";
  const role = `${showRole ? `${player.isTeammate ? "Socio" : "Avversario"}${player.botModel ? " · " : ""}` : ""}${player.botModel ? "BOT" : ""}`;

  const Root = onToggle ? "button" : "div";
  const toggleProps = onToggle
    ? { type: "button" as const, onClick: onToggle, "aria-expanded": expanded, "aria-label": `${player.username}: segnali per la presa`, title: "Dichiara un segnale" }
    : {};

  return (
    <Root {...testAttrs} {...toggleProps} className="game-seat" data-turn={isTurn} data-relation={relation} data-vertical={Boolean(testId)} data-actionable={Boolean(onToggle)}>
      <span className="game-seat-portrait">
        <span className="game-seat-avatar" aria-hidden="true">{player.username.trim().charAt(0) || "?"}</span>
        {player.botModel && <span className="game-seat-bot" aria-hidden="true">BOT</span>}
      </span>
      <span className="game-seat-text">
        <strong className="game-seat-name" title={player.username}>{player.username}</strong>
        {role && <span className="game-seat-role">{role}</span>}
        {isTurn && countdown != null && (
          <span className="game-seat-timer" data-urgent={countdown <= 10}>{countdown}s</span>
        )}
      </span>
      {signal && <SignalBadge signal={signal} username={player.username} />}
    </Root>
  );
};

export default PlayerSeat;
