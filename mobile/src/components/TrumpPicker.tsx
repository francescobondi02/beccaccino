import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/constants/theme';
import { cardImage } from '@/lib/cardImages';
import { cardKey, cardLabel, suits } from '@/lib/game';
import { touchFeedback } from '@/lib/haptics';
import type { Card, Suit } from '@contract/cards';

const symbols = {
  denara: require('../../assets/suits/denara.png'), coppe: require('../../assets/suits/coppe.png'),
  spade: require('../../assets/suits/spade.png'), bastoni: require('../../assets/suits/bastoni.png'),
} as const;
const names = { denara: 'Denari', coppe: 'Coppe', spade: 'Spade', bastoni: 'Bastoni' } as const;
// Strongest first, as in the rules.
const strength = ['tre', 'due', 'asso', 're', 'cavallo', 'fante', 'sette', 'sei', 'cinque', 'quattro'];

// The website's briscola choice: your hand, then one symbol per suit. Pressing a suit lifts its cards and dims the rest.
export default function TrumpPicker({ hand, enabled, onChoose }: { hand: Card[]; enabled: boolean; onChoose: (suit: Suit) => void }) {
  const [focused, setFocused] = useState<Suit | null>(null);
  const sorted = [...hand].sort((a, b) => suits.indexOf(a.suit) - suits.indexOf(b.suit) || strength.indexOf(a.value) - strength.indexOf(b.value));
  return (
    <>
      <View style={styles.hand}>{sorted.map((card, index) => (
        <Image key={cardKey(card)} source={cardImage(card)} accessible accessibilityLabel={cardLabel(card)}
          style={[styles.card, index > 0 && styles.overlap, focused !== null && (card.suit === focused ? styles.match : styles.dim)]} />))}
      </View>
      <View style={styles.suits}>{suits.map((suit) => {
        const count = hand.filter((card) => card.suit === suit).length;
        return (
          <Pressable key={suit} accessibilityRole="button" accessibilityLabel={`${names[suit]}, ${count === 1 ? '1 carta' : `${count} carte`}`}
            accessibilityState={{ disabled: !enabled }} disabled={!enabled}
            onPressIn={() => setFocused(suit)} onPressOut={() => setFocused(null)}
            onPress={() => { touchFeedback(); onChoose(suit); }}
            style={({ pressed }) => [styles.suit, pressed && styles.pressed, !enabled && styles.disabled]}>
            <Image source={symbols[suit]} accessible={false} style={styles.symbol} />
            <Text style={styles.name}>{names[suit].toUpperCase()}</Text>
            <Text style={styles.count}>{count === 1 ? '1 carta' : `${count} carte`}</Text>
          </Pressable>
        );
      })}</View>
    </>
  );
}

const styles = StyleSheet.create({
  hand: { flexDirection: 'row', justifyContent: 'center', paddingVertical: 4 },
  card: { width: 54, height: 86, borderRadius: 5, borderWidth: 1.5, borderColor: '#0d0816', backgroundColor: '#fffef8', resizeMode: 'contain' },
  overlap: { marginLeft: -14 },
  match: { transform: [{ translateY: -8 }] },
  dim: { opacity: 0.35 },
  suits: { flexDirection: 'row', gap: 10 },
  suit: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 8, borderRadius: 14, borderWidth: 3, borderBottomWidth: 7,
    borderColor: '#0d0816', backgroundColor: '#7b4ddb' },
  pressed: { transform: [{ translateY: 3 }, { scale: 0.97 }], borderBottomWidth: 4 },
  disabled: { opacity: 0.5 },
  symbol: { width: 40, height: 64, resizeMode: 'contain' },
  name: { color: colors.text, fontSize: 12, fontWeight: '900', fontStyle: 'italic' },
  count: { color: colors.text, fontSize: 11, fontWeight: '700', opacity: 0.85 },
});
