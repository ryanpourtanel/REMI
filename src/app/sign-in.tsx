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
 * Connexion sans mot de passe : un code à 6 chiffres est envoyé par e-mail.
 * Seules les deux adresses autorisées côté serveur peuvent créer un compte.
 */
export default function SignIn() {
  const { c } = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async () => {
    setError(null);
    const clean = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(clean)) return setError('Cette adresse e-mail semble incomplète.');
    setLoading(true);
    const { error: e } = await supabase.auth.signInWithOtp({ email: clean, options: { shouldCreateUser: true } });
    setLoading(false);
    if (e) {
      haptic.warning();
      return setError(
        /privée|403|not allowed|Signups/i.test(e.message)
          ? 'Rémi est réservée à deux personnes. Cette adresse n’est pas autorisée.'
          : humanizeError(e),
      );
    }
    haptic.success();
    setStep('code');
  };

  const verify = async () => {
    setError(null);
    setLoading(true);
    const { error: e } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
    setLoading(false);
    if (e) {
      haptic.warning();
      setError(humanizeError(e));
    }
    // En cas de succès, la session change et la navigation suit automatiquement.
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

      {step === 'email' ? (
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
            returnKeyType="send"
            onSubmitEditing={sendCode}
          />
          <Button title="Recevoir mon code" onPress={sendCode} loading={loading} disabled={!email} />
        </Animated.View>
      ) : (
        <Animated.View entering={FadeInDown} style={{ gap: spacing.lg }}>
          <Text center tone="secondary">
            Un code vient d’être envoyé à {email.trim()}.
          </Text>
          <Field
            label="Code reçu"
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
            placeholder="123456"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            style={{ fontSize: 26, letterSpacing: 8, textAlign: 'center' }}
            onSubmitEditing={verify}
          />
          <Button title="Entrer dans notre bulle" onPress={verify} loading={loading} disabled={code.length < 6} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.lg }}>
            <Button title="Changer d’adresse" variant="ghost" size="md" onPress={() => setStep('email')} />
            <Button title="Renvoyer" variant="ghost" size="md" onPress={sendCode} />
          </View>
        </Animated.View>
      )}

      {error ? (
        <Text center tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}
