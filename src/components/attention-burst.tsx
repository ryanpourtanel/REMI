import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text as RNText, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { effectFor, QUICK_REACTIONS } from '@/content/attentions';
import { relativeTime } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import type { Attention } from '@/lib/types';
import { radius, spacing, useTheme } from '@/theme';

import { Button, Glass, Pressy, Text } from './ui';

const PARTICLES: Record<string, string[]> = {
  hearts: ['❤️', '💗', '💕', '❤️', '💞'],
  hug: ['🫂', '🤍', '💗'],
  kiss: ['💋', '😘', '💗'],
  sparkle: ['✨', '💫', '⭐'],
  moon: ['🌙', '⭐', '✨'],
  sun: ['☀️', '✨', '💪'],
};

function Particle({ emoji, index, total }: { emoji: string; index: number; total: number }) {
  const { width, height } = useWindowDimensions();
  const y = useSharedValue(0);
  const opacity = useSharedValue(0);
  // Pseudo-aléatoire déterministe : rendu pur, dispersion naturelle.
  const jitter = (seed: number) => (((Math.sin(index * 12.9898 + seed) * 43758.5453) % 1) + 1) % 1;
  const startX = (width / (total + 1)) * (index + 1) - 16 + (jitter(1) * 40 - 20);
  const drift = jitter(2) * 60 - 30;
  const delay = index * 90;

  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withSequence(withTiming(1, { duration: 200 }), withDelay(1400, withTiming(0, { duration: 600 }))),
    );
    y.value = withDelay(delay, withTiming(-height * 0.7, { duration: 2200, easing: Easing.out(Easing.cubic) }));
  }, [delay, height, opacity, y]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: y.value }, { translateX: (y.value / -height) * drift }, { scale: 0.8 + (y.value / -height) * 0.6 }],
  }));

  return (
    <Animated.View style={[{ position: 'absolute', bottom: 80, left: startX }, style]}>
      <RNText style={{ fontSize: 34 }}>{emoji}</RNText>
    </Animated.View>
  );
}

/**
 * Animation plein écran à l'ouverture de l'app quand une attention a été reçue,
 * avec réponse instantanée (cœur, réaction ou attention en retour).
 */
export function AttentionBurst({
  attention,
  senderName,
  onReply,
  onClose,
}: {
  attention: Attention | null;
  senderName: string;
  onReply: (emoji: string) => void;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const scale = useSharedValue(0.6);

  useEffect(() => {
    if (!attention) return;
    haptic.heartbeat();
    scale.value = 0.6;
    scale.value = withSpring(1, { damping: 9, stiffness: 140 });
  }, [attention, scale]);

  const emojiStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  if (!attention) return null;
  const effect = attention.category === 'attention' ? effectFor(attention.kind) : 'hearts';
  const particles = Array.from({ length: 12 }, (_, i) => PARTICLES[effect][i % PARTICLES[effect].length]);
  const calm = attention.category === 'emotion' || attention.category === 'need' || attention.category === 'reconcile';

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <Animated.View
        entering={FadeIn.duration(250)}
        exiting={FadeOut}
        style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fermer" />
        {!calm && particles.map((p, i) => <Particle key={i} emoji={p} index={i} total={particles.length} />)}
        <View style={{ flex: 1, justifyContent: 'center', padding: spacing.xl }} pointerEvents="box-none">
          <Animated.View entering={ZoomIn.springify().damping(14)}>
            <Glass
              style={{ padding: spacing.xxl, alignItems: 'center', gap: spacing.md, backgroundColor: calm ? c.calm : undefined }}>
              <Animated.Text style={[{ fontSize: 72 }, emojiStyle]}>{attention.emoji}</Animated.Text>
              <Text variant="caption" tone="secondary" style={{ textTransform: 'uppercase' }}>
                {senderName} · {relativeTime(attention.created_at)}
              </Text>
              <Text variant="title" center>
                {attention.label}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  gap: spacing.sm,
                  marginTop: spacing.sm,
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                }}>
                {QUICK_REACTIONS.map((e) => (
                  <Pressy
                    key={e}
                    haptics="light"
                    accessibilityLabel={`Répondre ${e}`}
                    onPress={() => onReply(e)}
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: radius.pill,
                      backgroundColor: c.surface,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <RNText style={{ fontSize: 24 }}>{e}</RNText>
                  </Pressy>
                ))}
              </View>
              <Button title="Merci ❤️" variant="ghost" size="md" onPress={onClose} />
            </Glass>
          </Animated.View>
        </View>
      </Animated.View>
    </Modal>
  );
}
