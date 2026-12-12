import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

/** Ouvre l'écran lié à une notification touchée (iOS / Android natifs). */
export function useNotificationRouting(enabled: boolean) {
  const lastResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!enabled || !lastResponse) return;
    const route = lastResponse.notification.request.content.data?.route;
    if (typeof route === 'string' && route.startsWith('/')) router.navigate(route as never);
  }, [lastResponse, enabled]);
}
