import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const enabled = Platform.OS !== 'web';
const canVibrate = () =>
  typeof navigator !== 'undefined' &&
  'vibrate' in navigator &&
  // userActivation n'existe pas partout : en son absence, on n'essaie pas.
  !!(navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;

const safe = (p: () => Promise<void>) => {
  if (enabled) p().catch(() => {});
  // Web : légère vibration sur Android (Safari iOS n'expose pas cette API).
  // On attend un premier toucher : le navigateur refuse la vibration avant.
  else if (canVibrate()) navigator.vibrate(8);
};

export const haptic = {
  tap: () => safe(() => Haptics.selectionAsync()),
  light: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  medium: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  /** Double battement de cœur, pour l'envoi d'une attention. */
  heartbeat: () => {
    safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    setTimeout(() => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)), 140);
  },
};
