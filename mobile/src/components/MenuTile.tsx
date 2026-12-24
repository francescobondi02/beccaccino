import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';
import { touchFeedback } from '@/lib/haptics';
import { playSound } from '@/lib/sound';

// A square menu choice: icon over a one-word label. `danger` is for the choice that ends the game.
export default function MenuTile({ icon, label, name, danger, disabled, selected, onPress }: {
  icon: (color: string) => ReactNode; label: string; name?: string; danger?: boolean; disabled?: boolean;
  selected?: boolean; onPress: () => void;
}) {
  const color = disabled ? colors.muted : danger ? colors.pink : colors.text;
  return (
    <Pressable accessibilityRole={selected === undefined ? 'button' : 'switch'} accessibilityLabel={name ?? label}
      accessibilityState={selected === undefined ? { disabled: !!disabled } : { checked: selected, disabled: !!disabled }}
      disabled={disabled} onPress={() => { touchFeedback(); playSound('tap'); onPress(); }}
      style={({ pressed }) => [styles.tile, danger && styles.danger, disabled && styles.disabled, pressed && styles.pressed]}>
      <View style={styles.icon}>{icon(color)}</View>
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  tile: { flex: 1, minHeight: 76, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 12,
    borderWidth: 2, borderColor: colors.purple, backgroundColor: colors.background },
  danger: { borderColor: colors.pink },
  disabled: { borderColor: colors.line, opacity: 0.6 },
  pressed: { transform: [{ scale: 0.96 }] },
  icon: { height: 28, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, fontWeight: '800' },
});
