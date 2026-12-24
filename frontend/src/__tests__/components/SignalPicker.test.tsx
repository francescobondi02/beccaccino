import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PlayerSeat from "@/components/PlayerSeat";
import SignalPicker from "@/components/game/SignalPicker";

describe("SignalPicker", () => {
  it("offers the three signals and an explicit way to say nothing", () => {
    render(<SignalPicker open onSelect={vi.fn()} />);
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Striscio", "Busso", "Volo", "Niente"]);
  });

  it("reports the chosen signal, and null for 'Niente'", () => {
    const onSelect = vi.fn();
    render(<SignalPicker open onSelect={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "Busso" }));
    expect(onSelect).toHaveBeenLastCalledWith("busso");
    fireEvent.click(screen.getByRole("button", { name: "Niente" }));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it("renders nothing while closed", () => {
    render(<SignalPicker open={false} onSelect={vi.fn()} />);
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });
});

describe("PlayerSeat as picker toggle", () => {
  const player = { userId: 1, username: "anna" };

  it("becomes a button only when a toggle is given", () => {
    const onToggle = vi.fn();
    const { rerender } = render(<PlayerSeat player={player} isTurn={false} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();

    rerender(<PlayerSeat player={player} isTurn={false} onToggle={onToggle} expanded />);
    const seat = screen.getByRole("button", { name: /anna: segnali/ });
    expect(seat).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(seat);
    expect(onToggle).toHaveBeenCalledOnce();
  });
});
