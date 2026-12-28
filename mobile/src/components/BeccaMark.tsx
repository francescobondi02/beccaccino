import Svg, { Circle, G, Path } from 'react-native-svg';

const PETAL = 'M-4-14Q-15-24 0-29Q15-24 4-14L0-10Z';
const ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

// The website's denara coin mark (frontend/src/components/BeccaMark.tsx) with its hard offset shadow.
export default function BeccaMark({ size = 40, shadow = '#3b2370' }: { size?: number; shadow?: string }) {
  return (
    <Svg width={size} height={size} viewBox="-44 -44 92 92">
      <Circle cx="5" cy="6" r="38" fill={shadow} />
      <G stroke="#27291e" strokeWidth=".9" strokeLinejoin="round">
        <Circle r="38" fill="#e5b951" />
        <Circle r="35" fill="#f4d580" />
        <Circle r="32" fill="#29372f" />
        {ANGLES.map((angle) => <Path key={angle} d={PETAL} fill="#e7b840" transform={`rotate(${angle})`} />)}
        <Path d="m0-16 5 7 10-1-5 10 5 10-10-1-5 7-5-7-10 1 5-10-5-10 10 1Z" fill="#b83626" />
        <Circle r="7" fill="#e9ba43" />
        <Circle r="4" fill="#c84529" />
        <Circle r="1.2" fill="#242e27" />
      </G>
      <Path d="M-29-17A33 33 0 0 1-15-30" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
    </Svg>
  );
}
