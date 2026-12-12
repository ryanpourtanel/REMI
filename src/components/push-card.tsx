import { Platform, Text as RNText, View } from 'react-native';

import { useEnablePush, usePushStatus } from '@/hooks/use-push';
import { humanizeError } from '@/lib/errors';
import { spacing } from '@/theme';

import { Button, Card, Text } from './ui';

/**
 * Web : invite à activer les notifications (la demande doit partir d'un toucher),
 * ou, sur iPhone dans Safari, explique comment installer Rémi sur l'écran d'accueil.
 */
export function PushCard({ userId, partnerName }: { userId: string; partnerName: string }) {
  const status = usePushStatus();
  const enable = useEnablePush(userId);

  if (Platform.OS !== 'web' || !status.data || status.data.active) return null;
  const { state } = status.data;
  if (state === 'unsupported') return null;

  if (state === 'needs_install') return <InstallHint />;

  const result = enable.data;
  return (
    <Card tone="soft" style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
        <RNText style={{ fontSize: 28 }}>🔔</RNText>
        <Text style={{ flex: 1 }}>
          {state === 'denied'
            ? 'Les notifications sont bloquées. Autorise-les dans les réglages du navigateur pour Rémi.'
            : `Active les notifications pour savoir quand ${partnerName} pense à toi.`}
        </Text>
      </View>
      {state !== 'denied' ? (
        <Button title="Activer les notifications" size="md" onPress={() => enable.mutate()} loading={enable.isPending} />
      ) : null}
      {result && result.status === 'unavailable' ? (
        <Text variant="footnote" tone="secondary">
          {result.reason}
        </Text>
      ) : null}
      {enable.isError ? (
        <Text variant="footnote" tone="danger">
          {humanizeError(enable.error)}
        </Text>
      ) : null}
    </Card>
  );
}

/** Instructions d'installation sur iPhone (Safari ne propose pas de bouton d'installation automatique). */
export function InstallHint() {
  return (
    <Card tone="soft" style={{ gap: spacing.sm }}>
      <Text variant="headline">Installer Rémi sur ton iPhone</Text>
      <Text tone="secondary">
        1. Touche le bouton Partager <Text style={{ fontWeight: '700' }}>⬆︎</Text> en bas de Safari{'\n'}
        2. Choisis « Sur l’écran d’accueil »{'\n'}
        3. Ouvre Rémi depuis son icône ❤️
      </Text>
      <Text variant="footnote" tone="tertiary">
        Indispensable pour recevoir les notifications. Connecte-toi depuis l’icône : la connexion faite dans Safari ne la suit
        pas.
      </Text>
    </Card>
  );
}
