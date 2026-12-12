import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text as RNText, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AttentionBar } from '@/components/attention-bar';
import { AttentionBurst } from '@/components/attention-burst';
import { MoodCard } from '@/components/mood-card';
import { PushCard } from '@/components/push-card';
import { RemoteImage } from '@/components/remote-image';
import { Screen } from '@/components/screen';
import { Avatar, Button, Card, Pressy, SectionTitle, Skeleton, Text } from '@/components/ui';
import { accord } from '@/content/attentions';
import { phraseOfDay, questionOfDay } from '@/content/daily';
import { useMarkSeen, useRecentAttentions, useSendAttention, useUnseenAttentions } from '@/hooks/use-attentions';
import { useReveal } from '@/hooks/use-answers';
import { computeUpcoming, useImportantEvents } from '@/hooks/use-events';
import { usePhotosForDay } from '@/hooks/use-photos';
import { daysBetween, formatDate, greeting, relativeTime, todayKey } from '@/lib/dates';
import { useBubble } from '@/providers/session';
import { spacing, useTheme } from '@/theme';

export default function Home() {
  const qc = useQueryClient();
  const { me, partner, couple, userId } = useBubble();
  const today = todayKey();
  const [refreshing, setRefreshing] = useState(false);

  const photos = usePhotosForDay(today);
  const recent = useRecentAttentions(20);
  const unseen = useUnseenAttentions(userId);
  const markSeen = useMarkSeen();
  const send = useSendAttention();
  const daily = useReveal('daily', today, userId);
  const important = useImportantEvents();

  const together = couple.started_on ? daysBetween(couple.started_on, today) : null;
  const question = questionOfDay(today);
  const myPhoto = photos.data?.find((p) => p.user_id === userId);
  const theirPhoto = photos.data?.find((p) => p.user_id === partner.id);
  const lastReceived = recent.data?.find((a) => a.sender_id === partner.id && a.category !== 'reaction');
  const upcoming = useMemo(
    () => computeUpcoming(couple, [me, partner], important.data ?? [])[0],
    [couple, me, partner, important.data],
  );

  // Animation à l'ouverture pour la plus ancienne attention non vue.
  const burst = unseen.data?.[0] ?? null;
  const closeBurst = () => {
    if (unseen.data) markSeen.mutate(unseen.data.map((a) => a.id));
  };
  const reply = (emoji: string) => {
    if (!burst) return;
    send.mutate({ category: 'reaction', kind: 'reaction', emoji, label: emoji, reply_to: burst.id });
    closeBurst();
  };

  useEffect(() => {
    const id = setInterval(() => qc.invalidateQueries({ queryKey: ['photos', 'day'] }), 5 * 60_000);
    return () => clearInterval(id);
  }, [qc]);

  const onRefresh = async () => {
    setRefreshing(true);
    await qc.invalidateQueries();
    setRefreshing(false);
  };

  return (
    <>
      <Screen eyebrow="Notre bulle" title={greeting(me.display_name)} onRefresh={onRefresh} refreshing={refreshing}>
        {/* Compteur de jours */}
        <Animated.View entering={FadeInDown.duration(500)}>
          <Card tone="soft" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
            <RNText style={{ fontSize: 40 }}>❤️</RNText>
            <View style={{ flex: 1 }}>
              {together !== null ? (
                <>
                  <Text variant="number" tone="accent">
                    {together.toLocaleString('fr-FR')}
                  </Text>
                  <Text tone="secondary">jours ensemble · depuis le {formatDate(couple.started_on!)}</Text>
                </>
              ) : (
                <Pressy onPress={() => router.push('/settings')} haptics="tap">
                  <Text variant="headline">Depuis quand êtes-vous ensemble ?</Text>
                  <Text tone="accent">Ajouter notre date →</Text>
                </Pressy>
              )}
            </View>
          </Card>
        </Animated.View>

        <PushCard userId={userId} partnerName={partner.display_name} />

        {/* Attentions rapides */}
        <View>
          <SectionTitle title={`Un geste pour ${partner.display_name}`} />
          <AttentionBar agreement={me.agreement} partnerName={partner.display_name} />
        </View>

        {/* Dernière attention reçue */}
        {lastReceived ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Avatar name={partner.display_name} tone="soft" />
            <View style={{ flex: 1 }}>
              <Text variant="footnote" tone="secondary">
                {partner.display_name} · {relativeTime(lastReceived.created_at)}
              </Text>
              <Text variant="headline">
                {lastReceived.emoji} {lastReceived.label}
              </Text>
            </View>
            <Pressy
              accessibilityLabel="Répondre par un cœur"
              onPress={() =>
                send.mutate({ category: 'reaction', kind: 'reaction', emoji: '❤️', label: '❤️', reply_to: lastReceived.id })
              }>
              <RNText style={{ fontSize: 26 }}>🤍</RNText>
            </Pressy>
          </Card>
        ) : null}

        <MoodCard me={me} partner={partner} />

        {/* Photo du jour */}
        <View>
          <SectionTitle title="La photo du jour" action="Souvenirs" onAction={() => router.navigate('/souvenirs')} />
          {photos.isPending ? (
            <Skeleton height={200} />
          ) : (
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <PhotoSlot
                label="Moi"
                path={myPhoto?.storage_path}
                onPress={() => (myPhoto ? router.push(`/photo/${myPhoto.id}`) : router.push('/photo/new'))}
                emptyText="Partager mon moment"
              />
              <PhotoSlot
                label={partner.display_name}
                path={theirPhoto?.storage_path}
                onPress={() => theirPhoto && router.push(`/photo/${theirPhoto.id}`)}
                emptyText={couple.surprise_mode && !myPhoto ? 'Publie la tienne pour découvrir la sienne' : 'Pas encore de photo'}
                locked={couple.surprise_mode && !myPhoto}
              />
            </View>
          )}
        </View>

        {/* Phrase du jour */}
        <Card>
          <Text variant="caption" tone="accent" style={{ textTransform: 'uppercase', marginBottom: spacing.sm }}>
            La phrase du jour
          </Text>
          <Text variant="quote">« {accord(phraseOfDay(today), me.agreement)} »</Text>
        </Card>

        {/* Question du jour */}
        <Pressy onPress={() => router.push('/game/daily')} scaleTo={0.98}>
          <Card style={{ gap: spacing.sm }}>
            <Text variant="caption" tone="accent" style={{ textTransform: 'uppercase' }}>
              La question du jour
            </Text>
            <Text variant="title">{accord(question.text, me.agreement)}</Text>
            <Text tone="secondary">
              {daily.data?.revealed
                ? 'Vos deux réponses sont prêtes ✨'
                : daily.data?.mine
                  ? `En attente de ${partner.display_name}…`
                  : 'Réponds en secret, tout se révèle quand vous avez répondu tous les deux.'}
            </Text>
          </Card>
        </Pressy>

        {/* Prochaine date importante */}
        {upcoming ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <RNText style={{ fontSize: 30 }}>{upcoming.emoji}</RNText>
            <View style={{ flex: 1 }}>
              <Text variant="headline">{upcoming.title}</Text>
              <Text tone="secondary">
                {formatDate(upcoming.day)} ·{' '}
                {daysBetween(today, upcoming.day) === 0 ? "aujourd'hui" : `dans ${daysBetween(today, upcoming.day)} j`}
              </Text>
            </View>
          </Card>
        ) : (
          <Button title="Ajouter une date importante" variant="secondary" icon="✨" onPress={() => router.push('/event')} />
        )}

        <Text variant="footnote" tone="tertiary" center style={{ marginTop: spacing.md }}>
          Juste nous deux.
        </Text>
      </Screen>

      <AttentionBurst attention={burst} senderName={partner.display_name} onReply={reply} onClose={closeBurst} />
    </>
  );
}

function PhotoSlot(props: { label: string; path?: string; onPress: () => void; emptyText: string; locked?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressy onPress={props.onPress} style={{ flex: 1 }} scaleTo={0.97}>
      {props.path ? (
        <RemoteImage bucket="daily-photos" path={props.path} aspectRatio={3 / 4} />
      ) : (
        <View
          style={{
            aspectRatio: 3 / 4,
            borderRadius: 22,
            backgroundColor: props.locked ? c.primarySoft : c.surfaceMuted,
            borderWidth: 1,
            borderColor: c.border,
            alignItems: 'center',
            justifyContent: 'center',
            padding: spacing.md,
            gap: spacing.sm,
          }}>
          <RNText style={{ fontSize: 28 }}>{props.locked ? '🔒' : '📸'}</RNText>
          <Text variant="footnote" tone="secondary" center>
            {props.emptyText}
          </Text>
        </View>
      )}
      <Text variant="footnote" tone="secondary" style={{ marginTop: 6, marginLeft: 4 }}>
        {props.label}
      </Text>
    </Pressy>
  );
}
