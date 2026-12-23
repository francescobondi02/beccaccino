import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import GameActions from "@/components/game/GameActions";

function openMenu() {
  fireEvent.keyDown(screen.getByTestId("game-menu-button"), { key: "Enter" });
}

describe("GameActions menu", () => {
  it("asks for confirmation before abandoning", async () => {
    const onLeave = vi.fn();
    render(<GameActions layout="menu" isLeaving={false} onLeave={onLeave} />);
    openMenu();
    fireEvent.click(await screen.findByTestId("abandon-multiplayer-button"));
    expect(onLeave).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Abbandona" }));
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it("lets the player cancel a pause", async () => {
    const onPause = vi.fn();
    render(<GameActions layout="menu" isLeaving={false} onPause={onPause} onLeave={vi.fn()} />);
    openMenu();
    fireEvent.click(await screen.findByTestId("pause-practice-button"));
    fireEvent.click(await screen.findByRole("button", { name: "Annulla" }));
    expect(onPause).not.toHaveBeenCalled();
  });
});
