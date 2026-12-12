import { View } from 'react-native';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';

import type { RevealState } from '@/hooks/use-answers';
import { spacing } from '@/theme';

import { Avatar, Card, Pulse, Text } from './ui';

/** Affichage côte à côte des deux réponses, une fois révélées simultanément. */
export function RevealPanel({
  state,
  myName,
  partnerName,
  format = (a) => a,
}: {
  state: RevealState;
  myName: string;
  partnerName: string;
  format?: (answer: string) => string;
}) {
  if (!state.mine) return null;

  if (state.mine.skipped) {
    return (
      <Card tone="soft">
        <Text center tone="secondary">
          Question passée. Aucune justification nécessaire 🤍
        </Text>
      </Card>
    );
  }

  if (!state.revealed) {
    return (
      <Card tone="soft" style={{ alignItems: 'center', gap: spacing.md }}>
        <Pulse>
          <Text variant="title">🔒</Text>
        </Pulse>
        <Text center tone="secondary">
          {state.theirs?.skipped
            ? `${partnerName} a préféré passer cette question.`
            : `Ta réponse est gardée secrète. Elle sera révélée dès que ${partnerName} aura répondu.`}
        </Text>
      </Card>
    );
  }

  return (
    <View style={{ gap: spacing.md }}>
      <Animated.View entering={ZoomIn.springify().damping(14)}>
        <Text variant="caption" tone="accent" center style={{ textTransform: 'uppercase' }}>
          ✨ Révélation ✨
        </Text>
      </Animated.View>
      {[
        { name: myName, answer: state.mine.answer!, tone: 'default' as const, avatar: 'primary' as const },
        { name: partnerName, answer: state.theirs!.answer!, tone: 'soft' as const, avatar: 'soft' as const },
      ].map((r, i) => (
        <Animated.View key={r.name} entering={FadeInUp.delay(150 + i * 250).springify()}>
          <Card tone={r.tone} style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Avatar name={r.name} size={28} tone={r.avatar} />
              <Text variant="headline">{r.name}</Text>
            </View>
            <Text variant="quote">{format(r.answer)}</Text>
          </Card>
        </Animated.View>
      ))}
    </View>
  );
}
