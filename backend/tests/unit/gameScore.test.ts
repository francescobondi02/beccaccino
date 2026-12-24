import {
  sumRoundScores,
  decideGameWinner,
} from "../../src/domain/game/gameScore";

const row = (team0Raw: number, team1Raw: number) => ({ team0Raw, team1Raw });

describe("sumRoundScores", () => {
  it("discards each round's leftover thirds instead of carrying them", () => {
    // Two rounds of 2 raw (2 thirds) each: the thirds never add up to a point.
    const total = sumRoundScores([row(2, 0), row(2, 0)]);
    expect(total).toEqual({ team0: { points: 0 }, team1: { points: 0 } });
  });

  it("sums whole points per round", () => {
    // 20 raw = 6 points (+2 thirds lost), 17 raw = 5 points (+2 lost); then 3 and 32.
    const total = sumRoundScores([row(20, 15), row(17, 18)]);
    expect(total.team0.points).toBe(6 + 5);
    expect(total.team1.points).toBe(5 + 6);
  });

  it("always hands out 11 whole points per round (14 with the cricca bonus)", () => {
    for (let team0Raw = 0; team0Raw <= 35; team0Raw += 1) {
      const { team0, team1 } = sumRoundScores([row(team0Raw, 35 - team0Raw)]);
      expect(team0.points + team1.points).toBe(11);
      const withCricca = sumRoundScores([row(team0Raw + 9, 35 - team0Raw)]);
      expect(withCricca.team0.points + withCricca.team1.points).toBe(14);
    }
  });
});

describe("decideGameWinner", () => {
  it("does not let discarded thirds add up to a win", () => {
    // 41 raw + 1 raw would be 42 raw = 14 points if thirds carried over; rounded
    // per round it is 13 + 0.
    const total = sumRoundScores([row(41, 0), row(1, 0)]);
    expect(total.team0.points).toBe(13);
    expect(decideGameWinner(total, 14, 0)).toBeNull();
    expect(decideGameWinner(total, 13, 0)).toBe(0);
  });

  it("gives an exact both-cross tie to the caller's team", () => {
    const total = sumRoundScores([row(15, 15)]);
    expect(decideGameWinner(total, 5, 1)).toBe(1);
    expect(decideGameWinner(total, 5, 0)).toBe(0);
  });

  it("awards a both-cross round to the higher score regardless of caller", () => {
    const total = sumRoundScores([row(18, 15)]);
    expect(decideGameWinner(total, 5, 1)).toBe(0);
  });

  it("returns null until a team reaches the threshold", () => {
    const total = sumRoundScores([row(9, 6)]);
    expect(decideGameWinner(total, 5, 0)).toBeNull();
  });
});
