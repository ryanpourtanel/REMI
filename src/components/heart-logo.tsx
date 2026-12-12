import Svg, { Path, Text as SvgText } from 'react-native-svg';

import { palette } from '@/theme';

/** Logo Rémi : un cœur rouge, « Rémi » écrit en blanc à l'intérieur. Rien d'autre. */
export function HeartLogo({ size = 96, color = palette.red }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size * 0.92} viewBox="0 0 100 92" accessibilityLabel="Rémi">
      <Path
        d="M50 90 C 50 90, 4 62, 4 30 C 4 14, 16 3, 30 3 C 39 3, 46 8, 50 15 C 54 8, 61 3, 70 3 C 84 3, 96 14, 96 30 C 96 62, 50 90, 50 90 Z"
        fill={color}
      />
      <SvgText
        x="50"
        y="49"
        fill="#FFFFFF"
        fontSize="23"
        fontWeight="600"
        fontFamily="Georgia, 'Times New Roman', serif"
        textAnchor="middle">
        Rémi
      </SvgText>
    </Svg>
  );
}
