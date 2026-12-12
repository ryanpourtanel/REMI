import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text as RNText, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useAppLock } from '@/components/app-lock';
import { RemoteImage } from '@/components/remote-image';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, EmptyState, ErrorState, Pressy, SectionTitle, SkeletonCard, Text } from '@/components/ui';
import { categoryByKey } from '@/content/catalog';
import { useEventsInRange } from '@/hooks/use-events';
import { usePhotosInRange, usePhotosOnThisDay } from '@/hooks/use-photos';
import { formatLong, formatShort, monthGrid, monthLabel, pad, todayKey } from '@/lib/dates';
import { humanizeError } from '@/lib/errors';
import type { CalendarEvent, DailyPhoto } from '@/lib/types';
import { useBubble } from '@/providers/session';
import { radius, spacing, useTheme } from '@/theme';

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export default function Souvenirs() {
  const qc = useQueryClient();
  const { partner, userId } = useBubble();
  const { authenticate } = useAppLock();
  const today = todayKey();
  const [tab, setTab] = useState<'calendar' | 'photos'>('calendar');
  const [cursor, setCursor] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [selected, setSelected] = useState(today);
  const [showIntimate, setShowIntimate] = useState(false);

  const from = `${cursor.y}-${pad(cursor.m + 1)}-01`;
  const to = `${cursor.y}-${pad(cursor.m + 1)}-${pad(new Date(cursor.y, cursor.m + 1, 0).getDate())}`;
  const events = useEventsInRange(from, to);
  const photos = usePhotosInRange(from, to);
  const onThisDay = usePhotosOnThisDay(today);

  const visibleEvents = useMemo(
    () => (events.data ?? []).filter((e) => showIntimate || e.category !== 'intimate'),
    [events.data, showIntimate],
  );

  const move = (delta: number) =>
    setCursor(({ y, m }) => {
      const d = new Date(y, m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const toggleIntimate = async () => {
    if (showIntimate) return setShowIntimate(false);
    if (await authenticate('Afficher les moments intimes')) setShowIntimate(true);
  };

  return (
    <Screen
      eyebrow="Souvenirs"
      title="Notre histoire"
      onRefresh={() => qc.invalidateQueries({ queryKey: ['events'] })}
      right={<Button title="＋" size="md" variant="secondary" onPress={() => router.push(`/event?day=${selected}`)} />}>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Chip label="Calendrier" emoji="🗓️" selected={tab === 'calendar'} onPress={() => setTab('calendar')} />
        <Chip label="Photos du mois" emoji="📸" selected={tab === 'photos'} onPress={() => setTab('photos')} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressy onPress={() => move(-1)} accessibilityLabel="Mois précédent" style={{ padding: spacing.sm }}>
          <Text variant="title" tone="accent">
            ‹
          </Text>
        </Pressy>
        <Text variant="title">{monthLabel(cursor.y, cursor.m)}</Text>
        <Pressy onPress={() => move(1)} accessibilityLabel="Mois suivant" style={{ padding: spacing.sm }}>
          <Text variant="title" tone="accent">
            ›
          </Text>
        </Pressy>
      </View>

      {events.isError || photos.isError ? (
        <ErrorState message={humanizeError(events.error ?? photos.error)} onRetry={() => qc.invalidateQueries()} />
      ) : events.isPending || photos.isPending ? (
        <SkeletonCard lines={5} />
      ) : tab === 'calendar' ? (
        <>
          <MonthGrid
            year={cursor.y}
            month={cursor.m}
            selected={selected}
            onSelect={setSelected}
            events={visibleEvents}
            photos={photos.data ?? []}
          />
          <DayDetail
            day={selected}
            events={visibleEvents.filter((e) => e.day === selected)}
            photos={(photos.data ?? []).filter((p) => p.day === selected)}
            partnerId={partner.id}
            userId={userId}
          />
          <Pressy onPress={toggleIntimate} style={{ alignSelf: 'center' }}>
            <Text variant="footnote" tone="tertiary">
              {showIntimate ? 'Masquer les moments intimes' : 'Afficher les moments intimes 🔒'}
            </Text>
          </Pressy>
        </>
      ) : (
        <MonthPhotos photos={photos.data ?? []} />
      )}

      {onThisDay.data && onThisDay.data.length > 0 ? (
        <View>
          <SectionTitle title="Ce jour-là, les années précédentes" />
          <View style={{ flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' }}>
            {onThisDay.data.map((p) => (
              <Pressy key={p.id} onPress={() => router.push(`/photo/${p.id}`)} style={{ width: '31%' }}>
                <RemoteImage bucket="daily-photos" path={p.storage_path} aspectRatio={3 / 4} />
                <Text variant="footnote" tone="secondary" center>
                  {p.day.slice(0, 4)}
                </Text>
              </Pressy>
            ))}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

function MonthGrid({
  year,
  month,
  selected,
  onSelect,
  events,
  photos,
}: {
  year: number;
  month: number;
  selected: string;
  onSelect: (d: string) => void;
  events: CalendarEvent[];
  photos: DailyPhoto[];
}) {
  const { c } = useTheme();
  const today = todayKey();
  const cells = monthGrid(year, month);
  const eventDays = new Map<string, string>();
  for (const e of events) if (!eventDays.has(e.day)) eventDays.set(e.day, categoryByKey(e.category).emoji);
  const photoDays = new Set(photos.map((p) => p.day));

  return (
    <Card style={{ padding: spacing.md }}>
      <View style={{ flexDirection: 'row' }}>
        {WEEK.map((d, i) => (
          <Text key={i} variant="caption" tone="tertiary" center style={{ flex: 1, marginBottom: spacing.sm }}>
            {d}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((day, i) => {
          const isSel = day === selected;
          const isToday = day === today;
          return (
            <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 2 }}>
              {day ? (
                <Pressy
                  haptics="tap"
                  onPress={() => onSelect(day)}
                  accessibilityLabel={formatLong(day)}
                  style={{
                    flex: 1,
                    borderRadius: radius.sm,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isSel ? c.primary : isToday ? c.primarySoft : 'transparent',
                  }}>
                  <Text variant="callout" style={{ color: isSel ? c.onPrimary : c.text, fontWeight: isToday ? '700' : '400' }}>
                    {Number(day.slice(8))}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 2, height: 12, alignItems: 'center' }}>
                    {eventDays.has(day) ? <RNText style={{ fontSize: 9 }}>{eventDays.get(day)}</RNText> : null}
                    {photoDays.has(day) ? (
                      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: isSel ? c.onPrimary : c.primary }} />
                    ) : null}
                  </View>
                </Pressy>
              ) : null}
            </View>
          );
        })}
      </View>
    </Card>
  );
}

function DayDetail({
  day,
  events,
  photos,
  partnerId,
  userId,
}: {
  day: string;
  events: CalendarEvent[];
  photos: DailyPhoto[];
  partnerId: string;
  userId: string;
}) {
  const sorted = [...photos].sort((a, b) => Number(b.user_id === userId) - Number(a.user_id === userId));
  return (
    <Animated.View key={day} entering={FadeIn} style={{ gap: spacing.md }}>
      <SectionTitle title={formatLong(day)} action="Ajouter" onAction={() => router.push(`/event?day=${day}`)} />
      {events.length === 0 && photos.length === 0 ? (
        <Text tone="tertiary">Aucun souvenir ce jour-là… pour l’instant.</Text>
      ) : null}
      {sorted.length > 0 ? (
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          {sorted.map((p) => (
            <Pressy key={p.id} onPress={() => router.push(`/photo/${p.id}`)} style={{ flex: 1, maxWidth: '50%' }}>
              <RemoteImage bucket="daily-photos" path={p.storage_path} aspectRatio={3 / 4} />
              <Text variant="footnote" tone="secondary">
                {p.user_id === partnerId ? 'Sa photo' : 'Ma photo'}
              </Text>
            </Pressy>
          ))}
        </View>
      ) : null}
      {events.map((e) => (
        <Pressy key={e.id} onPress={() => router.push(`/event?id=${e.id}`)} scaleTo={0.98}>
          <Card style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <RNText style={{ fontSize: 20 }}>{categoryByKey(e.category).emoji}</RNText>
              <Text variant="headline" style={{ flex: 1 }}>
                {e.title}
              </Text>
              {e.note ? <Text tone="accent">{'♥'.repeat(e.note)}</Text> : null}
            </View>
            {e.description ? (
              <Text tone="secondary" numberOfLines={3}>
                {e.description}
              </Text>
            ) : null}
            {e.photo_path ? <RemoteImage bucket="memories" path={e.photo_path} aspectRatio={16 / 10} /> : null}
          </Card>
        </Pressy>
      ))}
    </Animated.View>
  );
}

/** Rétrospective mensuelle : toutes nos photos du mois, jour après jour. */
function MonthPhotos({ photos }: { photos: DailyPhoto[] }) {
  if (photos.length === 0) {
    return (
      <EmptyState
        emoji="📷"
        title="Aucune photo ce mois-ci"
        body="Chaque jour, un petit morceau de vos journées viendra remplir cette page."
      />
    );
  }
  const days = [...new Set(photos.map((p) => p.day))];
  return (
    <View style={{ gap: spacing.md }}>
      <Text tone="secondary">
        {photos.length} photo{photos.length > 1 ? 's' : ''} · {days.length} jour{days.length > 1 ? 's' : ''} partagés
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {photos.map((p) => (
          <Pressy key={p.id} onPress={() => router.push(`/photo/${p.id}`)} style={{ width: '31.5%' }}>
            <RemoteImage bucket="daily-photos" path={p.storage_path} aspectRatio={3 / 4} />
            <Text variant="footnote" tone="tertiary" center>
              {formatShort(p.day)}
            </Text>
          </Pressy>
        ))}
      </View>
    </View>
  );
}
