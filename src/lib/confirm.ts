import { Alert, Platform } from 'react-native';

/** Confirmation avant une action irréversible : boîte native sur mobile, window.confirm sur le web. */
export function confirmAction(opts: { title: string; message?: string; confirmText: string }): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(opts.message ? `${opts.title}\n\n${opts.message}` : opts.title));
  }
  return new Promise((resolve) =>
    Alert.alert(opts.title, opts.message, [
      { text: 'Annuler', style: 'cancel', onPress: () => resolve(false) },
      { text: opts.confirmText, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}
