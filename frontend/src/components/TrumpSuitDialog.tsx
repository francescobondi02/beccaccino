import { useState, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import PlayingCard from "./PlayingCard";
import { cardKey } from "@/game/presentation";
import type { Card } from "@contract/cards";

type TrumpSuitDialogProps = {
  open: boolean;
  onSelectSuit: (suit: string) => void;
  myCards: Card[];
  actions?: ReactNode;
  disabled?: boolean;
};

const italianSuits = [
  { name: "Denari", value: "denara", img: "/images/semi/denara_seme.png" },
  { name: "Coppe", value: "coppe", img: "/images/semi/coppe_seme.png" },
  { name: "Spade", value: "spade", img: "/images/semi/spade_seme.png" },
  { name: "Bastoni", value: "bastoni", img: "/images/semi/bastoni_seme.png" },
];

// Strongest first, as in the rules.
const STRENGTH = ["tre", "due", "asso", "re", "cavallo", "fante", "sette", "sei", "cinque", "quattro"];

function sortedHand(cards: Card[]): Card[] {
  const suitOrder = (suit: string) => italianSuits.findIndex((candidate) => candidate.value === suit);
  return [...cards].sort((a, b) => suitOrder(a.suit) - suitOrder(b.suit) || STRENGTH.indexOf(a.value) - STRENGTH.indexOf(b.value));
}

const TrumpSuitDialog = ({
  open,
  onSelectSuit,
  myCards,
  actions,
  disabled = false,
}: TrumpSuitDialogProps) => {
  // Pointing at a suit lifts the cards of that suit in the hand and dims the rest.
  const [focusedSuit, setFocusedSuit] = useState<string | null>(null);
  const hand = sortedHand(myCards);
  const countOf = (suit: string) => myCards.filter((card) => card.suit === suit).length;

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="trump-dialog [&>button]:hidden"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        // Keep the hand in its neutral state until the player points at a suit.
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="trump-head">
          <DialogTitle>Scegli la briscola</DialogTitle>
          <DialogDescription>
            Guarda la tua mano, poi scegli il seme che comanda questa smazzata.
          </DialogDescription>
        </DialogHeader>

        <section className="trump-hand" aria-label="La tua mano">
          {hand.map((card) => (
            <PlayingCard
              key={cardKey(card)}
              suit={card.suit}
              value={card.value}
              size="lg"
              className="trump-card"
              data-dim={focusedSuit !== null && card.suit !== focusedSuit}
              data-match={focusedSuit === card.suit}
            />
          ))}
        </section>

        <div className="trump-suits" role="group" aria-label="Seleziona la briscola">
          {italianSuits.map((suit) => {
            const count = countOf(suit.value);
            return (
              <button
                key={suit.value}
                type="button"
                className="trump-suit"
                onClick={() => onSelectSuit(suit.value)}
                onMouseEnter={() => setFocusedSuit(suit.value)}
                onMouseLeave={() => setFocusedSuit(null)}
                onFocus={() => setFocusedSuit(suit.value)}
                onBlur={() => setFocusedSuit(null)}
                disabled={disabled}
                data-testid={`suit-button-${suit.value}`}
              >
                <img src={suit.img} alt={suit.name} />
                <span className="trump-suit-name">{suit.name}</span>
                <span className="trump-suit-count">{count === 1 ? "1 carta" : `${count} carte`}</span>
              </button>
            );
          })}
        </div>

        {actions && <div className="trump-actions">{actions}</div>}
      </DialogContent>
    </Dialog>
  );
};

export default TrumpSuitDialog;
