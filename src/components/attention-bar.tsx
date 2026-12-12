import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text as RNText, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { agree, ATTENTIONS } from '@/content/attentions';
import { useCustomAttentions, useSendAttention } from '@/hooks/use-attentions';
import { humanizeError } from '@/lib/errors';
import type { Agreement } from '@/lib/types';
import { radius, shadow, spacing, useTheme } from '@/theme';

import { Pressy, Text } from './ui';

/** Barre d'attentions en un geste : un toucher = une notification chez l'autre. */
export function AttentionBar({ agreement, partnerName }: { agreement: Agreement; partnerName: string }) {
  const { c } = useTheme();
  const send = useSendAttention();
  const custom = useCustomAttentions();
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);

  const flash = (text: string, error = false) => {
    setFeedback({ text, error });
    setTimeout(() => setFeedback(null), 2200);
  };

  const fire = (input: Parameters<typeof send.mutate>[0]) =>
    send.mutate(input, {
      onSuccess: () => flash(`${input.emoji} Envoyé à ${partnerName}`),
      onError: (e) => flash(humanizeError(e), true),
    });

  const items = [
    ...ATTENTIONS.map((a) => ({
      key: a.kind,
      emoji: a.emoji,
      label: agree(a.label, agreement),
      onPress: () =>
        fire({
          kind: a.kind,
          emoji: a.emoji,
          label: agree(a.label, agreement),
          notif_text: agree(a.notif, agreement),
          sensitive: a.sensitive,
        }),
    })),
    ...(custom.data ?? []).map((a) => ({
      key: a.id,
      emoji: a.emoji,
      label: a.label,
      onPress: () => fire({ kind: 'custom', emoji: a.emoji, label: a.label }),
    })),
  ];

  return (
    <View style={{ gap: spacing.sm }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.xl, paddingVertical: spacing.xs }}
        style={{ marginHorizontal: -spacing.xl }}>
        {items.map((it) => (
          <Pressy
            key={it.key}
            onPress={it.onPress}
            haptics="none"
            scaleTo={0.9}
            accessibilityLabel={`Envoyer : ${it.label}`}
            style={[
              {
                width: 92,
                minHeight: 92,
                padding: spacing.sm,
                borderRadius: radius.lg,
                borderCurve: 'continuous',
                backgroundColor: c.card,
                borderWidth: 1,
                borderColor: c.border,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              },
              shadow(c),
            ]}>
            <RNText style={{ fontSize: 28 }}>{it.emoji}</RNText>
            <Text variant="footnote" center numberOfLines={2} style={{ fontSize: 11.5, lineHeight: 14 }}>
              {it.label}
            </Text>
          </Pressy>
        ))}
        <Pressy
          onPress={() => router.push('/attention/custom')}
          accessibilityLabel="Créer un bouton personnalisé"
          style={{
            width: 92,
            minHeight: 92,
            borderRadius: radius.lg,
            borderWidth: 1.5,
            borderStyle: 'dashed',
            borderColor: c.accent,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
          }}>
          <Text variant="title" tone="accent">
            +
          </Text>
          <Text variant="footnote" tone="accent" style={{ fontSize: 11.5 }}>
            Le nôtre
          </Text>
        </Pressy>
      </ScrollView>
      {feedback ? (
        <Animated.View entering={FadeInDown.springify()} exiting={FadeOut} style={{ alignSelf: 'center' }}>
          <Text variant="footnote" tone={feedback.error ? 'danger' : 'accent'} style={{ fontWeight: '600' }}>
            {feedback.text}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}
