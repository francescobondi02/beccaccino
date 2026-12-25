import type { PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { LinearTransition, ReduceMotion, ZoomIn } from 'react-native-reanimated';

// Springs its children in on the UI thread with a slight overshoot, and glides siblings when the list changes.
// `index` staggers a list. Reduced motion is honoured by Reanimated itself.
export default function Entrance({ index = 0, style, children }: PropsWithChildren<{ index?: number; style?: StyleProp<ViewStyle> }>) {
  return (
    <Animated.View style={style}
      layout={LinearTransition.springify().damping(15).stiffness(180).reduceMotion(ReduceMotion.System)}
      entering={ZoomIn.delay(Math.min(index, 8) * 60).springify().damping(10).stiffness(170).mass(0.8).reduceMotion(ReduceMotion.System)}>
      {children}
    </Animated.View>
  );
}
