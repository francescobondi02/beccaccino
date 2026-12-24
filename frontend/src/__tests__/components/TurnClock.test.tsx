import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import TurnClock from "@/components/game/TurnClock";

describe("TurnClock", () => {
  it("announces the seconds left and turns urgent in the last ten", () => {
    const now = Date.now();
    const { rerender } = render(<TurnClock startsAt={now - 30_000} endsAt={now + 30_000} seconds={30} />);
    const clock = screen.getByRole("timer", { name: "30 secondi rimanenti" });
    expect(clock).toHaveAttribute("data-urgent", "false");

    rerender(<TurnClock startsAt={now - 52_000} endsAt={now + 8_000} seconds={8} />);
    expect(screen.getByRole("timer", { name: "8 secondi rimanenti" })).toHaveAttribute("data-urgent", "true");
  });

  it("starts the wedge where the elapsed time says, even after a reload mid-turn", () => {
    const now = Date.now();
    const { container } = render(<TurnClock startsAt={now - 15_000} endsAt={now + 45_000} seconds={45} />);
    const wedge = container.querySelector<SVGElement>(".turn-clock-wedge")!;
    // The lit wedge starts at the hand (25% round) and runs clockwise to 12 o'clock.
    expect(parseFloat(wedge.style.strokeDashoffset)).toBeCloseTo(-25, 0);
  });

  it("does not run backwards before the turn has started", () => {
    const now = Date.now();
    const { container } = render(<TurnClock startsAt={now + 5_000} endsAt={now + 95_000} seconds={90} />);
    expect(Math.abs(parseFloat(container.querySelector<SVGElement>(".turn-clock-wedge")!.style.strokeDashoffset))).toBe(0);
  });
});
