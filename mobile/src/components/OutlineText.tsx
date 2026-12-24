import { useState } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import Svg, { Text as SvgText } from 'react-native-svg';

// Website `.club-title-outline`: transparent letters with a thin stroke. RN Text has no stroke, so SVG draws it.
export default function OutlineText({ children, style, color, stroke = 1.5 }: {
  children: string; style: TextStyle & { fontSize: number }; color: string; stroke?: number;
}) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const { fontSize } = style;
  return (
    <View>
      <Text accessibilityRole="header" style={[style, styles.measure]}
        onLayout={({ nativeEvent: { layout } }) => setBox({ width: layout.width, height: layout.height })}>{children}</Text>
      {box.width > 0 && (
        <Svg width={box.width + 8} height={box.height} style={StyleSheet.absoluteFill} pointerEvents="none">
          <SvgText x={4} y={fontSize * 0.86} fontSize={fontSize} fontWeight="900" fontStyle="italic" letterSpacing={style.letterSpacing}
            fill="none" stroke={color} strokeWidth={stroke}>{children}</SvgText>
        </Svg>
      )}
    </View>
  );
}
const styles = StyleSheet.create({ measure: { opacity: 0 } });
