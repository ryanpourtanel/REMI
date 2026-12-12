import { useState } from 'react';
import { Text as RNText, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { accord } from '@/content/attentions';
import { moodByKey, MOODS } from '@/content/catalog';
import { useClearMood, useSetMood, useTodayMoods } from '@/hooks/use-moods';
import type { Profile } from '@/lib/types';
import { spacing, useTheme } from '@/theme';

import { Card, Chip, Pressy, Skeleton, Text } from './ui';

/** Notre humeur du jour : facultative, partagée seulement si on le souhaite. */
export function MoodCard({ me, partner }: { me: Profile; partner: Profile }) {
  const { c } = useTheme();
  const moods = useTodayMoods();
  const setMood = useSetMood(me.id);
  const clear = useClearMood(me.id);
  const [editing, setEditing] = useState(false);

  const mine = moods.data?.find((m) => m.user_id === me.id);
  const theirs = moods.data?.find((m) => m.user_id === partner.id);
  const shared = mine?.shared ?? true;

  return (
    <Card style={{ gap: spacing.md }}>
      <Text variant="caption" tone="secondary" style={{ textTransform: 'uppercase' }}>
        Notre humeur
      </Text>
      {moods.isPending ? (
        <Skeleton height={48} />
      ) : (
        <Animated.View layout={LinearTransition} style={{ flexDirection: 'row', gap: spacing.md }}>
          <Pressy
            onPress={() => setEditing((v) => !v)}
            accessibilityLabel="Modifier mon humeur"
            style={{ flex: 1, padding: spacing.md, borderRadius: 18, backgroundColor: c.surfaceMuted, gap: 4 }}>
            <RNText style={{ fontSize: 26 }}>{mine ? moodByKey(mine.mood).emoji : '＋'}</RNText>
            <Text variant="footnote" tone="secondary">
              Moi{mine && !mine.shared ? ' · privé' : ''}
            </Text>
            <Text variant="callout" numberOfLines={1}>
              {mine ? accord(moodByKey(mine.mood).label, me.agreement) : 'Comment vas-tu ?'}
            </Text>
          </Pressy>
          <View style={{ flex: 1, padding: spacing.md, borderRadius: 18, backgroundColor: c.primarySoft, gap: 4 }}>
            <RNText style={{ fontSize: 26 }}>{theirs ? moodByKey(theirs.mood).emoji : '·'}</RNText>
            <Text variant="footnote" tone="secondary">
              {partner.display_name}
            </Text>
            <Text variant="callout" numberOfLines={1}>
              {theirs ? accord(moodByKey(theirs.mood).label, partner.agreement) : 'Pas encore partagée'}
            </Text>
          </View>
        </Animated.View>
      )}

      {editing ? (
        <Animated.View entering={FadeIn} style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {MOODS.map((m) => (
              <Chip
                key={m.key}
                emoji={m.emoji}
                label={accord(m.label, me.agreement)}
                selected={mine?.mood === m.key}
                onPress={() => {
                  setMood.mutate({ mood: m.key, shared });
                  setEditing(false);
                }}
              />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            <Chip
              label={shared ? `Visible par ${partner.display_name}` : 'Rien que pour moi'}
              emoji={shared ? '👀' : '🔒'}
              onPress={() => mine && setMood.mutate({ mood: mine.mood, shared: !shared })}
            />
            {mine ? <Chip label="Effacer" emoji="✕" onPress={() => clear.mutate()} /> : null}
          </View>
        </Animated.View>
      ) : null}
    </Card>
  );
}
