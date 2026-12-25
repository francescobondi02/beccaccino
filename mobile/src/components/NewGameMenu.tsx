import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import GlassSurface, { GlassGroup } from './GlassSurface';
import { ArrowRightIcon, BotIcon, HashIcon, PlusIcon, UsersIcon } from './LobbyIcons';
import { colors } from '@/constants/theme';
import useReducedMotion from '@/hooks/useReducedMotion';
import { touchFeedback } from '@/lib/haptics';
import { playSound } from '@/lib/sound';

const FAB = 64;
const BUBBLE = 56;
const RADIUS = 112;
const CODE_WIDTH = 236;
// Up, up-left, left: an arc around the button.
const arc = [{ dx: 0, dy: -RADIUS }, { dx: -RADIUS * 0.7071, dy: -RADIUS * 0.7071 }, { dx: -RADIUS, dy: 0 }] as const;

type Option = { label: string; a11y: string; busyLabel?: string; disabled: boolean; onPress: () => void };

function Bubble({ index, open, fade, tint, icon, label, a11y, disabled, onPress, children, width, labelHidden }: {
  index: number; open: Animated.Value; fade: Animated.Value; tint: string; icon: ReactNode; label: string; a11y: string; disabled: boolean;
  onPress: () => void; children?: ReactNode; width?: Animated.Value; labelHidden?: boolean;
}) {
  const { dx, dy } = arc[index];
  // Each bubble leaves a beat after the previous one; the spring overshoot makes it stretch past its slot and settle back.
  const lag = index * 0.14;
  const stagger = (from: number, to: number) => open.interpolate({ inputRange: [lag, 1], outputRange: [from, to], extrapolateLeft: 'clamp' });
  return (
    <Animated.View pointerEvents="box-none" style={[styles.bubbleSlot, { right: 4 - dx, bottom: 4 - dy, width: width ? CODE_WIDTH : BUBBLE,
      opacity: width ? stagger(0, 1) : Animated.multiply(stagger(0, 1), fade),
      transform: [{ translateX: stagger(-dx, 0) }, { translateY: stagger(-dy, 0) }, { rotate: open.interpolate({ inputRange: [lag, 1], outputRange: ['-75deg', '0deg'], extrapolateLeft: 'clamp' }) }, { scale: width ? stagger(0.001, 1) : Animated.multiply(stagger(0.001, 1), fade.interpolate({ inputRange: [0, 1], outputRange: [0.001, 1] })) }] }]}>
      <Animated.View style={{ position: 'absolute', right: 0, width: width ?? BUBBLE, height: BUBBLE }}>
        <Pressable accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled || !!children} onPress={onPress}
          style={StyleSheet.absoluteFill}>
          <GlassSurface interactive tint={tint} style={styles.bubble}>
            {children ?? <View style={styles.center}>{icon}</View>}
          </GlassSurface>
        </Pressable>
      </Animated.View>
      {!labelHidden && <Text numberOfLines={1} style={[styles.label, disabled && styles.labelOff]}>{label}</Text>}
    </Animated.View>
  );
}

// The "+" that opens the three ways to start a game: create a room, practise with bots, join with a code.
export default function NewGameMenu({ create, practice, onJoin, busy }: {
  create: Option; practice: Option; onJoin: (code: string) => void; busy: boolean;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion() !== false;
  const [opened, setOpened] = useState(false);
  // Native glass ignores opacity, so the bubbles must leave the tree when closed or they show through the plus.
  const [mounted, setMounted] = useState(false);
  const [codeMode, setCodeMode] = useState(false);
  const [code, setCode] = useState('');
  const [keyboard, setKeyboard] = useState(0);
  const [open] = useState(() => new Animated.Value(0));
  const [squish] = useState(() => new Animated.Value(1));
  const [codeWidth] = useState(() => new Animated.Value(BUBBLE));
  const [fade] = useState(() => new Animated.Value(1));
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (reduced) { open.setValue(opened ? 1 : 0); return; }
    const animation = Animated.spring(open, { toValue: opened ? 1 : 0, damping: opened ? 6.5 : 15, stiffness: opened ? 140 : 190, mass: 0.9, useNativeDriver: true });
    animation.start(({ finished }) => { if (finished && !opened) setMounted(false); });
    return () => animation.stop();
  }, [open, opened, reduced]);
  useEffect(() => {
    const animation = Animated.timing(codeWidth, { toValue: codeMode ? CODE_WIDTH : BUBBLE, duration: reduced ? 0 : 220,
      easing: Easing.out(Easing.cubic), useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [codeMode, codeWidth, reduced]);
  useEffect(() => {
    const animation = Animated.timing(fade, { toValue: codeMode ? 0 : 1, duration: reduced ? 0 : 160, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [codeMode, fade, reduced]);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', ({ endCoordinates }) => setKeyboard(Math.max(0, endCoordinates.height - insets.bottom)));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboard(0));
    return () => { show.remove(); hide.remove(); };
  }, [insets.bottom]);

  const close = () => { Keyboard.dismiss(); setCodeMode(false); setOpened(false); if (reduced) setMounted(false); };
  const toggle = () => { touchFeedback(); playSound('tap'); if (opened) close(); else { setMounted(true); setOpened(true); } };
  const run = (option: Option) => () => { touchFeedback(); close(); option.onPress(); };
  const validCode = /^[A-Z0-9]{6}$/.test(code);
  const submit = () => { if (!validCode || busy) return; touchFeedback(); const joining = code; close(); setCode(''); onJoin(joining); };
  const spin = open.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '135deg'] });

  return (
    <>
      <Animated.View pointerEvents={opened ? 'auto' : 'none'} style={[styles.scrim, { opacity: open }]}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
      </Animated.View>
      <GlassGroup spacing={40} style={[styles.menu, { right: 24, bottom: 14 + keyboard }]}>
        {mounted && <View pointerEvents={opened ? 'box-none' : 'none'} accessibilityElementsHidden={!opened}
          importantForAccessibility={opened ? 'auto' : 'no-hide-descendants'} style={StyleSheet.absoluteFill}>
          <Bubble index={0} open={open} fade={fade} tint={colors.primary} icon={<UsersIcon color={colors.ink} />} a11y={create.a11y}
            label={create.busyLabel ?? create.label} disabled={create.disabled || codeMode} onPress={run(create)} />
          <Bubble index={1} open={open} fade={fade} tint={colors.pink} icon={<BotIcon color={colors.ink} />} a11y={practice.a11y}
            label={practice.busyLabel ?? practice.label} disabled={practice.disabled || codeMode} onPress={run(practice)} />
          <Bubble index={2} open={open} fade={fade} tint={colors.purple} icon={<HashIcon color={colors.text} />} a11y="Entra con un codice"
            label="Codice" disabled={busy} width={codeWidth} labelHidden={codeMode}
            onPress={() => { touchFeedback(); setCodeMode(true); setTimeout(() => input.current?.focus(), 60); }}>
            {codeMode ? (
              <View style={styles.codeRow}>
                <TextInput ref={input} accessibilityLabel="Codice stanza" placeholder="ABC123" placeholderTextColor="#ffffff80"
                  value={code} onChangeText={(value) => setCode(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                  autoCapitalize="characters" autoCorrect={false} maxLength={6} returnKeyType="go" onSubmitEditing={submit}
                  selectionColor={colors.primary} style={styles.codeInput} />
                <Pressable accessibilityRole="button" accessibilityLabel="Entra" disabled={!validCode || busy} onPress={submit}
                  style={[styles.go, (!validCode || busy) && styles.goOff]}>
                  <ArrowRightIcon size={22} color={colors.ink} />
                </Pressable>
              </View>
            ) : null}
          </Bubble>
        </View>}
        <Pressable accessibilityRole="button" accessibilityLabel="Nuova partita" accessibilityState={{ expanded: opened }} onPress={toggle}
          onPressIn={() => Animated.spring(squish, { toValue: 0.82, damping: 12, stiffness: 400, useNativeDriver: true }).start()}
          onPressOut={() => Animated.spring(squish, { toValue: 1, damping: 5, stiffness: 260, useNativeDriver: true }).start()}
          style={styles.fabHit}>
          <Animated.View style={{ transform: [{ scale: squish }] }}>
            <GlassSurface interactive solid tint={colors.primary} style={styles.fab}>
              <Animated.View style={[styles.center, { transform: [{ rotate: spin }] }]}><PlusIcon size={32} color={colors.ink} /></Animated.View>
            </GlassSurface>
          </Animated.View>
        </Pressable>
      </GlassGroup>
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', top: -200, left: -200, right: -200, bottom: -200, backgroundColor: '#08060d99', zIndex: 20 },
  // Big enough to hold the whole arc and the open code field: iOS only delivers touches inside a parent's bounds.
  menu: { position: 'absolute', width: CODE_WIDTH + RADIUS + FAB, height: RADIUS + FAB + 40, zIndex: 30 },
  fabHit: { position: 'absolute', right: 0, bottom: 0, width: FAB, height: FAB, zIndex: 2 },
  fab: { width: FAB, height: FAB, borderRadius: FAB / 2, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bubbleSlot: { position: 'absolute', width: BUBBLE, height: BUBBLE, zIndex: 1 },
  bubble: { flex: 1, borderRadius: BUBBLE / 2, overflow: 'hidden' },
  label: { position: 'absolute', top: BUBBLE / 2 - 10, right: BUBBLE + 10, width: 120, textAlign: 'right', color: colors.text, fontSize: 14,
    fontWeight: '800', textShadowColor: '#000', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  labelOff: { opacity: 0.5 },
  codeRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 16, paddingRight: 6 },
  codeInput: { flex: 1, height: BUBBLE, color: colors.text, fontSize: 18, fontWeight: '800', letterSpacing: 3 },
  go: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  goOff: { opacity: 0.4 },
});
