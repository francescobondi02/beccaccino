import { StyleSheet, Text, View } from 'react-native';

import TableFelt from '@/components/TableFelt';
import WaitingSeat, { seatSize } from '@/components/WaitingSeat';
import { colors } from '@/constants/theme';
import { displayName } from '@/lib/game';
import type { BotTier } from '@contract/cards';
import type { RoomPlayer } from '@contract/rooms';

const teamColors = [colors.primary, colors.pink];
type Spot = 'bottom' | 'top' | 'left' | 'right';

// The four seats around the felt. You sit at the bottom with your partner opposite, like at the real table.
export default function WaitingTable({ players, userId, botTier, canSit, onSit, height }: {
  players: RoomPlayer[]; userId: number; botTier: BotTier | null; canSit: (team: 0 | 1) => boolean;
  onSit: (team: 0 | 1) => void; height: number;
}) {
  const me = players.find((player) => player.userId === userId);
  const ourTeam = me?.team ?? 0;
  const spots: Record<0 | 1, [Spot, Spot]> = ourTeam === 0
    ? { 0: ['bottom', 'top'], 1: ['left', 'right'] } : { 0: ['left', 'right'], 1: ['bottom', 'top'] };
  const waiting = players.filter((player) => player.team === null);
  const seats = {} as Record<Spot, React.ReactNode>;
  for (const team of [0, 1] as const) {
    const members = players.filter((player) => player.team === team)
      .sort((a, b) => Number(b.userId === userId) - Number(a.userId === userId));
    [0, 1].forEach((index) => {
      seats[spots[team][index]] = (
        <WaitingSeat key={`${team}-${index}`} player={members[index]} me={members[index]?.userId === userId} team={team}
          bot={members[index] ? null : botTier} onSit={canSit(team) ? () => onSit(team) : undefined} />
      );
    });
  }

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
