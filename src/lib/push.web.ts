import { supabase } from './supabase';

/**
 * Notifications Web Push (standard W3C, chiffrées de bout en bout entre le serveur et le navigateur).
 * - Android (Chrome) : fonctionne dans le navigateur comme dans l'app installée.
 * - iPhone (iOS 16.4+) : uniquement une fois Rémi ajoutée à l'écran d'accueil.
 * La demande d'autorisation doit partir d'un geste (toucher un bouton), surtout sur iPhone.
 */

export type PushRegistration =
  { status: 'granted'; token: string } | { status: 'denied' } | { status: 'unavailable'; reason: string };

export type PushState = 'granted' | 'default' | 'denied' | 'unsupported' | 'needs_install';

const VAPID_PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY;

export const isIos = () => typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);

export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);

const supported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function getPushState(): PushState {
  if (isIos() && !isStandalone()) return 'needs_install';
  if (!supported()) return 'unsupported';
  return Notification.permission as PushState;
}

function base64UrlToUint8Array(base64Url: string) {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob((base64Url + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function registerServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  // Sous-chemin éventuel (GitHub Pages : /REMI), fourni par Expo à partir de app.config.js.
  const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '');
  return navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` });
}

/**
 * @param interactive true si l'appel vient d'un toucher (autorise la demande de permission).
 *                    false : rafraîchit silencieusement l'abonnement si la permission est déjà accordée.
 */
export async function registerForPush(userId: string, interactive = false): Promise<PushRegistration> {
  const state = getPushState();
  if (state === 'needs_install') {
    return {
      status: 'unavailable',
      reason: 'Sur iPhone, ajoute d’abord Rémi à l’écran d’accueil (Partager → Sur l’écran d’accueil).',
    };
  }
  if (state === 'unsupported') return { status: 'unavailable', reason: 'Ce navigateur ne gère pas les notifications.' };
  if (!VAPID_PUBLIC_KEY) return { status: 'unavailable', reason: 'Clé VAPID manquante (voir docs/DEPLOIEMENT.md).' };

  let permission = Notification.permission;
  if (permission === 'default') {
    if (!interactive) return { status: 'unavailable', reason: 'En attente de ton accord.' };
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') return { status: 'denied' };

  const registration = (await registerServiceWorker())!;
  await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToUint8Array(VAPID_PUBLIC_KEY),
    }));

  const { error } = await supabase.from('profiles').update({ web_push: subscription.toJSON() }).eq('id', userId);
  if (error) throw error;
  return { status: 'granted', token: subscription.endpoint };
}

export async function unregisterPush(userId: string) {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    const sub = await registration?.pushManager.getSubscription();
    await sub?.unsubscribe();
  } finally {
    await supabase.from('profiles').update({ web_push: null }).eq('id', userId);
  }
}
