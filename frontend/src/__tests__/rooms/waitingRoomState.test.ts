import { describe, expect, it } from "vitest";
import type { RoomPlayer } from "@contract/rooms";
import { canTakeSeat, waitingRoomSeats } from "@/rooms/waitingRoomState";

const player = (userId: number, team: RoomPlayer["team"], seat: number | null, isReady = false): RoomPlayer => ({
  id: userId + 9, userId, seat, team, isReady, botModel: null, abandonedAt: null,
  user: { id: userId, username: `p${userId}` },
});

describe("waitingRoomSeats", () => {
  it("places players on the seat the server stores, whoever is looking", () => {
    const seats = waitingRoomSeats([player(1, 1, 3), player(2, 0, 2), player(3, 0, 0), player(4, 1, 1)]);

    expect(seats.map((seat) => seat?.userId)).toEqual([3, 4, 2, 1]);
  });

  it("keeps a player on a chosen seat even when the earlier seat of their team is free", () => {
    expect(waitingRoomSeats([player(1, 0, 2)]).map((seat) => seat?.userId ?? null)).toEqual([null, null, 1, null]);
  });

  it("seats players without a valid stored seat on the first free seat of their team", () => {
    // Player 2's seat 1 contradicts team 0; player 3 has no seat; a player without a team is not seated.
    const seats = waitingRoomSeats([player(1, 0, 0), player(2, 0, 1), player(3, 1, null), player(4, null, 2)]);

    expect(seats.map((seat) => seat?.userId ?? null)).toEqual([1, 3, 2, null]);
  });
});

describe("canTakeSeat", () => {
  const players = [player(1, 0, 0), player(2, 0, 2), player(3, 1, 1)];

  it("refuses a full team, but lets a member of that team move within it", () => {
    expect(canTakeSeat(players, player(4, null, null), 0)).toBe(false);
    expect(canTakeSeat(players, player(4, null, null), 3)).toBe(true);
    expect(canTakeSeat(players, players[2], 3)).toBe(true);
  });

  it("refuses once ready or without a seat at the table", () => {
    expect(canTakeSeat(players, player(3, 1, 1, true), 3)).toBe(false);
    expect(canTakeSeat(players, null, 3)).toBe(false);
  });
});
