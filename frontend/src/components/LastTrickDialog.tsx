import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import PlayingCard from "./PlayingCard";
import type { GamePlayer, PlayedCard } from "@contract/game";
import { positionPlayers } from "@/game/presentation";

type LastTrickDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cards: PlayedCard[];
  players: GamePlayer[];
  userId: number | null;
  winnerUserId?: number | null;
};

const LastTrickDialog = ({
  open,
  onOpenChange,
  cards,
  players,
  userId,
  winnerUserId,
}: LastTrickDialogProps) => {
  const positions = positionPlayers(players, userId);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-3xl font-bold text-center">
            Ultima presa
          </DialogTitle>
          <DialogDescription className="text-base text-center">
            Carte in ordine di gioco, da sinistra a destra.
          </DialogDescription>
        </DialogHeader>

        {cards.length > 0 ? (
          <ol className="last-trick-cards grid grid-cols-4 gap-6 mt-4 list-none">
            {cards.map((card, idx) => {
              const player = players.find((p) => p.userId === card.userId);
              const playerName =
                card.userId === userId
                  ? "Tu"
                  : player?.username || "Sconosciuto";

              return (
                <li
                  key={idx}
                  className="last-trick-card flex min-w-0 flex-col items-center gap-3"
                  data-position={positions.find((p) => p.userId === card.userId)?.position}
                  data-winner={card.userId === winnerUserId}
                >
                  <PlayingCard suit={card.suit} value={card.value} size="lg" className="h-auto w-24 aspect-[63/100]" />
                  <span className="w-full break-words text-center text-base font-semibold leading-snug">
                    {playerName}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            Nessuna presa ancora completata.
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default LastTrickDialog;
