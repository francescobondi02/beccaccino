import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import useReducedMotion from '@/hooks/useReducedMotion';
import { colors } from '@/constants/theme';

const phrase = 'QUATTRO AMICI ✳︎ DUE SQUADRE ✳︎ QUARANTA CARTE ✳︎ ZERO NOIA ✳︎ ';

// The website's acid manifesto strip: slow marquee, static when reduced motion is on.
export default function Ticker() {
  const [shift] = useState(() => new Animated.Value(0));
  const [loopWidth, setLoopWidth] = useState(0);
  const reduceMotion = useReducedMotion() !== false;

  useEffect(() => {
    if (reduceMotion || !loopWidth) return;
    shift.setValue(0);
    const loop = Animated.loop(Animated.timing(shift, {
      toValue: -loopWidth, duration: loopWidth * 28, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }));
    loop.start();
    return () => loop.stop();
  }, [loopWidth, reduceMotion, shift]);

  return (
    <View accessible accessibilityLabel="Quattro amici. Due squadre. Quaranta carte. Zero noia." style={styles.strip}>
      <Animated.View importantForAccessibility="no-hide-descendants" style={[styles.row, { transform: [{ translateX: shift }] }]}>
        {[0, 1, 2].map((copy) => (
          <Text key={copy} numberOfLines={1} style={styles.text}
            onLayout={copy === 0 ? ({ nativeEvent: { layout } }) => setLoopWidth(layout.width) : undefined}>{phrase}</Text>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { position: 'absolute', left: -24, right: -24, bottom: 14, height: 28, overflow: 'hidden', justifyContent: 'center', borderTopWidth: 2, borderBottomWidth: 2,
    borderColor: colors.ink, backgroundColor: colors.primary, transform: [{ rotate: '-2deg' }] },
  row: { flexDirection: 'row', width: 4000 },
  text: { color: colors.ink, fontSize: 15, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.9 },
});
