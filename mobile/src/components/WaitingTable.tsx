import { StyleSheet, Text, View } from 'react-native';

import TableFelt from '@/components/TableFelt';
import WaitingSeat, { seatSize } from '@/components/WaitingSeat';
import { colors } from '@/constants/theme';
import { displayName } from '@/lib/game';
import type { BotTier } from '@contract/cards';
import type { RoomPlayer } from '@contract/rooms';

const teamColors = [colors.primary, colors.pink];
type Spot = 'bottom' | 'left' | 'top' | 'right';
// Seats run clockwise from the bottom, like the game: even seats are Squadra 1, odd seats Squadra 2.
const spotOf: Spot[] = ['bottom', 'left', 'top', 'right'];
const placeOf = ['in basso', 'a sinistra', 'in alto', 'a destra'];

// The four seats around the felt, placed by the seat the server stores: everyone in the room sees the same table,
// and a seat never moves when someone joins.
export default function WaitingTable({ players, userId, botTier, canSit, onSit, height }: {
  players: RoomPlayer[]; userId: number; botTier: BotTier | null; canSit: (seat: number) => boolean;
  onSit: (seat: number) => void; height: number;
}) {
  const waiting = players.filter((player) => player.team === null);
  // A seat is valid when it matches the team; anyone without a valid one takes the first free seat of their team.
  const seated: (RoomPlayer | undefined)[] = [undefined, undefined, undefined, undefined];
  const teamed = players.filter((player): player is RoomPlayer & { team: 0 | 1 } => player.team !== null);
  for (const player of teamed) {
    if (player.seat !== null && player.seat % 2 === player.team && !seated[player.seat]) seated[player.seat] = player;
  }
  for (const player of teamed) {
    if (seated.includes(player)) continue;
    const free = [player.team, player.team + 2].find((seat) => !seated[seat]);
    if (free !== undefined) seated[free] = player;
  }
  const seats = {} as Record<Spot, React.ReactNode>;
  seated.forEach((player, seat) => {
    seats[spotOf[seat]] = (
      <WaitingSeat key={seat} player={player} me={player?.userId === userId} team={(seat % 2) as 0 | 1}
        bot={player ? null : botTier} place={placeOf[seat]} onSit={!player && canSit(seat) ? () => onSit(seat) : undefined} />
    );
  });

  return (
    <View style={[styles.table, { height }]}>
      <TableFelt bottom={seatSize.height / 2 - 8} />
      <View style={styles.row}>{seats.top}</View>
      <View style={[styles.row, styles.sides]}>{seats.left}{seats.right}</View>
      <View style={styles.row}>{seats.bottom}</View>
      <View pointerEvents="none" style={styles.center}>
        {([0, 1] as const).map((team) => (
          <View key={team} style={[styles.legend, { backgroundColor: teamColors[team] }]}>
            <Text style={styles.legendText}>SQUADRA {team + 1} · {players.filter((p) => p.team === team).length}/2</Text>
          </View>
        ))}
        {waiting.length > 0 && <Text numberOfLines={1} style={styles.waiting}>
          In attesa di squadra: {waiting.map((player) => displayName(player.user.username)).join(', ')}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  table: { justifyContent: 'space-between' },
  row: { alignItems: 'center' },
  sides: { flexDirection: 'row', justifyContent: 'space-between' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 6 },
  legend: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 7, borderWidth: 2, borderColor: colors.ink },
  legendText: { color: colors.ink, fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
  waiting: { maxWidth: 190, color: '#fff', fontSize: 11, fontWeight: '600' },
});
