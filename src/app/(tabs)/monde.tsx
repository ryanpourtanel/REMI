import { router } from 'expo-router';
import { useMemo } from 'react';
import { Text as RNText, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Avatar, Button, Card, Pressy, SectionTitle, SkeletonCard, Text } from '@/components/ui';
import { computeUpcoming, useImportantEvents } from '@/hooks/use-events';
import { daysBetween, formatDate, todayKey } from '@/lib/dates';
import { useBubble } from '@/providers/session';
import { spacing } from '@/theme';

export default function OurWorld() {
  const { me, partner, couple } = useBubble();
  const events = useImportantEvents();
  const upcoming = useMemo(
    () => computeUpcoming(couple, [me, partner], events.data ?? []).slice(0, 6),
    [couple, me, partner, events.data],
  );
  const today = todayKey();

  return (
    <Screen
      eyebrow="Notre monde"
      title={`${me.display_name} & ${partner.display_name}`}
      right={
        <Pressy onPress={() => router.push('/settings')} accessibilityLabel="Réglages" style={{ padding: spacing.sm }}>
          <RNText style={{ fontSize: 24 }}>⚙️</RNText>
        </Pressy>
      }>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View style={{ flexDirection: 'row' }}>
          <Avatar name={me.display_name} size={44} />
          <View style={{ marginLeft: -12 }}>
            <Avatar name={partner.display_name} size={44} tone="soft" />
          </View>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="headline">Notre bulle</Text>
          <Text variant="footnote" tone="secondary">
            {couple.started_on ? `Ensemble depuis le ${formatDate(couple.started_on)}` : 'Ajoutez votre date dans les réglages'}
          </Text>
        </View>
      </Card>

      <View>
        <SectionTitle title="Nos dates importantes" action="Ajouter" onAction={() => router.push('/event')} />
        {events.isPending ? (
          <SkeletonCard />
        ) : upcoming.length === 0 ? (
          <Card>
            <Text tone="secondary">Aucune date à venir. Anniversaires, voyages, rendez-vous : notez-les ici.</Text>
          </Card>
        ) : (
          <Card style={{ gap: spacing.md }}>
            {upcoming.map((u) => {
              const n = daysBetween(today, u.day);
              return (
                <View key={u.key} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <RNText style={{ fontSize: 22 }}>{u.emoji}</RNText>
                  <View style={{ flex: 1 }}>
                    <Text variant="callout">{u.title}</Text>
                    <Text variant="footnote" tone="secondary">
                      {formatDate(u.day)}
                    </Text>
                  </View>
                  <Text variant="footnote" tone="accent" style={{ fontWeight: '600' }}>
                    {n === 0 ? "Aujourd'hui" : `J-${n}`}
                  </Text>
                </View>
              );
            })}
          </Card>
        )}
      </View>

      <View>
        <SectionTitle title="Bientôt dans notre monde" />
        <Card style={{ gap: spacing.xs }}>
          <Text variant="headline">🗺️ Notre bucket list</Text>
          <Text variant="footnote" tone="secondary">
            Voyages, restaurants, expériences : proposer, voter, budgéter et transformer chaque expérience réalisée en souvenir.
          </Text>
        </Card>
      </View>

      <Button title="Réglages & confidentialité" variant="secondary" onPress={() => router.push('/settings')} />
    </Screen>
  );
}
