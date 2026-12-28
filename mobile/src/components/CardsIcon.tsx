import Svg, { Path, Rect } from 'react-native-svg';

// Two overlapping playing cards, the website's CTA icon.
export default function CardsIcon({ size = 20, color = '#141416' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 19H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2" />
      <Rect x="9" y="5" width="11" height="16" rx="2" />
      <Path d="M14.5 10l2 3-2 3-2-3z" fill={color} strokeWidth="1" />
    </Svg>
  );
}
