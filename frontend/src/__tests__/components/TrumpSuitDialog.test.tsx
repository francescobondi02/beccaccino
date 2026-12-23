import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TrumpSuitDialog from "@/components/TrumpSuitDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

describe("TrumpSuitDialog", () => {
  const hand = [
    { suit: "bastoni", value: "fante" },
    { suit: "coppe", value: "quattro" },
    { suit: "coppe", value: "tre" },
    { suit: "denara", value: "asso" },
  ] as const;

  it("shows the hand sorted by suit and strength, with how many cards each suit has", () => {
    render(<TrumpSuitDialog open onSelectSuit={vi.fn()} myCards={[...hand]} />);

    const shown = within(screen.getByRole("region", { name: "La tua mano" })).getAllByRole("img").map((image) => image.getAttribute("alt"));
    expect(shown).toEqual(["asso di denari", "tre di coppe", "quattro di coppe", "fante di bastoni"]);
    expect(screen.getByTestId("suit-button-coppe")).toHaveTextContent("2 carte");
    expect(screen.getByTestId("suit-button-bastoni")).toHaveTextContent("1 carta");
    expect(screen.getByTestId("suit-button-spade")).toHaveTextContent("0 carte");
  });

  it("lifts the cards of the suit being pointed at and dims the others", () => {
    render(<TrumpSuitDialog open onSelectSuit={vi.fn()} myCards={[...hand]} />);
    const card = (id: string) => screen.getByTestId(id);

    expect(card("card-coppe-tre")).toHaveAttribute("data-dim", "false");
    fireEvent.mouseEnter(screen.getByTestId("suit-button-coppe"));
    expect(card("card-coppe-tre")).toHaveAttribute("data-match", "true");
    expect(card("card-denara-asso")).toHaveAttribute("data-dim", "true");
    fireEvent.mouseLeave(screen.getByTestId("suit-button-coppe"));
    expect(card("card-denara-asso")).toHaveAttribute("data-dim", "false");
  });

  it("reports the chosen suit", () => {
    const onSelectSuit = vi.fn();
    render(<TrumpSuitDialog open onSelectSuit={onSelectSuit} myCards={[...hand]} />);
    fireEvent.click(screen.getByTestId("suit-button-spade"));
    expect(onSelectSuit).toHaveBeenCalledWith("spade");
  });

  it("keeps pause and leave actions reachable inside the mandatory dialog", () => {
    const onPause = vi.fn();
    const onLeave = vi.fn();
    render(
      <TrumpSuitDialog
        open
        onSelectSuit={vi.fn()}
        myCards={[]}
        actions={
          <div>
            <button type="button" onClick={onPause}>
              Pausa e torna alla home
            </button>
            <AlertDialog>
              <AlertDialogTrigger>Abbandona</AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogTitle>Abbandonare?</AlertDialogTitle>
                <AlertDialogDescription>
                  La partita verrà chiusa.
                </AlertDialogDescription>
                <AlertDialogAction onClick={onLeave}>
                  Conferma
                </AlertDialogAction>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        }
      />,
    );

    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Pausa e torna alla home",
      }),
    );
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Abbandona",
      }),
    );
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Conferma",
      }),
    );

    expect(onPause).toHaveBeenCalledOnce();
    expect(onLeave).toHaveBeenCalledOnce();
  });
});
