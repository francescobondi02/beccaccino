import { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import BeccaMark from '@/components/BeccaMark';
import HomeCardFan from '@/components/HomeCardFan';
import Offset from '@/components/Offset';
import useFocusedLoop from '@/hooks/useFocusedLoop';
import { colors, hard } from '@/constants/theme';

// U+FE0E keeps iOS from drawing the asterisk as an emoji.
const STAR = '\u2733\uFE0E';
const BURST = '50,0 60,12 75,4 78,21 96,25 89,41 100,50 88,61 96,76 78,79 75,96 59,88 50,100 40,88 24,96 21,79 4,75 12,60 0,50 12,40 4,25 21,21 25,4 40,12';

function useSpin(seconds: number) {
  const [angle] = useState(() => new Animated.Value(0));
  useFocusedLoop(angle, 1, seconds * 1000);
  return angle;
}

// The website hero panel (ArcadeHero): violet stage, dotted floor, outline type, orbit, card fan, roundel, sticker.
export default function HomeHeroArt({ stageHeight }: { stageHeight: number }) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const orbit = useSpin(30);
  const sparks = useSpin(14);
  const orbitTurn = orbit.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '335deg'] });
  const sparkTurn = sparks.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const unit = width / 320;

  return (
    <Offset color="#272032" depth={8} radius={18} style={styles.wrap}>
      <View testID="home-stage" style={[styles.panel, { height: stageHeight }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        onLayout={({ nativeEvent: { layout } }) => setSize(layout)}>
        {width > 0 && <>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id="stage" cx="50%" cy="65%" rx="75%" ry="75%">
                <Stop offset="0" stopColor="#be79ff" />
                <Stop offset="0.45" stopColor="#8044ec" />
                <Stop offset="1" stopColor="#5421ae" />
              </RadialGradient>
              <Pattern id="dots" x="0" y="0" width="13" height="13" patternUnits="userSpaceOnUse">
                <Circle cx="1" cy="1" r="1" fill="#e6caff" opacity=".35" />
              </Pattern>
            </Defs>
            <Rect width={width} height={height} fill="url(#stage)" />
            <Rect y={height * 0.45} width={width} height={height * 0.55} fill="url(#dots)" />
            <SvgText x={14 * unit} y={height * 0.2} fontSize={34 * unit} fontWeight="900" fontStyle="italic" fill="none"
              stroke="#f6deff" strokeOpacity={0.3} strokeWidth={1} letterSpacing={-2} rotation={-8} origin={`${14 * unit}, ${height * 0.2}`}>GIOCA</SvgText>
            <SvgText x={20 * unit} y={height * 0.2 + 30 * unit} fontSize={34 * unit} fontWeight="900" fontStyle="italic" fill="none"
              stroke="#f6deff" strokeOpacity={0.3} strokeWidth={1} letterSpacing={-2} rotation={-8} origin={`${14 * unit}, ${height * 0.2}`}>LE TUE</SvgText>
            <SvgText x={26 * unit} y={height * 0.2 + 60 * unit} fontSize={34 * unit} fontWeight="900" fontStyle="italic" fill="none"
              stroke="#f6deff" strokeOpacity={0.3} strokeWidth={1} letterSpacing={-2} rotation={-8} origin={`${14 * unit}, ${height * 0.2}`}>CARTE.</SvgText>
          </Svg>
          <Animated.View pointerEvents="none" style={[styles.orbit, { width: width * 0.76, height: height * 0.72, left: width * 0.12, top: height * 0.16,
            borderRadius: width, transform: [{ rotate: orbitTurn }] }]}>
            <View style={styles.orbitDot} />
          </Animated.View>
          <HomeCardFan />
          <View style={styles.label}><View style={styles.dot} /><Text style={styles.labelText}>LA TUA PROSSIMA BELLA ABITUDINE</Text></View>
          <Animated.Text style={[styles.spark, { top: height * 0.07, right: width * 0.06, fontSize: 30, color: colors.pink, transform: [{ rotate: sparkTurn }] }]}>{STAR}</Animated.Text>
          <Animated.Text style={[styles.spark, { bottom: height * 0.12, right: width * 0.05, fontSize: 18, color: colors.primary, transform: [{ rotate: sparkTurn }] }]}>{STAR}</Animated.Text>
          <View style={styles.caption}>
            <Text style={styles.captionText}>40 CARTE. DUE SQUADRE.</Text>
            <Text style={styles.captionText}>2 VS 2 ↗︎</Text>
          </View>
        </>}
      </View>
      {width > 0 && <>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[styles.roundel, { right: -16, top: height * 0.2 }]}>
          <Svg width={100} height={100} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}><Path d={`M${BURST.split(' ').join('L')}Z`} fill={colors.primary} /></Svg>
          <BeccaMark size={28} shadow={colors.ink} />
          <Text style={styles.roundelText}>{"L'ENERGIA"}</Text>
          <Text style={styles.roundelText}>DI BECCA</Text>
        </View>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.sticker}>
          <Text style={styles.stickerText}>LA PRESA{'\n'}È TUA. ↓</Text>
        </View>
      </>}
    </Offset>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1.1 },
  panel: { overflow: 'hidden', borderRadius: 18, borderWidth: 1, borderColor: '#9b6bff70', backgroundColor: '#8044ec' },
  orbit: { position: 'absolute', borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#dcff4380' },
  orbitDot: { position: 'absolute', top: '14%', right: '9%', width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  label: { position: 'absolute', top: 14, left: 16, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary },
  labelText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  spark: { position: 'absolute', lineHeight: 34 },
  caption: { position: 'absolute', left: 16, right: 16, bottom: 12, flexDirection: 'row', justifyContent: 'space-between' },
  captionText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  roundel: { position: 'absolute', width: 100, height: 100, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '12deg' }] },
  roundelText: { color: colors.ink, fontSize: 11, lineHeight: 12, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.2 },
  sticker: { position: 'absolute', left: 8, bottom: 44, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, borderWidth: 3,
    borderColor: colors.ink, backgroundColor: colors.pink, transform: [{ rotate: '-12deg' }], ...hard(colors.ink, 3) },
  stickerText: { color: colors.ink, fontSize: 18, lineHeight: 18, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1 },
});
