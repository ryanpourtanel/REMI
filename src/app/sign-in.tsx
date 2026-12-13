import { useState } from 'react';
import { Platform, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { HeartLogo } from '@/components/heart-logo';
import { InstallHint } from '@/components/push-card';
import { Screen } from '@/components/screen';
import { Button, Field, Text } from '@/components/ui';
import { humanizeError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { isIos, isStandalone } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { spacing, useTheme } from '@/theme';

/**
 * Connexion par e-mail et mot de passe. Aucun e-mail n'est envoyé : le service d'envoi gratuit de
 * Supabase ne livre qu'aux membres du projet. Seules les deux adresses autorisées côté serveur
 * (hook « Before User Created ») peuvent créer un compte, et les inscriptions sont ensuite fermées.
 */
export default function SignIn() {
  const { c } = useTheme();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    const clean = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(clean)) return setError('Cette adresse e-mail semble incomplète.');
    if (password.length < 8) return setError('Le mot de passe doit faire au moins 8 caractères.');
    if (mode === 'signup' && password !== confirm) return setError('Les deux mots de passe ne correspondent pas.');
    setLoading(true);
    const { error: e } =
      mode === 'signup'
        ? await supabase.auth.signUp({ email: clean, password })
        : await supabase.auth.signInWithPassword({ email: clean, password });
    setLoading(false);
    if (e) {
      haptic.warning();
      return setError(
        /privée|réservée|not allowed|Signups not allowed|hook/i.test(e.message)
          ? 'Rémi est réservée à deux personnes. Cette adresse n’est pas autorisée.'
          : /already registered|already exists/i.test(e.message)
            ? 'Ce compte existe déjà : connecte-toi avec ton mot de passe.'
            : /Invalid login credentials/i.test(e.message)
              ? 'Adresse ou mot de passe incorrect.'
              : /Email not confirmed/i.test(e.message)
                ? 'Ce compte n’est pas encore activé.'
                : humanizeError(e),
      );
    }
    haptic.success();
    // En cas de succès, la session change et la navigation suit automatiquement.
  };

  const switchMode = () => {
    setError(null);
    setConfirm('');
    setMode(mode === 'signin' ? 'signup' : 'signin');
  };

  return (
    <Screen modal contentStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: 80 }}>
      <Animated.View
        entering={FadeInDown.duration(600)}
        style={{ alignItems: 'center', gap: spacing.md, marginBottom: spacing.xxl }}>
        <HeartLogo size={120} color={c.primary} />
        <Text variant="quote" tone="secondary">
          Juste nous deux.
        </Text>
      </Animated.View>

      {Platform.OS === 'web' && isIos() && !isStandalone() ? <InstallHint /> : null}

      <Animated.View entering={FadeInDown.delay(150)} style={{ gap: spacing.lg }}>
        <Field
          label="Ton adresse e-mail"
          value={email}
          onChangeText={setEmail}
          placeholder="toi@exemple.fr"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        <Field
          label={mode === 'signup' ? 'Choisis un mot de passe' : 'Ton mot de passe'}
          value={password}
          onChangeText={setPassword}
          placeholder="8 caractères minimum"
          secureTextEntry
          autoCapitalize="none"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          textContentType={mode === 'signup' ? 'newPassword' : 'password'}
          onSubmitEditing={mode === 'signin' ? submit : undefined}
        />
        {mode === 'signup' ? (
          <Field
            label="Encore une fois"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            onSubmitEditing={submit}
          />
        ) : null}
        <Button
          title={mode === 'signup' ? 'Créer mon compte' : 'Entrer dans notre bulle'}
          onPress={submit}
          loading={loading}
          disabled={!email || !password}
        />
        <View style={{ alignItems: 'center' }}>
          <Button
            title={mode === 'signin' ? 'Première fois ? Créer mon compte' : 'J’ai déjà un compte'}
            variant="ghost"
            size="md"
            onPress={switchMode}
          />
        </View>
      </Animated.View>

      {error ? (
        <Text center tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}
