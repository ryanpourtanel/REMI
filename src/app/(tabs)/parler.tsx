import { useState } from 'react';
import { Text as RNText, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Screen } from '@/components/screen';
import { Card, Pressy, SectionTitle, Text } from '@/components/ui';
import { agree, EMOTIONS, NEEDS, RECONCILE, type TalkItem } from '@/content/attentions';
import { useRecentAttentions, useSendAttention } from '@/hooks/use-attentions';
import { relativeTime } from '@/lib/dates';
import { humanizeError } from '@/lib/errors';
import type { Agreement } from '@/lib/types';
import { useBubble } from '@/providers/session';
import { radius, spacing, useTheme } from '@/theme';

/**
 * « On se retrouve » : exprimer une émotion ou un besoin sans devoir trouver les mots.
 * Interface volontairement apaisée. Aucun score, aucune faute, aucune responsabilité attribuée.
 */
export default function Talk() {
  const { c } = useTheme();
  const { me, partner, userId } = useBubble();
  const send = useSendAttention();
  const recent = useRecentAttentions(40);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const talk = (recent.data ?? []).filter((a) => ['emotion', 'need', 'reconcile'].includes(a.category)).slice(0, 8);

  const fire = (item: TalkItem) => {
    setError(null);
    const label = agree(item.label, me.agreement);
    send.mutate(
      { category: item.category, kind: item.kind, emoji: item.emoji, label },
      {
        onSuccess: () => {
          setSent(`${partner.display_name} va recevoir : « ${label} »`);
          setTimeout(() => setSent(null), 3500);
        },
        onError: (e) => setError(humanizeError(e)),
      },
    );
  };

  return (
    <Screen
      tone="calm"
      eyebrow="Se parler"
      title="On se retrouve"
      subtitle="Quand les mots sont difficiles, commence par ici. Doucement.">
      {sent ? (
        <Animated.View entering={FadeInDown.springify()}>
          <Card tone="calm" style={{ borderColor: c.calmText }}>
            <Text tone="calm" center>
              {sent} 🤍
            </Text>
          </Card>
        </Animated.View>
      ) : null}
      {error ? <Text tone="danger">{error}</Text> : null}

      <View>
        <SectionTitle title="Ce que je ressens" />
        <TalkGrid items={EMOTIONS} agreement={me.agreement} onPick={fire} />
      </View>
      <View>
        <SectionTitle title="Ce dont j’ai besoin" />
        <TalkGrid items={NEEDS} agreement={me.agreement} onPick={fire} />
      </View>
      <View>
        <SectionTitle title="Faire un pas vers l’autre" />
        <TalkGrid items={RECONCILE} agreement={me.agreement} onPick={fire} />
      </View>

      {talk.length > 0 ? (
        <Animated.View entering={FadeIn}>
          <SectionTitle title="Nos derniers mots" />
          <Card tone="calm" style={{ gap: spacing.md, backgroundColor: c.surface }}>
            {talk.map((a) => (
              <View key={a.id} style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
                <RNText style={{ fontSize: 18 }}>{a.emoji}</RNText>
                <View style={{ flex: 1 }}>
                  <Text variant="callout">{a.label}</Text>
                  <Text variant="footnote" tone="tertiary">
                    {a.sender_id === userId ? 'Moi' : partner.display_name} · {relativeTime(a.created_at)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        </Animated.View>
      ) : null}

      <Card tone="calm" style={{ backgroundColor: c.surface, gap: spacing.xs }}>
        <Text variant="headline" tone="calm">
          Bientôt ici
        </Text>
        <Text variant="footnote" tone="secondary">
          Communication guidée en six étapes, mode pause accepté à deux, petits mots, lettres à ouvrir plus tard et messages
          vocaux.
        </Text>
      </Card>
    </Screen>
  );
}

function TalkGrid({ items, agreement, onPick }: { items: TalkItem[]; agreement: Agreement; onPick: (item: TalkItem) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {items.map((it) => (
        <Pressy
          key={it.kind}
          onPress={() => onPick(it)}
          haptics="light"
          scaleTo={0.98}
          accessibilityLabel={`Envoyer : ${agree(it.label, agreement)}`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingVertical: 14,
            paddingHorizontal: spacing.lg,
            borderRadius: radius.lg,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
          }}>
          <RNText style={{ fontSize: 22 }}>{it.emoji}</RNText>
          <Text style={{ flex: 1, color: c.calmText }}>{agree(it.label, agreement)}</Text>
        </Pressy>
      ))}
    </View>
  );
}
