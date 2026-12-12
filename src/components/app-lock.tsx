import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { spacing, useTheme } from '@/theme';

import { HeartLogo } from './heart-logo';
import { Button, Text } from './ui';

const KEY = 'remi.app-lock';
const RELOCK_AFTER_MS = 60_000;

interface LockContextValue {
  lockEnabled: boolean;
  setLockEnabled: (v: boolean) => Promise<boolean>;
  /** Authentification ponctuelle (ex. accès à une section sensible). */
  authenticate: (reason?: string) => Promise<boolean>;
}

const LockContext = createContext<LockContextValue>({
  lockEnabled: false,
  setLockEnabled: async () => false,
  authenticate: async () => true,
});

export const useAppLock = () => useContext(LockContext);

async function authenticate(reason = 'Déverrouiller Rémi') {
  if (Platform.OS === 'web') return true; // pas de biométrie dans le navigateur : le code du téléphone protège l'accès
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  if (!hasHardware || !enrolled) return true; // pas de biométrie : le code de l'appareil reste la protection
  const res = await LocalAuthentication.authenticateAsync({ promptMessage: reason, cancelLabel: 'Annuler' });
  return res.success;
}

/** Verrouillage biométrique (Face ID / empreinte) optionnel de toute l'application. */
export function AppLock({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const { c } = useTheme();
  const [lockEnabled, setLockState] = useState(false);
  const [locked, setLocked] = useState(false);
  const backgroundedAt = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (await authenticate()) setLocked(false);
  }, []);

  // Au démarrage : verrouillé d'emblée si l'option est active.
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v !== '1') return;
      setLockState(true);
      setLocked(true);
      unlock();
    });
  }, [unlock]);

  // Au retour au premier plan après plus d'une minute : on reverrouille.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') backgroundedAt.current = Date.now();
      if (s === 'active' && lockEnabled && backgroundedAt.current && Date.now() - backgroundedAt.current > RELOCK_AFTER_MS) {
        setLocked(true);
        unlock();
      }
    });
    return () => sub.remove();
  }, [lockEnabled, unlock]);

  const setLockEnabled = useCallback(async (v: boolean) => {
    if (v && !(await authenticate('Activer le verrouillage'))) return false;
    await AsyncStorage.setItem(KEY, v ? '1' : '0');
    setLockState(v);
    return true;
  }, []);

  return (
    <LockContext.Provider value={{ lockEnabled, setLockEnabled, authenticate }}>
      {children}
      {locked && enabled ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
          ]}>
          <HeartLogo size={100} color={c.primary} />
          <Text tone="secondary">Juste nous deux.</Text>
          <Button title="Déverrouiller" variant="secondary" onPress={unlock} />
        </View>
      ) : null}
    </LockContext.Provider>
  );
}
