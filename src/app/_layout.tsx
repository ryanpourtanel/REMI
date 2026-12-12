import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { AppLock } from '@/components/app-lock';
import { HeartLogo } from '@/components/heart-logo';
import { Button, Text } from '@/components/ui';
import { humanizeError } from '@/lib/errors';
import { isConfigured } from '@/lib/supabase';
import { RealtimeSync } from '@/providers/realtime';
import { SessionProvider, useSession } from '@/providers/session';
import { colors, spacing, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 2, refetchOnWindowFocus: true },
    mutations: { retry: 0 },
  },
});

export default function RootLayout() {
  const { dark } = useTheme();
  const c = dark ? colors.dark : colors.light;
  const navTheme = {
    ...(dark ? DarkTheme : DefaultTheme),
    colors: {
      ...(dark ? DarkTheme : DefaultTheme).colors,
      primary: c.primary,
      background: c.background,
      card: c.surface,
      text: c.text,
      border: c.border,
    },
  };

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <ThemeProvider value={navTheme}>
          <StatusBar style="auto" />
          {isConfigured ? <Navigator /> : <NotConfigured />}
        </ThemeProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}

function Navigator() {
  const { status, couple, error, refresh } = useSession();

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync().catch(() => {});
  }, [status]);

  // Ouvrir l'écran correspondant quand on touche une notification.
  const lastResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (status !== 'ready' || !lastResponse) return;
    const route = lastResponse.notification.request.content.data?.route;
    if (typeof route === 'string' && route.startsWith('/')) {
      router.navigate(route as never);
    }
  }, [lastResponse, status]);

  if (status === 'loading') return <Splash />;
  if (status === 'error') return <Splash error={humanizeError(error)} onRetry={refresh} />;

  const paired = status === 'ready';
  return (
    <AppLock enabled={paired}>
      {paired && couple ? <RealtimeSync coupleId={couple.id} /> : null}
      <Stack screenOptions={{ headerShown: false, headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Protected guard={status === 'signed_out'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'needs_profile' || status === 'needs_couple' || status === 'waiting_partner'}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={paired}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="photo/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="photo/[id]" options={{ headerShown: true, title: '', headerTransparent: true }} />
          <Stack.Screen name="event" options={{ presentation: 'modal' }} />
          <Stack.Screen
            name="attention/custom"
            options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 0.95], sheetGrabberVisible: true }}
          />
          <Stack.Screen name="game/daily" options={{ headerShown: true, title: 'Question du jour', headerTransparent: true }} />
          <Stack.Screen name="game/who" options={{ headerShown: true, title: 'Qui de nous deux ?', headerTransparent: true }} />
          <Stack.Screen name="game/wyr" options={{ headerShown: true, title: 'Tu préfères ?', headerTransparent: true }} />
          <Stack.Screen
            name="game/roulette"
            options={{ headerShown: true, title: 'La roulette des amoureux', headerTransparent: true }}
          />
          <Stack.Screen
            name="settings"
            options={{ headerShown: true, title: 'Réglages', headerLargeTitle: true, headerTransparent: true }}
          />
        </Stack.Protected>
      </Stack>
    </AppLock>
  );
}

function Splash({ error, onRetry }: { error?: string; onRetry?: () => void }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.background,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xl,
        padding: spacing.xl,
      }}>
      <HeartLogo size={110} color={c.primary} />
      {error ? (
        <>
          <Text center tone="secondary">
            {error}
          </Text>
          <Button title="Réessayer" variant="secondary" onPress={onRetry} />
        </>
      ) : null}
    </View>
  );
}

function NotConfigured() {
  const { c } = useTheme();
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: c.background,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.lg,
        padding: spacing.xxl,
      }}>
      <HeartLogo size={90} color={c.primary} />
      <Text variant="title" center>
        Configuration requise
      </Text>
      <Text center tone="secondary">
        Renseigne EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY dans le fichier .env (voir docs/DEPLOIEMENT.md).
      </Text>
    </View>
  );
}
