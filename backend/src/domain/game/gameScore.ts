import type { Team } from "../../contract/cards";
import type { Score, TeamScore } from "../../contract/game";

/** Raw points are thirds of a real point: three raw points make one whole point. */
export const RAW_PER_POINT = 3;

/**
 * Scoring rule: only whole points count, and the rest is thrown away.
 *
 * Each round's raw score is rounded DOWN to whole points per team. The leftover
 * thirds (the "figures", 0-2 per team) are discarded at the end of the round and
 * are never added to later rounds. A round hands out 35 raw points, 11 whole
 * points plus 2 thirds, so the two teams' points always sum to 11 (14 with the
 * cricca bonus) and the two leftover thirds are always lost.
 * ai/becca_env/game.py (_end_round) applies the same rule.
 */
export function rawToPoints(raw: number): number {
  return Math.floor(raw / RAW_PER_POINT);
}

/** Whole points of one round's raw score. */
export function toTeamScore(raw: number): TeamScore {
  return { points: rawToPoints(raw) };
}

/**
 * Cumulative score across the given rounds: the sum of each round's whole
 * points. Raw thirds are never summed across rounds.
 */
export function sumRoundScores(
  rounds: { team0Raw: number; team1Raw: number }[],
): Score {
  let team0 = 0;
  let team1 = 0;
  for (const round of rounds) {
    team0 += rawToPoints(round.team0Raw);
    team1 += rawToPoints(round.team1Raw);
  }
  return { team0: { points: team0 }, team1: { points: team1 } };
}

/**
 * Winner once a team reaches the game threshold, mirroring ai/becca_env/game.py
 * (_end_round): if BOTH teams cross in the same round the higher real total
 * wins, and an exact real-point tie goes to the caller's team. Returns null
 * while neither team has reached winPoints.
 */
export function decideGameWinner(
  cumulative: Score,
  winPoints: number,
  callerTeam: Team,
): Team | null {
  const team0Won = cumulative.team0.points >= winPoints;
  const team1Won = cumulative.team1.points >= winPoints;

  if (!team0Won && !team1Won) return null;
  if (team0Won && team1Won) return decideScoreWinner(cumulative, callerTeam);
  return team0Won ? 0 : 1;
}

/** Resolve a finished game's winner; exact point ties go to the final caller. */
function decideScoreWinner(
  cumulative: Score,
  callerTeam: Team,
): Team {
  if (cumulative.team0.points > cumulative.team1.points) return 0;
  if (cumulative.team1.points > cumulative.team0.points) return 1;
  return callerTeam;
}
