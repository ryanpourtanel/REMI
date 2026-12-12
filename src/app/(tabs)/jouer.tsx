import { router, type Href } from 'expo-router';
import { Text as RNText, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Screen } from '@/components/screen';
import { Card, Pressy, SectionTitle, Text } from '@/components/ui';
import { usePendingForMe, useReveal } from '@/hooks/use-answers';
import { todayKey } from '@/lib/dates';
import { useBubble } from '@/providers/session';
import { radius, spacing, useTheme } from '@/theme';

export default function Play() {
  const { partner, userId } = useBubble();
  const daily = useReveal('daily', todayKey(), userId);
  const whoPending = usePendingForMe('who');
  const wyrPending = usePendingForMe('wyr');

  const dailyStatus = daily.data?.revealed
    ? 'Révélation disponible ✨'
    : daily.data?.mine
      ? `En attente de ${partner.display_name}`
      : 'Une nouvelle question vous attend';

  const games: { emoji: string; title: string; body: string; href: Href; badge?: number }[] = [
    { emoji: '💬', title: 'Question du jour', body: dailyStatus, href: '/game/daily' },
    {
      emoji: '🤔',
      title: 'Qui de nous deux ?',
      body: 'Choisissez en secret, comparez en même temps.',
      href: '/game/who',
      badge: whoPending.data?.length,
    },
    {
      emoji: '⚖️',
      title: 'Tu préfères ?',
      body: 'Dilemmes drôles, romantiques, insolites ou intimes.',
      href: '/game/wyr',
      badge: wyrPending.data?.length,
    },
    { emoji: '🎡', title: 'La roulette des amoureux', body: 'Le hasard choisit votre prochain moment.', href: '/game/roulette' },
  ];

  const soon = [
    { emoji: '🧠', title: 'Qui connaît le mieux l’autre ?' },
    { emoji: '🎯', title: 'Défis de couple' },
    { emoji: '🧩', title: 'Notre compatibilité' },
    { emoji: '🎭', title: 'Le rendez-vous mystère' },
    { emoji: '🎵', title: 'Le blind test de notre couple' },
  ];

  return (
    <Screen eyebrow="Jouer" title="Nos jeux" subtitle="Pour rire, se découvrir et se surprendre.">
      {games.map((g, i) => (
        <Animated.View key={g.title} entering={FadeInDown.delay(i * 60).springify()}>
          <GameCard {...g} />
        </Animated.View>
      ))}
      <View style={{ marginTop: spacing.md }}>
        <SectionTitle title="Bientôt dans Rémi" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {soon.map((s) => (
            <Card key={s.title} style={{ width: '48%', padding: spacing.lg, gap: 4, opacity: 0.7 }}>
              <RNText style={{ fontSize: 22 }}>{s.emoji}</RNText>
              <Text variant="callout">{s.title}</Text>
            </Card>
          ))}
        </View>
      </View>
    </Screen>
  );
}

function GameCard({
  emoji,
  title,
  body,
  href,
  badge,
}: {
  emoji: string;
  title: string;
  body: string;
  href: Href;
  badge?: number;
}) {
  const { c } = useTheme();
  return (
    <Pressy onPress={() => router.push(href)} scaleTo={0.98}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
        <View
          style={{
            width: 54,
            height: 54,
            borderRadius: radius.md,
            backgroundColor: c.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <RNText style={{ fontSize: 28 }}>{emoji}</RNText>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="headline">{title}</Text>
          <Text variant="footnote" tone="secondary">
            {body}
          </Text>
        </View>
        {badge ? (
          <View
            style={{
              minWidth: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: c.primary,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 6,
            }}>
            <Text variant="caption" tone="inverse">
              {badge}
            </Text>
          </View>
        ) : (
          <Text tone="tertiary">›</Text>
        )}
      </Card>
    </Pressy>
  );
}
