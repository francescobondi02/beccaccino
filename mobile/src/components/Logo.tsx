import { StyleSheet, Text, View } from 'react-native';

import BeccaMark from './BeccaMark';
import { colors } from '@/constants/theme';

// The website header brand: tilted denara coin, BECCA wordmark and tagline.
export default function Logo({ size = 44, tagline = true }: { size?: number; tagline?: boolean }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="BECCA" style={styles.brand}>
      <View style={styles.tilt}><BeccaMark size={size} /></View>
      <View>
        <Text style={[styles.word, { fontSize: size * 0.72, lineHeight: size * 0.75 }]}>BECCA</Text>
        {tagline && <Text style={styles.tagline}>VECCHIA SCUOLA. NUOVA ENERGIA.</Text>}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tilt: { transform: [{ rotate: '-8deg' }] },
  word: { color: colors.text, fontWeight: '900', fontStyle: 'italic', letterSpacing: -2.5 },
  tagline: { marginTop: 3, color: colors.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
});
