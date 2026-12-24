import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GlassContainer, GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';

// Native iOS liquid glass when the device has it; elsewhere a translucent dark panel with a soft border.
const native = (() => { try { return isLiquidGlassAvailable(); } catch { return false; } })();

export function GlassGroup({ spacing, style, children }: PropsWithChildren<{ spacing: number; style?: StyleProp<ViewStyle> }>) {
  // Neighbouring glass shapes inside a container melt into each other while they are close.
  return native ? <GlassContainer spacing={spacing} pointerEvents="box-none" style={style}>{children}</GlassContainer>
    : <View pointerEvents="box-none" style={style}>{children}</View>;
}

export default function GlassSurface({ style, tint, interactive, solid, children }: PropsWithChildren<{
  style?: StyleProp<ViewStyle>; tint?: string; interactive?: boolean; solid?: boolean;
}>) {
  if (native) return <GlassView glassEffectStyle="regular" tintColor={tint ? solid ? tint : `${tint}b8` : undefined} isInteractive={interactive} style={style}>{children}</GlassView>;
  return <View style={[style, styles.fallback, tint ? { backgroundColor: solid ? tint : `${tint}b3` } : null]}>{children}</View>;
}
const styles = StyleSheet.create({
  fallback: { backgroundColor: '#1d1729e6', borderWidth: 1, borderColor: '#ffffff33' },
});
