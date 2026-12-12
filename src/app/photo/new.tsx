import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Screen } from '@/components/screen';
import { Button, Chip, Field, Text } from '@/components/ui';
import { accord } from '@/content/attentions';
import { PHOTO_CHALLENGES } from '@/content/catalog';
import { usePhotosForDay, usePublishPhoto } from '@/hooks/use-photos';
import { dayOfYear, todayKey } from '@/lib/dates';
import { humanizeError } from '@/lib/errors';
import { pickImage, type PickedImage } from '@/lib/media';
import { useBubble } from '@/providers/session';
import { radius, spacing } from '@/theme';

export default function NewPhoto() {
  const { me, partner, couple, userId } = useBubble();
  const today = todayKey();
  const suggested = PHOTO_CHALLENGES[dayOfYear(today) % PHOTO_CHALLENGES.length];
  const [image, setImage] = useState<PickedImage | null>(null);
  const [caption, setCaption] = useState('');
  const [challenge, setChallenge] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const publish = usePublishPhoto(couple.id, userId);
  const existing = usePhotosForDay(today).data?.find((p) => p.user_id === userId);

  const pick = async (source: 'camera' | 'library') => {
    setError(null);
    try {
      const img = await pickImage(source);
      if (img) setImage(img);
    } catch (e) {
      setError(humanizeError(e));
    }
  };

  const submit = () => {
    if (!image) return;
    publish.mutate({ image, caption, challenge }, { onSuccess: () => router.back(), onError: (e) => setError(humanizeError(e)) });
  };

  if (existing) {
    return (
      <Screen modal title="Déjà partagée" subtitle="Une photo par jour, pour garder sa magie. À demain ❤️">
        <Button title="Voir ma photo" onPress={() => router.replace(`/photo/${existing.id}`)} />
      </Screen>
    );
  }

  return (
    <Screen
      modal
      eyebrow="Une photo par jour"
      title="Mon moment"
      subtitle={`Un petit morceau de ta journée pour ${partner.display_name}.`}>
      {image ? (
        <Animated.View entering={FadeIn}>
          <Image
            source={{ uri: image.uri }}
            style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.xl }}
            contentFit="cover"
          />
        </Animated.View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <Button title="Prendre une photo" icon="📸" onPress={() => pick('camera')} />
          <Button title="Choisir dans la galerie" variant="secondary" onPress={() => pick('library')} />
        </View>
      )}

      <View style={{ gap: spacing.sm }}>
        <Text variant="caption" tone="secondary" style={{ textTransform: 'uppercase' }}>
          Défi du jour (facultatif)
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {[suggested, ...PHOTO_CHALLENGES.filter((p) => p !== suggested)].map((p) => {
            const label = accord(p, me.agreement);
            return (
              <Chip
                key={p}
                label={label}
                selected={challenge === label}
                onPress={() => setChallenge(challenge === label ? null : label)}
              />
            );
          })}
        </ScrollView>
      </View>

      <Field label="Légende" value={caption} onChangeText={setCaption} placeholder="Quelques mots…" maxLength={280} multiline />

      {couple.surprise_mode ? (
        <Text variant="footnote" tone="tertiary">
          Mode surprise : la photo de {partner.display_name} se révélera dès que tu auras publié la tienne.
        </Text>
      ) : null}

      <Button title="Partager avec amour" onPress={submit} loading={publish.isPending} disabled={!image} />
      {image ? <Button title="Changer de photo" variant="ghost" size="md" onPress={() => setImage(null)} /> : null}
      {error ? (
        <Text tone="danger" center>
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}
