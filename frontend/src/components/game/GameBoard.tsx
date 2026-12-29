import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import PlayerSeat from "@/components/PlayerSeat";
import PlayingCard from "@/components/PlayingCard";
import SignalPicker from "@/components/game/SignalPicker";
import TurnClock from "@/components/game/TurnClock";
import TableCenter from "@/components/TableCenter";
import type { Card, Signal } from "@contract/cards";
import type { PlayedCard } from "@contract/game";
import type { RoundDealView } from "@/game/model";
import { cardKey, type PositionedPlayer } from "@/game/presentation";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { touchFeedback } from "@/lib/haptics";

interface GameBoardProps {
  players: PositionedPlayer[];
  currentTurnUserId: number | null;
  currentSignal: { userId: number; signal: Signal; cardKey?: string } | null;
  countdown: number | null;
  // Local start and end of the running turn clock, if the turn has a deadline.
  turnWindow?: { startsAt: number; endsAt: number } | null;
  playedCards: PlayedCard[];
  briscola: string | null | undefined;
  callerUserId: number | null;
  currentUserId: number | null;
  hand: Card[];
  playableCards: Card[];
  onCardClick: (card: Card) => void;
  // Dragging a card onto the table plays it. Resolves false when the card goes back to the hand.
  onCardDrop?: (card: Card) => Promise<boolean>;
  deal?: RoundDealView;
  animatedCard?: PlayedCard | null;
  completedTrick?: { winnerUserId: number; cards: PlayedCard[] } | null;
  fastCollection?: boolean;
  notice?: string | null;
  // Set while the local player opens the trick and may declare a signal.
  signalPicker?: { open: boolean; onSelect: (signal: Signal | null) => void; onCancel: () => void } | null;
  // The card picked from the hand while the player chooses a signal for it.
  selectedCard?: Card | null;
  children?: ReactNode;
}

function travelOffset(from: DOMRect, to: DOMRect) {
  return `translate(${from.x + from.width / 2 - to.x - to.width / 2}px, ${from.y + from.height / 2 - to.y - to.height / 2}px)`;
}

function CardDeal({ deal }: { deal: RoundDealView }) {
  const [elapsed] = useState(() => Math.max(0, Date.now() - deal.startedAt));
  const positions = ["bottom", "left", "top", "right"];
  return (
    <div className="arcade-card-deal" aria-hidden="true" data-testid="card-deal">
      <span className="arcade-deal-deck" />
      {Array.from({ length: 40 }, (_, index) => (
        <span
          key={index}
          className="arcade-dealt-card"
          data-position={positions[index % 4]}
          style={{ animationDelay: `${index * (deal.animationMs - 300) / 40 - elapsed}ms` }}
        />
      ))}
    </div>
  );
}

export default function GameBoard({
  players,
  currentTurnUserId,
  currentSignal,
  countdown,
  turnWindow,
  playedCards,
  briscola,
  callerUserId,
  currentUserId,
  hand,
  playableCards,
  onCardClick,
  onCardDrop,
  deal,
  animatedCard,
  completedTrick,
  fastCollection = false,
  notice,
  signalPicker,
  selectedCard,
  children,
}: GameBoardProps) {
  const board = useRef<HTMLDivElement>(null);
  const cardOrigin = useRef<{ key: string; rect: DOMRect } | null>(null);
  const lastAnimatedCard = useRef(animatedCard);
  const animations = useRef(new Set<Animation>());
  const reducedMotion = useReducedMotion();
  const [dragging, setDragging] = useState(false);
  const [scrubbed, setScrubbed] = useState<string | null>(null);
  const scrubKey = useRef<string | null>(null);

  useLayoutEffect(() => {
    const active = animations.current;
    return () => {
      active.forEach((animation) => animation.cancel());
      active.clear();
    };
  }, [reducedMotion]);

  useLayoutEffect(() => {
    if (!animatedCard || lastAnimatedCard.current === animatedCard) return;
    lastAnimatedCard.current = animatedCard;
    if (reducedMotion) return;
    const slot = board.current?.querySelector<HTMLElement>(`[data-card-user-id="${animatedCard.userId}"]`);
    const element = slot?.firstElementChild;
    const seat = board.current?.querySelector(`[data-player-user-id="${animatedCard.userId}"]`);
    const origin = cardOrigin.current?.key === cardKey(animatedCard) && animatedCard.userId === currentUserId
      ? cardOrigin.current.rect : seat?.getBoundingClientRect();
    cardOrigin.current = null;
    if (!slot || !element?.animate || !origin) return;
    const animation = element.animate([
      { transform: `${travelOffset(origin, slot.getBoundingClientRect())} rotate(-12deg) scale(.65)`, opacity: .3 },
      { transform: "none", opacity: 1 },
    ], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" });
    animations.current.add(animation);
    animation.onfinish = () => animations.current.delete(animation);
  }, [animatedCard, currentUserId, reducedMotion]);

  useLayoutEffect(() => {
    if (!completedTrick || reducedMotion) return;
    const seat = board.current?.querySelector(`[data-player-user-id="${completedTrick.winnerUserId}"]`);
    if (!seat) return;
    const destination = seat.getBoundingClientRect();
    const collection: Animation[] = [];
    const active = animations.current;
    completedTrick.cards.forEach((card, index) => {
      const slot = board.current?.querySelector<HTMLElement>(`[data-card-user-id="${card.userId}"]`);
      const element = slot?.firstElementChild;
      if (!slot || !element?.animate) return;
      const animation = element.animate([
        { transform: "none", opacity: 1 },
        { transform: `${travelOffset(destination, slot.getBoundingClientRect())} rotate(12deg) scale(.2)`, opacity: 0 },
      ], {
        duration: fastCollection ? 350 : 650,
        delay: (fastCollection ? 500 : 1800) + index * (fastCollection ? 30 : 40),
        easing: "cubic-bezier(.4,0,.2,1)",
        fill: "forwards",
      });
      collection.push(animation);
      active.add(animation);
    });
    return () => collection.forEach((animation) => {
      animation.cancel();
      active.delete(animation);
    });
  }, [completedTrick, fastCollection, reducedMotion]);

  const playerAt = (position: PositionedPlayer["position"]) =>
    players.find((player) => player.position === position);
  const topPlayer = playerAt("top");
  const leftPlayer = playerAt("left");
  const rightPlayer = playerAt("right");
  const bottomPlayer = playerAt("bottom");
  const localBotControlled = Boolean(bottomPlayer?.botModel);
  const presentingHand = deal && deal.phase !== "ready";
  const usernameOf = (userId: number | null | undefined) =>
    players.find((player) => player.userId === userId)?.username ?? "Giocatore";
  const statusText = completedTrick
    ? `Presa a ${usernameOf(completedTrick.winnerUserId)}`
    : deal?.phase === "collecting"
      ? "Raccolta delle carte..."
      : deal?.phase === "dealing"
        ? "Distribuzione delle carte..."
        : deal?.phase === "reviewing"
          ? "Guarda le tue carte"
          : briscola === null
            ? callerUserId === currentUserId
              ? localBotControlled ? "Il bot sceglie la briscola al tuo posto" : "Scegli la briscola"
              : `${usernameOf(callerUserId)} sceglie la briscola`
            : currentTurnUserId === null
              ? "Aggiornamento della partita..."
              : currentTurnUserId === currentUserId
                ? localBotControlled ? "Il bot gioca al tuo posto" : "Tocca a te"
                : `Tocca a ${usernameOf(currentTurnUserId)}`;

  const signalFor = (userId: number): Signal | null =>
    currentSignal?.userId === userId ? currentSignal.signal : null;

  // Fluid wave over the hand: every card follows the pointer by distance, so they swell and rise like a dock. The card
  // nearest to the pointer is the focused one.
  const moveWave = (x: number | null): string | null => {
    let best: { key: string; distance: number } | null = null;
    board.current?.querySelectorAll<HTMLElement>('[data-testid^="hand-card-"]').forEach((element) => {
      const rect = element.getBoundingClientRect();
      const distance = x === null ? Infinity : Math.abs(x - (rect.left + rect.width / 2));
      const wave = x === null ? 0 : Math.exp(-((distance / (rect.width * 1.1)) ** 2));
      element.style.setProperty("--wave", wave.toFixed(3));
      element.style.zIndex = wave > 0.04 ? String(Math.round(wave * 30)) : "";
      if (!best || distance < best.distance) best = { key: element.dataset.testid!.slice("hand-card-".length), distance };
    });
    return x === null ? null : (best as { key: string } | null)?.key ?? null;
  };
  // A finger sliding over the hand lifts and enlarges the card under it; lifting the finger selects that card.
  const scrubTo = (x: number) => {
    const key = moveWave(x);
    if (key && key !== scrubKey.current) touchFeedback();
    scrubKey.current = key;
    setScrubbed(key);
  };
  // A mouse going over the hand gets the same wave, without selecting anything.
  const hoverHand = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || dragging) return;
    setScrubbed(moveWave(event.clientX));
  };
  const scrubEnd = (cancelled: boolean) => {
    const key = scrubKey.current;
    scrubKey.current = null;
    moveWave(null);
    setScrubbed(null);
    const card = hand.find((candidate) => cardKey(candidate) === key);
    const playable = card && currentTurnUserId === currentUserId && playableCards.some((p) => p.suit === card.suit && p.value === card.value);
    if (cancelled || !card || !playable || (selectedCard && cardKey(selectedCard) === key)) return;
    const element = board.current?.querySelector(`[data-testid="hand-card-${key}"]`);
    if (element) cardOrigin.current = { key: cardKey(card), rect: element.getBoundingClientRect() };
    onCardClick(card);
  };

  const handCards = hand.map((card, index) => {
      const isPlayable = playableCards.some(
        (playable) => playable.suit === card.suit && playable.value === card.value,
      );
      const isCurrentTurn = currentTurnUserId === currentUserId;
      return (
        <PlayingCard
          key={cardKey(card)}
          suit={card.suit}
          value={card.value}
          onClick={() => {
            const element = board.current?.querySelector(`[data-testid="hand-card-${cardKey(card)}"]`);
            if (element) cardOrigin.current = {
              key: cardKey(card),
              rect: element.getBoundingClientRect(),
            };
            onCardClick(card);
          }}
          size="lg"
          aria-pressed={selectedCard ? cardKey(selectedCard) === cardKey(card) : undefined}
          className={`xl:w-[5.5rem] xl:h-[7.75rem] xl:hover:scale-105 ${selectedCard && cardKey(selectedCard) === cardKey(card) ? "hand-card-selected " : ""}${scrubbed === cardKey(card) ? "hand-card-scrub " : ""}${
            presentingHand
              ? index < deal.dealtCards
                ? "arcade-deal-revealed !opacity-100 !grayscale-0"
                : "invisible"
              : ""
          }`}
          onDragPlay={onCardDrop ? () => {
            const element = board.current?.querySelector(`[data-testid="hand-card-${cardKey(card)}"]`);
            if (element) cardOrigin.current = { key: cardKey(card), rect: element.getBoundingClientRect() };
            return onCardDrop(card);
          } : undefined}
          style={{ "--fan-rot": `${(index - (hand.length - 1) / 2) * 2.6}deg`, "--fan-y": `${((index - (hand.length - 1) / 2) ** 2) * 0.9}px` } as CSSProperties}
          onDragActiveChange={setDragging}
          onScrub={scrubTo}
          onScrubEnd={scrubEnd}
          clickable={isCurrentTurn && isPlayable}
          disabled={!isCurrentTurn || !isPlayable}
          data-testid={`hand-card-${cardKey(card)}`}
        />
      );
    });

  return (
    <div
      ref={board}
      className="arcade-game-layout container mx-auto flex flex-col items-center"
      data-testid="game-layout"
    >
      <div className="flex-1 min-h-0 flex items-center justify-center w-full">
        <div className="arcade-arena relative flex w-full items-center justify-center">
          <span className="arcade-table-mark" aria-hidden="true">BECCA!</span>
          <div
            className="absolute left-1/2 top-0 z-10 -translate-x-1/2"
            data-testid="player-position-top"
            data-player-user-id={topPlayer?.userId}
          >
            {topPlayer && (
              <PlayerSeat
                testId="player-seat-top"
                player={topPlayer}
                isTurn={currentTurnUserId === topPlayer.userId}
                showRole
                countdown={countdown}
                signal={signalFor(topPlayer.userId)}
              />
            )}
          </div>

          <div
            className="absolute left-8 top-1/2 z-10 -translate-y-1/2"
            data-testid="player-position-left"
            data-player-user-id={leftPlayer?.userId}
          >
            {leftPlayer && (
              <PlayerSeat
                player={leftPlayer}
                isTurn={currentTurnUserId === leftPlayer.userId}
                showRole
                signal={signalFor(leftPlayer.userId)}
              />
            )}
          </div>

          <div
            className="absolute right-8 top-1/2 z-10 -translate-y-1/2"
            data-testid="player-position-right"
            data-player-user-id={rightPlayer?.userId}
          >
            {rightPlayer && (
              <PlayerSeat
                player={rightPlayer}
                isTurn={currentTurnUserId === rightPlayer.userId}
                showRole
                signal={signalFor(rightPlayer.userId)}
              />
            )}
          </div>

          {dragging && <div className="arcade-drop-zone" aria-hidden="true"><span>{signalPicker ? "RILASCIA PER SCEGLIERE IL SEGNALE" : "RILASCIA PER GIOCARE"}</span></div>}
          <TableCenter
            winnerUserId={completedTrick?.winnerUserId}
            cards={playedCards.map((card) => ({
              userId: card.userId,
              suit: card.suit,
              value: card.value,
              position:
                players.find((player) => player.userId === card.userId)
                  ?.position ?? "bottom",
            }))}
          >
            <div className="arcade-table-status" data-testid="table-status">
              <div role="status" aria-live="polite" aria-atomic="true">
                <p className="font-semibold">{statusText}</p>
                <p className="arcade-table-notice" data-empty={!notice}>
                  {notice || "\u00a0"}
                </p>
              </div>
              {countdown !== null && !completedTrick && !presentingHand && (
                turnWindow
                  ? <TurnClock startsAt={turnWindow.startsAt} endsAt={turnWindow.endsAt} seconds={countdown} />
                  : <span aria-label={`${countdown} secondi rimanenti`} className="shrink-0 font-bold tabular-nums text-primary">{countdown}s</span>
              )}
            </div>
          </TableCenter>
          {deal?.phase === "dealing" && (
            <CardDeal key={deal.startedAt} deal={deal} />
          )}
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 w-full">
        <div
          className="flex max-w-5xl flex-wrap justify-center gap-2"
          data-testid="player-hand"
          onPointerMove={hoverHand}
          onPointerLeave={(event) => { if (event.pointerType === "mouse") { moveWave(null); setScrubbed(null); } }}
          style={{ "--amp": signalPicker?.open ? 0.4 : 1 } as CSSProperties}
        >
          {hand.length === 0 && (
            <div
              aria-hidden="true"
              className="h-28 w-20 xl:h-[7.75rem] xl:w-[5.5rem]"
            />
          )}
          {handCards}
        </div>

        {bottomPlayer && (
          <div className="arcade-self-seat relative z-10" data-player-user-id={bottomPlayer.userId}>
            <PlayerSeat
              testId="player-seat-bottom"
              player={bottomPlayer}
              isSelf
              isTurn={currentTurnUserId === bottomPlayer.userId}
              signal={signalFor(bottomPlayer.userId)}
              onToggle={signalPicker?.open ? signalPicker.onCancel : undefined}
              expanded={signalPicker?.open}
            />
            {signalPicker && <SignalPicker open={signalPicker.open && !dragging} onSelect={signalPicker.onSelect} />}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
