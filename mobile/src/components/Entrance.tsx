import { useEffect, useState, type PropsWithChildren } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import useReducedMotion from '@/hooks/useReducedMotion';

// Springs its children up into place with a slight overshoot; `index` staggers a list.
export default function Entrance({ index = 0, style, children }: PropsWithChildren<{ index?: number; style?: StyleProp<ViewStyle> }>) {
  const reduced = useReducedMotion() !== false;
  const [pop] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) return;
    const animation = Animated.spring(pop, { toValue: 1, delay: Math.min(index, 8) * 55, damping: 9, stiffness: 170, mass: 0.8, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [index, pop, reduced]);
  return (
    <Animated.View style={[style, { opacity: pop.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [
      { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) },
      { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}
