jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
  createAudioPlayer: jest.fn(() => ({ seekTo: jest.fn(() => Promise.resolve()), play: jest.fn() })),
}));

jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));
// Reanimated has no native runtime under Jest: values are plain objects and layout animations are inert.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const chain: unknown = new Proxy(function chained() {}, { get: () => chain, apply: () => chain });
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (value: unknown) => ({ value }),
    useAnimatedStyle: () => ({}),
    withSpring: (value: unknown) => value,
    withTiming: (value: unknown) => value,
    interpolate: (value: number) => value,
    Extrapolation: { CLAMP: 'clamp' },
    LinearTransition: chain, ZoomIn: chain, FadeIn: chain, ReduceMotion: chain,
  };
});
// Gesture Handler has no native side under Jest: keep each pan config so tests can drive its callbacks.
jest.mock('react-native-gesture-handler', () => {
  const { View } = jest.requireActual('react-native');
  return {
    GestureHandlerRootView: View,
    GestureDetector: ({ children }: { children: unknown }) => children,
    usePanGesture: jest.fn((config: unknown) => config),
  };
});
