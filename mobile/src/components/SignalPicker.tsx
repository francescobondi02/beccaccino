import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import useReducedMotion from '@/hooks/useReducedMotion';
import { fonts, hard } from '@/constants/theme';
import { touchFeedback } from '@/lib/haptics';
import { signals } from '@/lib/game';
import type { Signal } from '@contract/cards';

const ink = '#17121f';
const fills = { striscio: '#d9ff43', busso: '#ff73bf', volo: '#b899ff', none: '#3a3350' } as const;
type Choice = Signal | 'none';

// Comic bubble of the website: halftone dots, thick outline, hard shadow, italic caps.
export function SignalBubble({ signal, label, width, height, fontSize, tilt = 0 }: {
  signal: Choice; label: string; width: number; height: number; fontSize: number; tilt?: number;
}) {
  const light = signal === 'none';
  return (
    <View style={[styles.bubble, { width, height, backgroundColor: fills[signal], transform: [{ rotate: `${tilt}deg` }] }]}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs><Pattern id="dots" width={6} height={6} patternUnits="userSpaceOnUse"><Circle cx={3} cy={3} r={1} fill={`${ink}30`} /></Pattern></Defs>
        <Rect width={width} height={height} fill="url(#dots)" />
      </Svg>
      <Text numberOfLines={1} style={[styles.text, { fontSize, color: light ? '#f8f5ff' : ink }, !light && styles.shine]}>{label}</Text>
    </View>
  );
}

const options: { value: Choice; label: string; hint: string }[] = [
  ...signals.map((value) => ({ value, label: value.toUpperCase(), hint: {
    striscio: 'Inclusa questa carta, ho almeno 3 carte di questo seme',
    busso: 'Gioca la carta più alta di questo seme',
    volo: 'Non ho più carte di questo seme',
  }[value] })),
  { value: 'none', label: 'NIENTE', hint: 'Gioca la carta senza dire nulla' },
];

function Option({ index, reduced, onPress, disabled, value, label, hint }: {
  index: number; reduced: boolean; onPress: () => void; disabled: boolean; value: Choice; label: string; hint: string;
}) {
  const [pop] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) return;
    const animation = Animated.spring(pop, { toValue: 1, delay: index * 70, damping: 9, stiffness: 190, mass: 0.7, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [index, pop, reduced]);
  return (
    <Animated.View style={{ opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [
      { translateX: pop.interpolate({ inputRange: [0, 1], outputRange: [-40 - index * 30, 0] }) },
      { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) }] }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label.toLowerCase()} accessibilityHint={hint} disabled={disabled}
        onPress={() => { touchFeedback('play'); onPress(); }}
        style={({ pressed }) => [pressed && styles.pressed, disabled && styles.disabled]}>
        <SignalBubble signal={value} label={label} width={86} height={38} fontSize={13} tilt={index % 2 ? 2 : -2} />
      </Pressable>
    </Animated.View>
  );
}

// Offered after the leader picks a card: a signal is optional and playing the card is what happens next.
export default function SignalPicker({ onSelect, disabled }: { onSelect: (signal: Signal | null) => void; disabled: boolean }) {
  const reduced = useReducedMotion() !== false;
  return (
    <View accessibilityRole="toolbar" accessibilityLabel="Vuoi dichiarare un segnale con questa carta?" style={styles.row}>
      {options.map((option, index) => <Option key={option.value} index={index} reduced={reduced} disabled={disabled}
        value={option.value} label={option.label} hint={option.hint} onPress={() => onSelect(option.value === 'none' ? null : option.value)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bubble: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: ink,
    borderTopLeftRadius: 14, borderTopRightRadius: 8, borderBottomRightRadius: 13, borderBottomLeftRadius: 5, ...hard(ink, 3) },
  text: { ...fonts.display, fontStyle: 'italic', letterSpacing: -0.5 },
  shine: { textShadowColor: '#ffffff70', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 0 },
  pressed: { transform: [{ translateY: 3 }] },
  disabled: { opacity: 0.5 },
});
