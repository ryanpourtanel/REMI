import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Text as RNText, View } from 'react-native';

import { Screen } from '@/components/screen';
import { Button, Card, Field, Pressy, SectionTitle, Text } from '@/components/ui';
import { useCreateCustomAttention, useCustomAttentions, useDeleteCustomAttention } from '@/hooks/use-attentions';
import { humanizeError } from '@/lib/errors';
import { useBubble } from '@/providers/session';
import { spacing } from '@/theme';

const SUGGESTED_EMOJIS = ['🌹', '🍕', '🎬', '🚿', '🛁', '🍷', '🌞', '🐻', '🎶', '🧸', '🍫', '✨'];

/** Créer nos propres boutons d'attention. */
export default function CustomAttention() {
  const { userId, partner } = useBubble();
  const list = useCustomAttentions();
  const create = useCreateCustomAttention();
  const remove = useDeleteCustomAttention();
  const [emoji, setEmoji] = useState('🌹');
  const [label, setLabel] = useState('');

  return (
    <Screen modal eyebrow="Attentions" title="Notre bouton">
      <Text tone="secondary">
        {partner.display_name} recevra : « Toi : {label || 'ton message'} {emoji} »
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {SUGGESTED_EMOJIS.map((e) => (
          <Pressy key={e} onPress={() => setEmoji(e)} accessibilityLabel={e} style={{ opacity: emoji === e ? 1 : 0.4 }}>
            <RNText style={{ fontSize: 30 }}>{e}</RNText>
          </Pressy>
        ))}
      </View>
      <Field label="Emoji" value={emoji} onChangeText={(t) => setEmoji(t.trim().slice(0, 8))} maxLength={8} />
      <Field label="Message" value={label} onChangeText={setLabel} placeholder="On se commande une pizza ?" maxLength={60} />
      <Button
        title="Créer le bouton"
        disabled={!label.trim() || !emoji}
        loading={create.isPending}
        onPress={() => create.mutate({ emoji, label: label.trim() }, { onSuccess: () => router.back() })}
      />
      {create.isError ? <Text tone="danger">{humanizeError(create.error)}</Text> : null}

      {list.data && list.data.length > 0 ? (
        <View>
          <SectionTitle title="Nos boutons" />
          <Card style={{ gap: spacing.md }}>
            {list.data.map((a) => (
              <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <RNText style={{ fontSize: 22 }}>{a.emoji}</RNText>
                <Text style={{ flex: 1 }}>{a.label}</Text>
                {a.created_by === userId ? (
                  <Text
                    tone="danger"
                    onPress={() =>
                      Alert.alert('Supprimer ce bouton ?', undefined, [
                        { text: 'Annuler', style: 'cancel' },
                        { text: 'Supprimer', style: 'destructive', onPress: () => remove.mutate(a.id) },
                      ])
                    }>
                    Supprimer
                  </Text>
                ) : null}
              </View>
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}
