export function tableLayout(width: number, height: number, largeText = false) {
  const handWidth = Math.max(48, Math.min(76, height * 0.2));
  const handHeight = handWidth / 0.63;
  const cardWidth = Math.min(62, height * 0.155);
  const cardHeight = cardWidth / 0.63;
  const centerX = width / 2;
  const centerY = height * 0.42;
  // Played cards start just under the partner's badge; the bottom card tucks 20% under the top one.
  const topY = Math.max(62, Math.min(80, height * 0.22));
  const seatWidth = largeText ? 140 : 92;
  const handY = height - handHeight - 18;

  return {
    cardWidth, cardHeight, handWidth, handHeight, handY, seatWidth,
    handX: [centerX - handWidth * 1.18, centerX + handWidth * 0.18],
    seats: [
      { x: 8, y: centerY - 30 },
      // Large-text badges are too tall to fit above the partner's card: sit beside it instead.
      { x: largeText ? centerX + cardWidth / 2 + 6 : centerX - seatWidth / 2, y: 4 },
      { x: width - seatWidth - 8, y: centerY - 30 },
      { x: centerX - seatWidth / 2, y: height - 20 },
    ],
    cards: [
      { x: centerX - cardWidth * 1.7, y: topY + cardHeight * 0.4 },
      { x: centerX - cardWidth / 2, y: topY },
      { x: centerX + cardWidth * 0.7, y: topY + cardHeight * 0.4 },
      { x: centerX - cardWidth / 2, y: topY + cardHeight * 0.8 },
    ],
  };
}
