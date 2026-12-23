import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RoundEndDialog from "@/components/RoundEndDialog";

const summary = {
  roundNumber: 2,
  winnerTeam: 1 as const,
  score: { team0: { points: 3 }, team1: { points: 8 } },
  visibleUntil: new Date().toISOString(),
};
const total = { team0: { points: 10 }, team1: { points: 21 } };

function renderRecap(myTeam: number) {
  render(<RoundEndDialog open result={summary} totalPoints={total} myTeam={myTeam} callerName="Marta" endsAt={Date.now() + 6000} />);
}

describe("RoundEndDialog", () => {
  it("shows our team first, who won, and the running totals", () => {
    renderRecap(1);
    const dialog = screen.getByRole("dialog", { name: "Smazzata 2 conclusa" });
    expect(within(dialog).getByText(/vostra/)).toBeInTheDocument();
    const [ours, theirs] = dialog.querySelectorAll(".round-recap-team");
    expect(ours).toHaveTextContent("Noi");
    expect(ours).toHaveTextContent("Totale: 21 punti");
    expect(ours).toHaveAttribute("data-winner", "true");
    expect(theirs).toHaveTextContent("Loro");
    expect(theirs).toHaveAttribute("data-winner", "false");
    expect(within(dialog).getByText("Marta")).toBeInTheDocument();
  });

  it("says the round went to the opponents and counts down to the next deal", () => {
    renderRecap(0);
    expect(screen.getByText(/va/)).toHaveTextContent("a Loro");
    expect(screen.getByRole("status")).toHaveTextContent(/Si riparte tra [56]s/);
  });
});
