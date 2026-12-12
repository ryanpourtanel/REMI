import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import { useAppLock } from '@/components/app-lock';
import { DateField, Row, TimeField, ToggleRow } from '@/components/form';
import { Screen } from '@/components/screen';
import { Button, Card, Chip, Field, SectionTitle, Text } from '@/components/ui';
import { dateToTime, timeToDate } from '@/lib/dates';
import { confirmAction } from '@/lib/confirm';
import { humanizeError } from '@/lib/errors';
import { deleteMyAccount, exportOurData } from '@/lib/export';
import { useEnablePush, usePushStatus } from '@/hooks/use-push';
import { unregisterPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import type { Agreement, NotifPrefs, Profile } from '@/lib/types';
import { useBubble, useSession } from '@/providers/session';
import { spacing } from '@/theme';

const NOTIF_TYPES: { key: keyof NotifPrefs; label: string }[] = [
  { key: 'attention', label: 'Attentions instantanées' },
  { key: 'photo', label: 'Nouvelle photo du jour' },
  { key: 'comment', label: 'Réactions et commentaires' },
  { key: 'answer', label: 'Réponses à la question du jour' },
  { key: 'reveal', label: 'Réponses prêtes à être découvertes' },
  { key: 'event', label: 'Nouveaux souvenirs' },
  { key: 'reminder', label: 'Dates importantes' },
  { key: 'talk', label: '« On se retrouve »' },
];

export default function Settings() {
  const { me, partner, couple } = useBubble();
  const { refresh, signOut } = useSession();
  const { lockEnabled, setLockEnabled } = useAppLock();
  const [name, setName] = useState(me.display_name);
  const [error, setError] = useState<string | null>(null);
  const pushStatus = usePushStatus();
  const enablePush = useEnablePush(me.id);

  const updateMe = useMutation({
    mutationFn: async (patch: Partial<Profile>) => {
      const { error: e } = await supabase.from('profiles').update(patch).eq('id', me.id);
      if (e) throw e;
    },
    onSuccess: () => refresh(),
    onError: (e) => setError(humanizeError(e)),
  });

  const updateCouple = useMutation({
    mutationFn: async (patch: { started_on?: string | null; surprise_mode?: boolean }) => {
      const { error: e } = await supabase.from('couples').update(patch).eq('id', couple.id);
      if (e) throw e;
    },
    onSuccess: () => refresh(),
    onError: (e) => setError(humanizeError(e)),
  });

  const exporter = useMutation({ mutationFn: exportOurData, onError: (e) => setError(humanizeError(e)) });

  const prefs = me.notif_prefs ?? {};
  const setPref = (key: keyof NotifPrefs, value: boolean) => updateMe.mutate({ notif_prefs: { ...prefs, [key]: value } });
  const quiet = Boolean(me.quiet_start && me.quiet_end);

  const confirmDelete = () =>
    confirmAction({
      title: 'Supprimer mon compte ?',
      message: `Tes photos, réponses, humeurs et attentions seront définitivement supprimées. ${partner.display_name} conservera les souvenirs communs du calendrier. Cette action est irréversible.`,
      confirmText: 'Tout supprimer',
    }).then((ok) => {
      if (ok) deleteMyAccount().catch((e) => setError(humanizeError(e)));
    });

  return (
    <Screen modal contentStyle={{ paddingTop: 140 }}>
      {error ? <Text tone="danger">{error}</Text> : null}

      <View>
        <SectionTitle title="Moi" />
        <Card style={{ gap: spacing.md }}>
          <Field
            label="Prénom"
            value={name}
            onChangeText={setName}
            onEndEditing={() => name.trim() && name !== me.display_name && updateMe.mutate({ display_name: name.trim() })}
            maxLength={40}
          />
          <Text variant="caption" tone="secondary" style={{ textTransform: 'uppercase' }}>
            Accord des messages
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            {(
              [
                ['m', 'fier'],
                ['f', 'fière'],
                ['n', 'fier·ère'],
              ] as [Agreement, string][]
            ).map(([k, l]) => (
              <Chip key={k} label={l} selected={me.agreement === k} onPress={() => updateMe.mutate({ agreement: k })} />
            ))}
          </View>
          <DateField
            label="Mon anniversaire"
            value={me.birthday}
            onChange={(d) => updateMe.mutate({ birthday: d })}
            maximumDate={new Date()}
            optional
          />
        </Card>
      </View>

      <View>
        <SectionTitle title="Nous" />
        <Card style={{ paddingVertical: spacing.xs }}>
          <DateField
            label="Début de notre histoire"
            value={couple.started_on}
            onChange={(d) => updateCouple.mutate({ started_on: d })}
            maximumDate={new Date()}
            optional
          />
        </Card>
        <Card style={{ paddingVertical: spacing.xs, marginTop: spacing.md }}>
          <ToggleRow
            label="Mode surprise"
            detail="La photo de l’autre se révèle après avoir publié la sienne"
            value={couple.surprise_mode}
            onChange={(v) => updateCouple.mutate({ surprise_mode: v })}
            last
          />
        </Card>
      </View>

      <View>
        <SectionTitle title="Notifications" />
        <Card style={{ paddingVertical: spacing.xs }}>
          {NOTIF_TYPES.map((t, i) => (
            <ToggleRow
              key={t.key}
              label={t.label}
              value={prefs[t.key] !== false}
              onChange={(v) => setPref(t.key, v)}
              last={i === NOTIF_TYPES.length - 1}
            />
          ))}
        </Card>
        <Card style={{ paddingVertical: spacing.xs, marginTop: spacing.md }}>
          <ToggleRow
            label="Horaires silencieux"
            detail="Notifications livrées sans son ni réveil de l’écran"
            value={quiet}
            onChange={(v) =>
              updateMe.mutate(v ? { quiet_start: '22:30', quiet_end: '07:30' } : { quiet_start: null, quiet_end: null })
            }
          />
          {quiet ? (
            <>
              <TimeField
                label="Début"
                value={timeToDate(me.quiet_start)}
                onChange={(d) => updateMe.mutate({ quiet_start: dateToTime(d) })}
              />
              <TimeField
                label="Fin"
                value={timeToDate(me.quiet_end, '07:30')}
                onChange={(d) => updateMe.mutate({ quiet_end: dateToTime(d) })}
              />
            </>
          ) : null}
          <ToggleRow
            label="Mode travail"
            detail="Seuls les rappels et « On se retrouve » passent"
            value={me.work_mode}
            onChange={(v) => updateMe.mutate({ work_mode: v })}
            last
          />
        </Card>
        <Card style={{ paddingVertical: spacing.xs, marginTop: spacing.md }}>
          <ToggleRow
            label="Masquer le contenu sur l’écran verrouillé"
            detail="Affiche « Tu as reçu quelque chose dans Rémi ❤️ »"
            value={me.lock_screen_private}
            onChange={(v) => updateMe.mutate({ lock_screen_private: v })}
          />
          <ToggleRow
            label="Attentions intimes en clair"
            detail="Désactivé par défaut : jamais de contenu intime sur l’écran verrouillé"
            value={prefs.intimate_on_lockscreen === true}
            onChange={(v) => setPref('intimate_on_lockscreen', v)}
          />
          <Row
            label={pushStatus.data?.active ? 'Notifications actives sur cet appareil' : 'Activer les notifications'}
            onPress={async () => {
              const r = await enablePush.mutateAsync().catch((e) => {
                setError(humanizeError(e));
                return null;
              });
              if (r?.status === 'denied' && Platform.OS !== 'web') Linking.openSettings();
              if (r?.status === 'denied' && Platform.OS === 'web')
                setError('Notifications bloquées : autorise-les dans les réglages du navigateur.');
              if (r?.status === 'unavailable') setError(r.reason);
            }}
            right={<Text tone="accent">{pushStatus.data?.active ? '✓' : 'Activer'}</Text>}
            last
          />
        </Card>
      </View>

      <View>
        <SectionTitle title="Sécurité & données" />
        <Card style={{ paddingVertical: spacing.xs }}>
          {Platform.OS !== 'web' ? (
            <ToggleRow
              label="Verrouiller Rémi"
              detail="Face ID / empreinte à l’ouverture"
              value={lockEnabled}
              onChange={(v) => setLockEnabled(v)}
            />
          ) : null}
          <Row
            label="Exporter nos souvenirs"
            detail="Fichier JSON + liens des photos (7 jours)"
            onPress={() => exporter.mutate()}
            right={<Text tone="accent">{exporter.isPending ? '…' : '↗'}</Text>}
            last
          />
        </Card>
        <Text variant="footnote" tone="tertiary" style={{ marginTop: spacing.sm }}>
          Aucun traceur publicitaire. Aucune géolocalisation. Les photos sont débarrassées de leurs métadonnées. Aucune donnée
          n’est transmise à un service d’intelligence artificielle.
        </Text>
      </View>

      <Button
        title="Se déconnecter"
        variant="secondary"
        onPress={async () => {
          await unregisterPush(me.id).catch(() => {});
          await signOut();
        }}
      />
      <Button title="Supprimer mon compte" variant="danger" onPress={confirmDelete} />
    </Screen>
  );
}
