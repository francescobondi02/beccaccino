import { ROUND_SUMMARY_MS, roundDealTimes } from "../../src/gameConfig";

describe("round dealing presentation", () => {
  it("reserves distribution and reading time before the first briscola", () => {
    expect(roundDealTimes({ number: 1, createdAt: new Date(1000) }).reviewEndsAt).toBe(5000);
  });

  it("shows the round summary before dealing the next round", () => {
    expect(roundDealTimes({ number: 2, createdAt: new Date(1000) })).toEqual({
      summaryEndsAt: 1000 + ROUND_SUMMARY_MS,
      animationEndsAt: 1000 + ROUND_SUMMARY_MS + 2400,
      reviewEndsAt: 1000 + ROUND_SUMMARY_MS + 4000,
    });
  });
});
