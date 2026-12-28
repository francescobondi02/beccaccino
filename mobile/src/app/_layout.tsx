import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { colors } from '@/constants/theme';
import { SessionProvider } from '@/context/SessionContext';
import { initSound } from '@/lib/sound';

export { ErrorBoundary } from 'expo-router';

// The account opens as a sheet over the current screen, like in-game panels.
const sheet = { presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } } as const;

export default function RootLayout() {
  useEffect(() => { void initSound(); }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
    <SessionProvider>
      <ThemeProvider value={DarkTheme}>
        <StatusBar hidden />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="index" options={{ title: 'BECCA' }} />
          <Stack.Screen name="account" options={{ title: 'Il tuo account', ...sheet }} />
          <Stack.Screen name="profile" options={{ title: 'Il mio profilo', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="play" options={{ title: 'Gioca', animation: 'slide_from_right' }} />
          <Stack.Screen name="room/[code]" options={{ title: 'Stanza', gestureEnabled: false, animation: 'slide_from_right' }} />
          <Stack.Screen name="game/[code]" options={{ gestureEnabled: false, animation: 'fade_from_bottom' }} />
        </Stack>
      </ThemeProvider>
    </SessionProvider>
    </GestureHandlerRootView>
  );
}
