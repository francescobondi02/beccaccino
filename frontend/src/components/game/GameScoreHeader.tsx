import { Card } from "@/components/ui/card";
import type { Score, TeamScore } from "@contract/game";

interface GameScoreHeaderProps {
  briscola: string | null | undefined;
  roundNumber: number | undefined;
  trickNumber: number | null;
  playerTeam: number | null;
  totalPoints: Score;
}

function ScoreSide({ name, team, score, leads, testId }: { name: string; team: number; score: TeamScore; leads: boolean; testId: string }) {
  const label = `${name}, squadra ${team + 1}: ${score.points} punti`;
  return (
    <div className="arcade-score-side" data-leading={leads} role="group" aria-label={label} title={label}>
      <span className="arcade-score-name">{name}<small>Sq. {team + 1}</small></span>
      <span className="arcade-score-value">
        <b data-testid={testId}>{score.points}</b>
      </span>
    </div>
  );
}

export default function GameScoreHeader({
  briscola,
  roundNumber,
  trickNumber,
  playerTeam,
  totalPoints,
}: GameScoreHeaderProps) {
  const [own, opponents] = playerTeam === 0 ? [totalPoints.team0, totalPoints.team1] : [totalPoints.team1, totalPoints.team0];
  const ownLeads = own.points > opponents.points;
  const opponentsLead = opponents.points > own.points;
  const briscolaLabel = briscola === "denara" ? "denari" : briscola;

  return (
    <>
      <div className="container absolute inset-x-0 top-4 mx-auto flex justify-center px-4">
        <Card
          className="arcade-score-panel circolo-panel border-[hsl(39_45%_50%_/_0.6)] px-4 py-2 backdrop-blur-sm"
          data-testid="team-points-panel"
        >
          {trickNumber && roundNumber && (
            <div className="arcade-score-round">
              Smazzata {roundNumber} &middot; Presa {trickNumber}/10
            </div>
          )}
          <div className="arcade-score-teams">
            <ScoreSide name="Noi" team={playerTeam ?? 0} score={own} leads={ownLeads} testId="my-team-points" />
            <span className="arcade-score-vs" aria-hidden="true">vs</span>
            <ScoreSide name="Loro" team={(playerTeam ?? 0) === 0 ? 1 : 0} score={opponents} leads={opponentsLead} testId="opponent-team-points" />
          </div>
        </Card>
      </div>

      {briscola && (
        <Card
          className="circolo-panel absolute left-4 top-4 border-[hsl(39_45%_50%_/_0.5)] px-4 py-3 backdrop-blur-sm"
          data-testid="briscola-panel"
        >
          <div className="flex items-center gap-3">
            <img
              src={`/images/semi/${briscola}_seme.png`}
              alt={briscolaLabel ?? ""}
              className="trump-seme w-8 h-8 object-contain"
            />
            <img
              src={`/images/cards/asso_${briscola === "denara" ? "denari" : briscola}.png`}
              alt=""
              aria-hidden="true"
              className="hud-trump-card"
            />
            <div>
              <div className="trump-label text-xs text-muted-foreground">Briscola</div>
              <div className="trump-name text-sm font-bold capitalize">{briscolaLabel}</div>
              {roundNumber && <div className="trump-round">MANO {roundNumber}</div>}
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
