import { NativeTabs } from 'expo-router/native-tabs';
import { useEffect } from 'react';

import { registerForPush } from '@/lib/push';
import { useSession } from '@/providers/session';
import { useTheme } from '@/theme';

/** Cinq onglets maximum. Sur iOS 26, la barre native adopte automatiquement le Liquid Glass. */
export default function TabsLayout() {
  const { c } = useTheme();
  const { userId } = useSession();

  // Natif : autorisation demandée une fois la bulle formée. Web : abonnement rafraîchi
  // silencieusement si déjà autorisé (la première demande passe par un bouton, cf. PushCard).
  useEffect(() => {
    if (userId) registerForPush(userId, false).catch(() => {});
  }, [userId]);

  return (
    <NativeTabs tintColor={c.primary} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Nous</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'heart', selected: 'heart.fill' }} md="favorite" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="souvenirs">
        <NativeTabs.Trigger.Label>Souvenirs</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'photo.on.rectangle', selected: 'photo.on.rectangle.angled' }}
          md="photo_library"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="jouer">
        <NativeTabs.Trigger.Label>Jouer</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'die.face.5', selected: 'die.face.5.fill' }} md="casino" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="parler">
        <NativeTabs.Trigger.Label>Se parler</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right.fill' }}
          md="forum"
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="monde">
        <NativeTabs.Trigger.Label>Notre monde</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'globe.europe.africa', selected: 'globe.europe.africa.fill' }} md="public" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
