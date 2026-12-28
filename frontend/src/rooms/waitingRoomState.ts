import type { RoomPlayer } from "@contract/rooms";

// Seats run clockwise from the bottom, like the game: even seats are Squadra 1, odd seats Squadra 2.
export const SEAT_PLACES = ["in basso", "a sinistra", "in alto", "a destra"] as const;

// The four waiting-room seats, placed by the seat the server stores so every viewer sees the same table. A player
// whose stored seat is missing or does not match their team takes the first free seat of that team.
export function waitingRoomSeats(players: RoomPlayer[]): (RoomPlayer | null)[] {
  const seats: (RoomPlayer | null)[] = [null, null, null, null];
  const teamed = players.filter((player): player is RoomPlayer & { team: 0 | 1 } => player.team !== null);
  for (const player of teamed) {
    if (player.seat !== null && player.seat % 2 === player.team && !seats[player.seat]) seats[player.seat] = player;
  }
  for (const player of teamed) {
    if (seats.includes(player)) continue;
    const free = [player.team, player.team + 2].find((seat) => !seats[seat]);
    if (free !== undefined) seats[free] = player;
  }
  return seats;
}

// A seat can be taken while you are not ready and the team (yours or the seat's) has room.
export function canTakeSeat(players: RoomPlayer[], me: RoomPlayer | null, seat: number): boolean {
  if (!me || me.isReady) return false;
  return me.team === seat % 2 || players.filter((player) => player.team === seat % 2).length < 2;
}
