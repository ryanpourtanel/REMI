import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Text as RNText, View } from 'react-native';

import { DateField, ToggleRow } from '@/components/form';
import { RemoteImage } from '@/components/remote-image';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, ErrorState, Field, Pressy, SkeletonCard, Text } from '@/components/ui';
import { EVENT_CATEGORIES } from '@/content/catalog';
import { useDeleteEvent, useEvent, useSaveEvent } from '@/hooks/use-events';
import { todayKey } from '@/lib/dates';
import { humanizeError } from '@/lib/errors';
import { pickImage, removeImage, uploadImage } from '@/lib/media';
import type { CalendarEvent, EventCategory } from '@/lib/types';
import { useBubble } from '@/providers/session';
import { spacing } from '@/theme';

/** Création / modification d'un souvenir ou d'un événement à venir. */
export default function EventEditor() {
  const params = useLocalSearchParams<{ id?: string; day?: string; title?: string; category?: EventCategory }>();
  const existing = useEvent(params.id);

  if (params.id && existing.isPending) {
    return (
      <Screen modal>
        <SkeletonCard lines={6} />
      </Screen>
    );
  }
  if (params.id && (existing.isError || !existing.data)) {
    return (
      <Screen modal>
        <ErrorState message="Ce souvenir est introuvable." onRetry={() => existing.refetch()} />
      </Screen>
    );
  }
  return <EventForm key={existing.data?.id ?? 'new'} initial={existing.data} params={params} />;
}

function EventForm({
  initial,
  params,
}: {
  initial?: CalendarEvent;
  params: { id?: string; day?: string; title?: string; category?: EventCategory };
}) {
  const id = initial?.id;
  const { couple, userId } = useBubble();
  const save = useSaveEvent();
  const del = useDeleteEvent();

  const [title, setTitle] = useState(initial?.title ?? params.title ?? '');
  const [day, setDay] = useState<string>(initial?.day ?? params.day ?? todayKey());
  const [category, setCategory] = useState<EventCategory>(initial?.category ?? params.category ?? 'romantic');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [note, setNote] = useState<number | null>(initial?.note ?? null);
  const [photoPath, setPhotoPath] = useState<string | null>(initial?.photo_path ?? null);
  const [important, setImportant] = useState(initial?.is_important ?? false);
  const [yearly, setYearly] = useState(initial?.recurs_yearly ?? false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addPhoto = async () => {
    setError(null);
    try {
      const img = await pickImage('library');
      if (!img) return;
      setUploading(true);
      const up = await uploadImage('memories', couple.id, userId, img);
      setPhotoPath(up.path);
    } catch (e) {
      setError(humanizeError(e));
    } finally {
      setUploading(false);
    }
  };

  const submit = () => {
    setError(null);
    save.mutate(
      {
        id,
        title: title.trim(),
        day,
        category,
        description: description.trim() || null,
        note,
        photo_path: photoPath,
        is_important: important,
        recurs_yearly: yearly,
      },
      { onSuccess: () => router.back(), onError: (e) => setError(humanizeError(e)) },
    );
  };

  const remove = () =>
    Alert.alert('Supprimer ce souvenir ?', 'Il disparaîtra de votre calendrier.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          del.mutate(id!, {
            onSuccess: async () => {
              if (photoPath) await removeImage('memories', photoPath);
              router.back();
            },
          }),
      },
    ]);

  return (
    <Screen modal eyebrow="Notre histoire" title={id ? 'Modifier' : 'Nouveau souvenir'}>
      <Field label="Titre" value={title} onChangeText={setTitle} placeholder="Notre dîner sur les quais" maxLength={120} />

      <View style={{ gap: spacing.sm }}>
        <Text variant="caption" tone="secondary" style={{ textTransform: 'uppercase' }}>
          Catégorie
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {EVENT_CATEGORIES.map((cat) => (
            <Chip
              key={cat.key}
              emoji={cat.emoji}
              label={cat.label}
              selected={category === cat.key}
              onPress={() => setCategory(cat.key)}
            />
          ))}
        </View>
        {category === 'intimate' ? (
          <Text variant="footnote" tone="tertiary">
            Moment intime : masqué par défaut dans le calendrier, jamais notifié ni affiché sur l’accueil.
          </Text>
        ) : null}
      </View>

      <Card style={{ paddingVertical: spacing.xs }}>
        <DateField label="Date" value={day} onChange={(d) => d && setDay(d)} />
      </Card>

      <Field
        label="Description"
        value={description}
        onChangeText={setDescription}
        placeholder="Ce qu’on veut se rappeler…"
        multiline
        maxLength={2000}
      />

      <View style={{ gap: spacing.sm }}>
        <Text variant="caption" tone="secondary" style={{ textTransform: 'uppercase' }}>
          Note
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressy key={n} onPress={() => setNote(note === n ? null : n)} accessibilityLabel={`${n} cœur${n > 1 ? 's' : ''}`}>
              <RNText style={{ fontSize: 30, opacity: note && n <= note ? 1 : 0.25 }}>❤️</RNText>
            </Pressy>
          ))}
        </View>
      </View>

      {photoPath ? (
        <View style={{ gap: spacing.sm }}>
          <RemoteImage bucket="memories" path={photoPath} aspectRatio={16 / 10} />
          <Button title="Retirer la photo" variant="ghost" size="md" onPress={() => setPhotoPath(null)} />
        </View>
      ) : (
        <Button title="Ajouter une photo" variant="secondary" icon="🖼️" onPress={addPhoto} loading={uploading} />
      )}

      <Card style={{ paddingVertical: spacing.xs }}>
        <ToggleRow
          label="Date importante"
          detail="Affichée sur l’accueil et rappelée le jour J"
          value={important}
          onChange={setImportant}
        />
        <ToggleRow label="Chaque année" detail="Anniversaire, fête, tradition…" value={yearly} onChange={setYearly} last />
      </Card>

      <Button
        title={id ? 'Enregistrer' : 'Ajouter à notre histoire'}
        onPress={submit}
        loading={save.isPending}
        disabled={!title.trim() || uploading}
      />
      {id ? <Button title="Supprimer" variant="danger" size="md" onPress={remove} /> : null}
      {error ? (
        <Text tone="danger" center>
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}
