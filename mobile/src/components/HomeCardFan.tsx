import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Animated, AppState, Easing, Pressable, StyleSheet, View } from 'react-native';

import HomeCardArt, { type HomeCard } from '@/components/HomeCardArt';
import useReducedMotion from '@/hooks/useReducedMotion';

const cards: HomeCard[] = ['asso_denari', 'tre_spade', 're_coppe', 'cavallo_bastoni', 'due_denari'];

// The website hero fan: cards pivot from a point below them and later cards sit on top.
export default function HomeCardFan() {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [float] = useState(() => new Animated.Value(0));
  const [touch] = useState(() => new Animated.Value(0));
  const reduceMotion = useReducedMotion() !== false;
  const cardHeight = Math.min(height * 0.56, width * 0.36);
  const cardWidth = cardHeight * 0.63;

  useFocusEffect(useCallback(() => {
    if (reduceMotion) return;
    let animation: Animated.CompositeAnimation | undefined;
    const stop = () => {
      animation?.stop();
      animation = undefined;
      float.setValue(0);
      touch.setValue(0);
    };
    const update = (state: typeof AppState.currentState) => {
      stop();
      if (state !== 'active') return;
      animation = Animated.loop(Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
        Animated.timing(float, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
      ]));
      animation.start();
    };
    update(AppState.currentState);
    const subscription = AppState.addEventListener('change', update);
    return () => {
      subscription.remove();
      stop();
    };
  }, [float, reduceMotion, touch]));

  const tilt = (toValue: number) => {
    if (reduceMotion) return;
    Animated.spring(touch, { toValue, stiffness: 110, damping: 18, mass: 1, useNativeDriver: true, isInteraction: false }).start();
  };

  return (
    <View testID="home-card-artwork" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={styles.scene} onLayout={({ nativeEvent: { layout } }) => setSize(layout)}>
      <Pressable testID="home-card-touch" accessible={false} focusable={false}
        onPressIn={() => tilt(1)} onPressOut={() => tilt(0)} style={StyleSheet.absoluteFill}>
        {width > 0 && <>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {
            transform: [
              { perspective: 700 },
              { rotateX: touch.interpolate({ inputRange: [0, 1], outputRange: ['-7deg', '6deg'] }) },
              { rotateY: touch.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '8deg'] }) },
            ],
          }]}>
            {cards.map((card, index) => (
              <Animated.View key={index} testID="home-card" style={[styles.card, {
                width: cardWidth, height: cardHeight,
                left: (width - cardWidth) / 2,
                top: height * 0.32,
                transformOrigin: '50% 112.5%',
                transform: [
                  { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, (index % 2 ? 1 : -1) * height * 0.02] }) },
                  { translateY: Math.abs(index - 2) * 15 * (cardWidth / 126) },
                  { rotate: `${(index - 2) * 17}deg` },
                ],
              }]}>
                <HomeCardArt card={card} width={cardWidth} height={cardHeight} />
              </Animated.View>
            ))}
          </Animated.View>
        </>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: StyleSheet.absoluteFill,
  card: {
    position: 'absolute', borderRadius: 8, backgroundColor: '#fffef8',
    shadowColor: '#1d123a', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.45, shadowRadius: 0,
    elevation: 8,
  },
});
