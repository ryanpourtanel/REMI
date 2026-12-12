import { router } from 'expo-router';
import { useEffect } from 'react';

/**
 * Web : le service worker ouvre directement la bonne adresse, ou envoie un message
 * à l'onglet déjà ouvert pour qu'il navigue sans recharger.
 */
export function useNotificationRouting(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      const route = e.data?.route;
      if (e.data?.type === 'remi:navigate' && typeof route === 'string' && route.startsWith('/')) {
        router.navigate(route as never);
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [enabled]);
}
