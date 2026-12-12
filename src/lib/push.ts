import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from './supabase';

// Au premier plan : bannière discrète, l'app affiche déjà l'animation correspondante.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function ensureAndroidChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Rémi',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 120, 80, 120],
    lightColor: '#A8172B',
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  });
  await Notifications.setNotificationChannelAsync('quiet', {
    name: 'Rémi — horaires silencieux',
    importance: AndroidImportance.LOW,
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  });
}

export type PushState = 'granted' | 'default' | 'denied' | 'unsupported' | 'needs_install';

/** Natif : l'état exact est demandé de façon asynchrone dans registerForPush ; ici on reste optimiste. */
export function getPushState(): PushState {
  return Device.isDevice ? 'default' : 'unsupported';
}

export const isIos = () => Platform.OS === 'ios';
export const isStandalone = () => true;
export async function registerServiceWorker() {
  return null;
}

export type PushRegistration =
  { status: 'granted'; token: string } | { status: 'denied' } | { status: 'unavailable'; reason: string };

/**
 * Demande l'autorisation, récupère le jeton Expo et l'enregistre sur le profil.
 * Ne demande l'autorisation qu'une fois l'appairage terminé (moment où elle a du sens).
 */
export async function registerForPush(userId: string, interactive = false): Promise<PushRegistration> {
  if (Platform.OS === 'web') return { status: 'unavailable', reason: 'web' };
  if (!Device.isDevice) return { status: 'unavailable', reason: 'Les notifications nécessitent un vrai téléphone.' };

  await ensureAndroidChannels();

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') {
    ({ status } = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    }));
  }
  if (status !== 'granted') return { status: 'denied' };

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return { status: 'unavailable', reason: 'projectId EAS manquant (voir docs/DEPLOIEMENT.md).' };

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.from('profiles').update({ push_token: token }).eq('id', userId);
  if (error) throw error;
  return { status: 'granted', token };
}

export async function unregisterPush(userId: string) {
  await supabase.from('profiles').update({ push_token: null }).eq('id', userId);
}
