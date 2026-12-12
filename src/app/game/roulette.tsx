import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, FadeInUp, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';

import { Screen } from '@/components/screen';
import { Button, Card, Text } from '@/components/ui';
import { ROULETTE } from '@/content/catalog';
import { haptic } from '@/lib/haptics';
import { palette, spacing, useTheme } from '@/theme';

const SIZE = 300;
const R = SIZE / 2;
const SLICE = 360 / ROULETTE.length;

function slicePath(i: number) {
  const a0 = ((i * SLICE - 90) * Math.PI) / 180;
  const a1 = (((i + 1) * SLICE - 90) * Math.PI) / 180;
  const x0 = R + R * Math.cos(a0);
  const y0 = R + R * Math.sin(a0);
  const x1 = R + R * Math.cos(a1);
  const y1 = R + R * Math.sin(a1);
  return `M${R},${R} L${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1} Z`;
}

/** La roulette des amoureux : une roue animée tire une activité à faire ensemble. */
export default function Roulette() {
  const { c, dark } = useTheme();
  const rotation = useSharedValue(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);

  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));

  const finish = (index: number) => {
    setSpinning(false);
    setResult(index);
    haptic.success();
  };

  const spin = () => {
    if (spinning) return;
    setResult(null);
    setSpinning(true);
    haptic.medium();
    const index = Math.floor(Math.random() * ROULETTE.length);
    // L'aiguille est en haut : on amène le centre de la part choisie sous l'aiguille.
    const target = 360 * 6 + (360 - (index * SLICE + SLICE / 2));
    const base = rotation.value - (rotation.value % 360);
    rotation.value = withTiming(base + target, { duration: 4200, easing: Easing.out(Easing.cubic) }, (done) => {
      if (done) runOnJS(finish)(index);
    });
  };

  const colors = [palette.red, dark ? '#3B2126' : palette.powder];

  return (
    <Screen modal contentStyle={{ paddingTop: 110, alignItems: 'center' }}>
      <Text tone="secondary" center>
        Laissez le hasard choisir votre prochain moment à deux.
      </Text>
      <View style={{ alignItems: 'center', marginVertical: spacing.lg }}>
        <Text variant="title" tone="accent" style={{ marginBottom: -6, zIndex: 1 }}>
          ▼
        </Text>
        <Animated.View style={style}>
          <Svg width={SIZE} height={SIZE}>
            {ROULETTE.map((item, i) => {
              const mid = ((i * SLICE + SLICE / 2 - 90) * Math.PI) / 180;
              const tx = R + R * 0.66 * Math.cos(mid);
              const ty = R + R * 0.66 * Math.sin(mid);
              return (
                <G key={item.label}>
                  <Path d={slicePath(i)} fill={colors[i % 2]} stroke={c.background} strokeWidth={2} />
                  <SvgText x={tx} y={ty + 9} fontSize={26} textAnchor="middle">
                    {item.emoji}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        </Animated.View>
      </View>

      <Button
        title={spinning ? 'La roue tourne…' : 'Faire tourner'}
        icon="🎡"
        onPress={spin}
        disabled={spinning}
        style={{ alignSelf: 'stretch' }}
      />

      {result !== null ? (
        <Animated.View entering={FadeInUp.springify()} style={{ alignSelf: 'stretch' }}>
          <Card tone="soft" style={{ alignItems: 'center', gap: spacing.sm }}>
            <Text variant="title">{ROULETTE[result].emoji}</Text>
            <Text variant="title" center>
              {ROULETTE[result].label}
            </Text>
            <Button
              title="Le programmer"
              variant="ghost"
              size="md"
              onPress={() => router.push({ pathname: '/event', params: { title: ROULETTE[result].label, category: 'date' } })}
            />
          </Card>
        </Animated.View>
      ) : null}
    </Screen>
  );
}
