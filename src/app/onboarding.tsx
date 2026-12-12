import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Share, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';

import { DateField } from '@/components/form';
import { HeartLogo } from '@/components/heart-logo';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Field, Pulse, Text } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { humanizeError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import type { Agreement } from '@/lib/types';
import { useSession } from '@/providers/session';
import { radius, spacing, useTheme } from '@/theme';

export default function Onboarding() {
  const { status } = useSession();
  if (status === 'needs_profile') return <ProfileStep />;
  if (status === 'waiting_partner') return <WaitingStep />;
  return <PairStep />;
}

function ProfileStep() {
  const { userId, refresh, signOut } = useSession();
  const [name, setName] = useState('');
  const [agreement, setAgreement] = useState<Agreement>('n');
  const [birthday, setBirthday] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setLoading(true);
    setError(null);
    const { error: e } = await supabase.from('profiles').insert({
      id: userId,
      display_name: name.trim(),
      agreement,
      birthday,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris',
    });
    setLoading(false);
    if (e) return setError(humanizeError(e));
    haptic.success();
    await refresh();
  };

  return (
    <Screen modal title="Bienvenue" subtitle="Faisons connaissance, juste un instant." contentStyle={{ paddingTop: 80 }}>
      <Animated.View entering={FadeInDown} style={{ gap: spacing.lg }}>
        <Field
          label="Ton prénom"
          value={name}
          onChangeText={setName}
          placeholder="Ton prénom"
          autoCapitalize="words"
          maxLength={40}
        />
        <View style={{ gap: spacing.sm }}>
          <Text variant="caption" tone="secondary" style={{ textTransform: 'uppercase' }}>
            Comment accorder les petits messages ?
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            <Chip label="Je suis fier" selected={agreement === 'm'} onPress={() => setAgreement('m')} />
            <Chip label="Je suis fière" selected={agreement === 'f'} onPress={() => setAgreement('f')} />
            <Chip label="Je suis fier·ère" selected={agreement === 'n'} onPress={() => setAgreement('n')} />
          </View>
        </View>
        <Card>
          <DateField
            label="Ton anniversaire (facultatif)"
            value={birthday}
            onChange={setBirthday}
            maximumDate={new Date()}
            optional
          />
        </Card>
        <Button title="Continuer" onPress={save} loading={loading} disabled={!name.trim()} />
        {error ? (
          <Text tone="danger" center>
            {error}
          </Text>
        ) : null}
        <Button title="Se déconnecter" variant="ghost" size="md" onPress={signOut} />
      </Animated.View>
    </Screen>
  );
}

function PairStep() {
  const { refresh } = useSession();
  const [mode, setMode] = useState<'choose' | 'create' | 'join'>('choose');
  const [startedOn, setStartedOn] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    setLoading(true);
    setError(null);
    const { data, error: e } = await supabase.rpc('create_couple', { p_started_on: startedOn });
    setLoading(false);
    if (e) return setError(humanizeError(e));
    const row = (data as { invite_code: string }[])[0];
    await InviteStore.set(row.invite_code);
    haptic.success();
    await refresh();
  };

  const join = async () => {
    setLoading(true);
    setError(null);
    const { error: e } = await supabase.rpc('join_couple', { p_code: code });
    setLoading(false);
    if (e) {
      haptic.warning();
      return setError(humanizeError(e));
    }
    haptic.success();
    await refresh();
  };

  return (
    <Screen
      modal
      title="Notre bulle"
      subtitle="Rémi relie exactement deux téléphones. Personne d’autre."
      contentStyle={{ paddingTop: 80 }}>
      {mode === 'choose' ? (
        <Animated.View entering={FadeInDown} style={{ gap: spacing.md }}>
          <Button title="Créer notre bulle" icon="❤️" onPress={() => setMode('create')} />
          <Button title="J’ai reçu un code" variant="secondary" onPress={() => setMode('join')} />
        </Animated.View>
      ) : null}

      {mode === 'create' ? (
        <Animated.View entering={FadeInDown} style={{ gap: spacing.lg }}>
          <Card>
            <DateField
              label="Notre histoire a commencé le"
              value={startedOn}
              onChange={setStartedOn}
              maximumDate={new Date()}
              optional
            />
          </Card>
          <Text variant="footnote" tone="secondary">
            Un code d’invitation à usage unique sera créé, valable 48 heures.
          </Text>
          <Button title="Créer et obtenir le code" onPress={create} loading={loading} />
          <Button title="Retour" variant="ghost" size="md" onPress={() => setMode('choose')} />
        </Animated.View>
      ) : null}

      {mode === 'join' ? (
        <Animated.View entering={FadeInDown} style={{ gap: spacing.lg }}>
          <Field
            label="Code d’invitation"
            value={code}
            onChangeText={(t) =>
              setCode(
                t
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, '')
                  .slice(0, 8),
              )
            }
            placeholder="XXXXXXXX"
            autoCapitalize="characters"
            autoCorrect={false}
            style={{ fontSize: 24, letterSpacing: 6, textAlign: 'center' }}
          />
          <Button title="Rejoindre" onPress={join} loading={loading} disabled={code.length !== 8} />
          <Button title="Retour" variant="ghost" size="md" onPress={() => setMode('choose')} />
        </Animated.View>
      ) : null}

      {error ? (
        <Text tone="danger" center>
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}

/** Le code n'existe en clair qu'au moment de sa création : on le garde en mémoire pour l'afficher. */
const InviteStore = (() => {
  let value: string | null = null;
  return { set: async (v: string) => void (value = v), get: () => value };
})();

function WaitingStep() {
  const { c } = useTheme();
  const { couple, signOut } = useSession();
  const [code, setCode] = useState<string | null>(InviteStore.get());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const regenerate = async () => {
    setLoading(true);
    setError(null);
    const { data, error: e } = await supabase.rpc('regenerate_invite');
    setLoading(false);
    if (e) return setError(humanizeError(e));
    const row = (data as { invite_code: string }[])[0];
    await InviteStore.set(row.invite_code);
    setCode(row.invite_code);
  };

  const expired = !couple?.invite_expires_at || new Date(couple.invite_expires_at) < new Date();

  return (
    <Screen modal contentStyle={{ paddingTop: 80, alignItems: 'stretch' }}>
      <Animated.View entering={FadeInUp} style={{ alignItems: 'center', gap: spacing.lg }}>
        <Pulse>
          <HeartLogo size={100} color={c.primary} />
        </Pulse>
        <Text variant="title" center>
          En attente de ton amour
        </Text>
        <Text tone="secondary" center>
          Partage ce code : dès qu’il sera saisi, votre bulle s’ouvrira automatiquement.
        </Text>
      </Animated.View>

      {code && !expired ? (
        <Card style={{ alignItems: 'center', gap: spacing.md }}>
          <Text variant="number" style={{ letterSpacing: 6, fontSize: 36 }} selectable>
            {code}
          </Text>
          {couple?.invite_expires_at ? (
            <Text variant="footnote" tone="tertiary">
              Usage unique · expire le {formatDate(couple.invite_expires_at.slice(0, 10))}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button
              title="Copier"
              variant="secondary"
              size="md"
              onPress={() => Clipboard.setStringAsync(code).then(() => haptic.success())}
            />
            <Button
              title="Partager"
              size="md"
              onPress={() => Share.share({ message: `Rejoins-moi sur Rémi ❤️ Notre code : ${code}` })}
            />
          </View>
        </Card>
      ) : (
        <Card tone="soft" style={{ gap: spacing.md, borderRadius: radius.xl }}>
          <Text center tone="secondary">
            {expired ? 'Le code a expiré.' : 'Pour des raisons de sécurité, le code n’est affiché qu’une fois.'} Génère un nouveau
            code.
          </Text>
          <Button title="Nouveau code" onPress={regenerate} loading={loading} />
        </Card>
      )}
      {error ? (
        <Text tone="danger" center>
          {error}
        </Text>
      ) : null}
      <Button title="Se déconnecter" variant="ghost" size="md" onPress={signOut} />
    </Screen>
  );
}
