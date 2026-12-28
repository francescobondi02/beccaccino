import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';

// The game ends when a team reaches this many points (backend GAME_WIN_POINTS, 41 by default).
export const gameTarget = 41;

function Bar({ label, points, color }: { label: string; points: number; color: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.track}><View style={[styles.fill, { backgroundColor: color, width: `${Math.min(100, points / gameTarget * 100)}%` }]} /></View>
      <Text style={styles.points}>{points}</Text>
    </View>
  );
}

// How far each team is from the target, after a hand.
export default function RoundProgress({ us, them }: { us: number; them: number }) {
  return (
    <View accessible accessibilityLabel={`Noi ${us} punti, loro ${them} punti, si vince a ${gameTarget}`} style={styles.wrap}>
      <Bar label="NOI" points={us} color={colors.primary} />
      <Bar label="LORO" points={them} color={colors.pink} />
      <Text style={styles.target}>SI VINCE A {gameTarget}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { width: 52, color: colors.text, fontSize: 13, fontWeight: '900', fontStyle: 'italic' },
  track: { flex: 1, height: 16, borderRadius: 8, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.background, overflow: 'hidden' },
  fill: { height: '100%' },
  points: { width: 34, textAlign: 'right', color: colors.text, fontSize: 22, fontWeight: '900', fontStyle: 'italic' },
  target: { alignSelf: 'flex-end', color: colors.muted, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
});
