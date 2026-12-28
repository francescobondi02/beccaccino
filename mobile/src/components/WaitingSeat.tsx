import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BotIcon } from '@/components/LobbyIcons';
import { colors } from '@/constants/theme';
import { botTierLabels, displayName } from '@/lib/game';
import { touchFeedback } from '@/lib/haptics';
import type { BotTier } from '@contract/cards';
import type { RoomPlayer } from '@contract/rooms';

export const seatSize = { width: 150, height: 60 };
const teamColors = [colors.primary, colors.pink];
const initials = (name: string) => name.split(/[\s._-]+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();

// One seat of the waiting table: a taken seat, a seat you can take, or a free seat that a bot will fill.
export default function WaitingSeat({ player, me, team, bot, place, onSit }: {
  player: RoomPlayer | undefined; me: boolean; team: 0 | 1; bot: BotTier | null; place: string; onSit?: () => void;
}) {
  const color = teamColors[team];
  const teamNumber = team + 1;
  if (!player && onSit) return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Siediti nella squadra ${teamNumber}, ${place}`}
      onPress={() => { touchFeedback(); onSit(); }}
      style={({ pressed }) => [styles.seat, styles.open, { borderColor: color, backgroundColor: `${color}1f` }, pressed && styles.pressed]}>
      <Text style={[styles.openText, { color }]}>＋ SIEDITI QUI</Text>
      <Text style={[styles.team, { color }]}>SQUADRA {teamNumber}</Text>
    </Pressable>
  );
  if (!player) return (
    <View accessible accessibilityLabel={bot ? `Posto per un bot ${botTierLabels[bot as keyof typeof botTierLabels] ?? bot}` : 'Posto libero'}
      style={[styles.seat, styles.empty]}>
      <View style={[styles.avatar, styles.avatarEmpty]}>{bot ? <BotIcon size={20} color={colors.muted} /> : <Text style={styles.avatarEmptyText}>✕</Text>}</View>
      <View style={styles.text}>
        <Text numberOfLines={1} style={styles.emptyName}>{bot ? 'Bot' : 'Posto libero'}</Text>
        {bot && <Text numberOfLines={1} style={styles.status}>{botTierLabels[bot as keyof typeof botTierLabels] ?? bot}</Text>}
      </View>
    </View>
  );
  const name = displayName(player.user.username);
  return (
    <View accessible accessibilityLabel={`${name}${me ? ' (tu)' : ''}, ${player.isReady ? 'pronto' : 'non ancora pronto'}`}
      style={[styles.seat, { borderColor: color, backgroundColor: colors.surface }]}>
      <View style={[styles.avatar, { backgroundColor: color }]}>
        <Text style={styles.avatarText}>{initials(name)}</Text>
        {player.isReady && <View style={styles.check}><Text style={styles.checkText}>✓</Text></View>}
      </View>
      <View style={styles.text}>
        <View style={styles.nameRow}>
          <Text numberOfLines={1} style={styles.name}>{name}</Text>
          {me && <View style={styles.you}><Text style={styles.youText}>Tu</Text></View>}
        </View>
        <View style={styles.nameRow}>
          <View style={[styles.dot, player.isReady && styles.dotReady]} />
          <Text style={[styles.status, player.isReady && styles.statusReady]}>{player.isReady ? 'Pronto' : 'Non pronto'}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  seat: { ...seatSize, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, borderRadius: 14, borderWidth: 2 },
  pressed: { transform: [{ scale: 0.96 }] },
  open: { flexDirection: 'column', justifyContent: 'center', gap: 2, borderStyle: 'dashed' },
  openText: { fontSize: 14, fontWeight: '900', fontStyle: 'italic' },
  team: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  empty: { borderStyle: 'dashed', borderColor: colors.line, backgroundColor: '#101014e6' },
  avatar: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  check: { position: 'absolute', right: -6, bottom: -6, width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.surface,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  checkText: { color: colors.ink, fontSize: 10, fontWeight: '900' },
  avatarEmpty: { backgroundColor: '#2a2536' },
  avatarEmptyText: { color: colors.muted, fontSize: 14, fontWeight: '800' },
  text: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, color: colors.text, fontSize: 14, fontWeight: '800' },
  emptyName: { color: colors.text, fontSize: 13, fontWeight: '700' },
  you: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: colors.line },
  youText: { color: colors.text, fontSize: 11, fontWeight: '800' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.muted },
  dotReady: { backgroundColor: colors.primary },
  status: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  statusReady: { color: colors.primary },
});
