import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Animated, AppState, Easing } from 'react-native';

import useReducedMotion from '@/hooks/useReducedMotion';

// Linear 0 -> toValue loop that runs only while the screen is focused, the app is active and motion is allowed.
export default function useFocusedLoop(value: Animated.Value, toValue: number, duration: number, enabled = true) {
  const reduceMotion = useReducedMotion() !== false;
  useFocusEffect(useCallback(() => {
    if (reduceMotion || !enabled) return;
    let animation: Animated.CompositeAnimation | undefined;
    const update = (state: typeof AppState.currentState) => {
      animation?.stop();
      animation = undefined;
      value.setValue(0);
      if (state !== 'active') return;
      animation = Animated.loop(Animated.timing(value, { toValue, duration, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
      animation.start();
    };
    update(AppState.currentState);
    const subscription = AppState.addEventListener('change', update);
    return () => {
      subscription.remove();
      animation?.stop();
      value.setValue(0);
    };
  }, [duration, enabled, reduceMotion, toValue, value]));
}
