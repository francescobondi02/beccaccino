import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import ActionButton from './ActionButton';
import GameDialog from './GameDialog';
import { colors } from '@/constants/theme';

// A yes/no question: one line of consequence, stay on the left in green, the risky choice on the right in pink.
export default function ConfirmDialog({ title, text, stay, confirm, visible, busy, onStay, onConfirm, children }: PropsWithChildren<{
  title: string; text: string; stay: string; confirm: string; visible: boolean; busy?: boolean;
  onStay: () => void; onConfirm: () => void;
}>) {
  return (
    <GameDialog title={title} visible={visible} onClose={onStay}>
      <Text style={styles.text}>{text}</Text>
      {children}
      <View style={styles.row}>
        <View style={styles.cell}><ActionButton label={stay} disabled={busy} onPress={onStay} /></View>
        <View style={styles.cell}><ActionButton danger label={confirm} disabled={busy} onPress={onConfirm} /></View>
      </View>
    </GameDialog>
  );
}
const styles = StyleSheet.create({
  text: { color: colors.text, fontSize: 16, lineHeight: 22 },
  row: { flexDirection: 'row', gap: 12 },
  cell: { flex: 1 },
});
