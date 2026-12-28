import Svg, { Circle, Path, Rect } from 'react-native-svg';

type IconProps = { size?: number; color: string };
const stroke = { fill: 'none', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

// The website lobby's lucide icons, drawn with the same strokes.
export const PlusIcon = ({ size = 28, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke}><Path d="M5 12h14M12 5v14" /></Svg>
);
export const HashIcon = ({ size = 28, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke}><Path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18" /></Svg>
);
export const BotIcon = ({ size = 28, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke}>
    <Path d="M12 8V4H8M2 14h2M20 14h2M15 13v2M9 13v2" /><Rect x="4" y="8" width="16" height="12" rx="2" />
  </Svg>
);
export const ArrowUpRightIcon = ({ size = 20, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke}><Path d="M7 7h10v10M7 17 17 7" /></Svg>
);
export const ArrowRightIcon = ({ size = 20, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke}><Path d="M5 12h14m-7-7 7 7-7 7" /></Svg>
);
export const ShareIcon = ({ size = 22, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke}>
    <Circle cx="18" cy="5" r="3" /><Circle cx="6" cy="12" r="3" /><Circle cx="18" cy="19" r="3" />
    <Path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
  </Svg>
);
export const CrownIcon = ({ size = 22, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke} fill={color}>
    <Path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zM5 20h14" />
  </Svg>
);
export const PlayIcon = ({ size = 22, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke} fill={color}><Path d="M6 3l14 9-14 9z" /></Svg>
);
export const LogOutIcon = ({ size = 26, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke}>
    <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
  </Svg>
);
export const FlagIcon = ({ size = 26, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke}>
    <Path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7" />
  </Svg>
);
export const VolumeIcon = ({ size = 26, color, muted = false }: IconProps & { muted?: boolean }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke}>
    <Path d="M11 5 6 9H2v6h4l5 4z" />
    <Path d={muted ? 'm22 9-6 6m0-6 6 6' : 'M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14'} />
  </Svg>
);
export const UsersIcon = ({ size = 24, color }: IconProps) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} {...stroke}>
    <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    <Circle cx="9" cy="7" r="4" />
  </Svg>
);
