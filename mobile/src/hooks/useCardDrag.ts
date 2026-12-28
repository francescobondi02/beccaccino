import { useEffect, useRef } from 'react';
import { usePanGesture } from 'react-native-gesture-handler';
import { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { touchFeedback } from '@/lib/haptics';

const dropDistance = 70;
const back = { damping: 14, stiffness: 220, mass: 0.7 };

// Drag a hand card upwards onto the table to play it. Taps and long presses still reach the card's Pressable:
// the pan only activates once the finger moves 8 pt. The card follows the finger on the UI thread, tilting and
// growing as it goes. `onDrop` resolves false to send the card back.
export default function useCardDrag(enabled: boolean, onDrop: () => Promise<boolean>, onDrag?: (active: boolean) => void) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const latest = useRef({ onDrop, onDrag });
  useEffect(() => { latest.current = { onDrop, onDrag }; });
  const settle = () => {
    x.value = withSpring(0, back);
    y.value = withSpring(0, back);
  };
  const begin = () => { touchFeedback(); latest.current.onDrag?.(true); };
  const release = (travelled: number) => {
    latest.current.onDrag?.(false);
    if (travelled > -dropDistance) { settle(); return; }
    void latest.current.onDrop().then((played) => { if (!played) settle(); });
  };
  const cancel = () => { latest.current.onDrag?.(false); settle(); };

  const gesture = usePanGesture({
    enabled,
    minDistance: 8,
    onActivate: () => { 'worklet'; scheduleOnRN(begin); },
    onUpdate: (event) => { 'worklet'; x.value = event.translationX; y.value = event.translationY; },
    onDeactivate: (event) => { 'worklet'; scheduleOnRN(release, event.translationY); },
    onFinalize: (event) => { 'worklet'; if (event.canceled) scheduleOnRN(cancel); },
  });
  const style = useAnimatedStyle(() => {
    const reach = interpolate(-y.value, [0, dropDistance * 2], [0, 1], Extrapolation.CLAMP);
    return { transform: [
      { translateX: x.value }, { translateY: y.value },
      { rotate: `${interpolate(x.value, [-160, 160], [-9, 9], Extrapolation.CLAMP)}deg` },
      { scale: 1 + reach * 0.12 },
    ] };
  });
  return { gesture, style };
}
