import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text as RNText, View } from 'react-native';

import { RemoteImage } from '@/components/remote-image';
import { Screen } from '@/components/screen';
import { Avatar, Button, Card, ErrorState, Field, Pressy, SkeletonCard, Text } from '@/components/ui';
import { QUICK_REACTIONS } from '@/content/attentions';
import { useAddComment, useDeletePhoto, usePhoto, usePhotoComments } from '@/hooks/use-photos';
import { formatLong, formatTime } from '@/lib/dates';
import { confirmAction } from '@/lib/confirm';
import { humanizeError } from '@/lib/errors';
import { useBubble } from '@/providers/session';
import { radius, spacing, useTheme } from '@/theme';

export default function PhotoDetail() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, partner, userId } = useBubble();
  const photo = usePhoto(id);
  const comments = usePhotoComments(id);
  const add = useAddComment(id);
  const del = useDeletePhoto();
  const [text, setText] = useState('');

  if (photo.isPending)
    return (
      <Screen modal>
        <SkeletonCard lines={6} />
      </Screen>
    );
  if (photo.isError || !photo.data) {
    return (
      <Screen modal>
        <ErrorState message="Cette photo n’est pas (encore) visible." onRetry={() => photo.refetch()} />
      </Screen>
    );
  }

  const p = photo.data;
  const mine = p.user_id === userId;
  const author = mine ? me : partner;
  const reactions = (comments.data ?? []).filter((x) => x.emoji && !x.body);
  const notes = (comments.data ?? []).filter((x) => x.body);

  const remove = () =>
    confirmAction({
      title: 'Supprimer cette photo ?',
      message: 'Elle disparaîtra pour vous deux.',
      confirmText: 'Supprimer',
    }).then((ok) => ok && del.mutate(p, { onSuccess: () => router.back() }));

  return (
    <Screen modal contentStyle={{ paddingTop: 100 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Avatar name={author.display_name} tone={mine ? 'primary' : 'soft'} />
        <View>
          <Text variant="headline">{author.display_name}</Text>
          <Text variant="footnote" tone="secondary">
            {formatLong(p.day)} · {formatTime(p.created_at)}
          </Text>
        </View>
      </View>

      <RemoteImage bucket="daily-photos" path={p.storage_path} aspectRatio={p.width && p.height ? p.width / p.height : 3 / 4} />

      {p.challenge ? (
        <Text variant="caption" tone="accent" style={{ textTransform: 'uppercase' }}>
          {p.challenge}
        </Text>
      ) : null}
      {p.caption ? <Text variant="quote">{p.caption}</Text> : null}

      <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
        {QUICK_REACTIONS.map((e) => {
          const count = reactions.filter((r) => r.emoji === e).length;
          return (
            <Pressy
              key={e}
              haptics="light"
              onPress={() => add.mutate({ emoji: e })}
              accessibilityLabel={`Réagir ${e}`}
              style={{
                flexDirection: 'row',
                gap: 4,
                alignItems: 'center',
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: radius.pill,
                backgroundColor: count ? c.primarySoft : c.surfaceMuted,
              }}>
              <RNText style={{ fontSize: 20 }}>{e}</RNText>
              {count ? <Text variant="footnote">{count}</Text> : null}
            </Pressy>
          );
        })}
      </View>

      {notes.map((n) => (
        <Card key={n.id} tone={n.user_id === userId ? 'default' : 'soft'} style={{ gap: 4, padding: spacing.lg }}>
          <Text variant="footnote" tone="secondary">
            {n.user_id === userId ? 'Moi' : partner.display_name} · {formatTime(n.created_at)}
          </Text>
          <Text>{n.body}</Text>
        </Card>
      ))}

      <Field value={text} onChangeText={setText} placeholder="Un petit mot…" maxLength={500} />
      <Button
        title="Envoyer"
        size="md"
        variant="secondary"
        disabled={!text.trim()}
        loading={add.isPending}
        onPress={() => add.mutate({ body: text }, { onSuccess: () => setText('') })}
      />
      {add.isError ? <Text tone="danger">{humanizeError(add.error)}</Text> : null}
      {mine ? <Button title="Supprimer ma photo" variant="danger" size="md" onPress={remove} loading={del.isPending} /> : null}
    </Screen>
  );
}
