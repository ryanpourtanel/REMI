/**
 * Composants de base du design system Rémi.
 * Tous lisent les jetons du thème : clair/sombre automatique.
 */
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { BlurView } from 'expo-blur';
import { useEffect, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text as RNText,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { motion, radius, shadow, spacing, typography, useTheme, type TypographyVariant } from '@/theme';

// --- Texte ------------------------------------------------------------------------

type Tone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'inverse' | 'danger' | 'calm';

export function Text({
  variant = 'body',
  tone = 'primary',
  center,
  style,
  ...rest
}: TextProps & { variant?: TypographyVariant; tone?: Tone; center?: boolean }) {
  const { c } = useTheme();
  const color = {
    primary: c.text,
    secondary: c.textSecondary,
    tertiary: c.textTertiary,
    accent: c.primary,
    inverse: c.onPrimary,
    danger: c.danger,
    calm: c.calmText,
  }[tone];
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      style={[typography[variant], { color }, center && { textAlign: 'center' }, style]}
      {...rest}
    />
  );
}

// --- Surfaces ------------------------------------------------------------------------

export function Card({
  children,
  style,
  padded = true,
  tone = 'default',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  tone?: 'default' | 'soft' | 'calm';
}) {
  const { c } = useTheme();
  const bg = tone === 'soft' ? c.primarySoft : tone === 'calm' ? c.calm : c.card;
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: radius.xl,
          borderCurve: 'continuous',
          padding: padded ? spacing.xl : 0,
          borderWidth: 1,
          borderColor: c.border,
          overflow: padded ? 'visible' : 'hidden',
        },
        shadow(c),
        style,
      ]}>
      {children}
    </View>
  );
}

/** Surface « Liquid Glass » sur iOS 26+, flou natif sinon. À réserver aux éléments flottants. */
export function Glass({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, dark } = useTheme();
  const base: ViewStyle = { borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' };
  if (Platform.OS === 'ios' && isLiquidGlassAvailable()) {
    return (
      <GlassView glassEffectStyle="regular" isInteractive style={[base, style]}>
        {children}
      </GlassView>
    );
  }
  if (Platform.OS === 'ios') {
    return (
      <BlurView intensity={40} tint={dark ? 'dark' : 'light'} style={[base, { borderWidth: 1, borderColor: c.border }, style]}>
        {children}
      </BlurView>
    );
  }
  return <View style={[base, { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }, style]}>{children}</View>;
}

// --- Interactions ------------------------------------------------------------------------

/** Pressable avec effet de ressort et retour haptique : base de tous les boutons. */
export function Pressy({
  children,
  style,
  onPress,
  haptics = 'tap',
  scaleTo = 0.96,
  disabled,
  ...rest
}: PressableProps & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  haptics?: 'tap' | 'light' | 'medium' | 'none';
  scaleTo?: number;
}) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={() => {
        scale.set(withSpring(scaleTo, motion.spring));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, motion.spring));
      }}
      onPress={(e) => {
        if (haptics !== 'none') haptic[haptics]();
        onPress?.(e);
      }}
      {...rest}>
      <Animated.View style={[animated, style, disabled && { opacity: 0.45 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  icon,
  style,
  size = 'lg',
}: {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'calm';
  loading?: boolean;
  disabled?: boolean;
  icon?: string;
  style?: StyleProp<ViewStyle>;
  size?: 'md' | 'lg';
}) {
  const { c } = useTheme();
  const bg = {
    primary: c.primary,
    secondary: c.primarySoft,
    ghost: 'transparent',
    danger: 'transparent',
    calm: c.calm,
  }[variant];
  const fg = {
    primary: c.onPrimary,
    secondary: c.primary,
    ghost: c.primary,
    danger: c.danger,
    calm: c.calmText,
  }[variant];
  return (
    <Pressy
      onPress={onPress}
      disabled={disabled || loading}
      haptics={variant === 'primary' ? 'light' : 'tap'}
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[
        {
          minHeight: size === 'lg' ? 54 : 42,
          paddingHorizontal: spacing.xl,
          borderRadius: radius.pill,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: spacing.sm,
        },
        variant === 'danger' && { borderWidth: 1, borderColor: c.danger },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <RNText style={{ fontSize: 18 }}>{icon}</RNText> : null}
          <Text variant="headline" style={{ color: fg }}>
            {title}
          </Text>
        </>
      )}
    </Pressy>
  );
}

export function Chip({
  label,
  emoji,
  selected,
  onPress,
  style,
}: {
  label: string;
  emoji?: string;
  selected?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  return (
    <Pressy
      onPress={onPress}
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingVertical: 9,
          paddingHorizontal: 14,
          borderRadius: radius.pill,
          backgroundColor: selected ? c.primary : c.surfaceMuted,
          borderWidth: 1,
          borderColor: selected ? c.primary : c.border,
        },
        style,
      ]}>
      {emoji ? <RNText style={{ fontSize: 16 }}>{emoji}</RNText> : null}
      <Text variant="callout" style={{ color: selected ? c.onPrimary : c.text, fontWeight: '500' }}>
        {label}
      </Text>
    </Pressy>
  );
}

export function Field({ label, hint, style, ...rest }: TextInputProps & { label?: string; hint?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      {label ? (
        <Text variant="caption" tone="secondary" style={{ textTransform: 'uppercase' }}>
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={c.textTertiary}
        selectionColor={c.primary}
        style={[
          typography.body,
          {
            color: c.text,
            backgroundColor: c.surfaceMuted,
            borderRadius: radius.md,
            borderCurve: 'continuous',
            paddingHorizontal: spacing.lg,
            paddingVertical: 14,
            borderWidth: 1,
            borderColor: c.border,
          },
          rest.multiline && { minHeight: 110, textAlignVertical: 'top' },
          style as TextStyle,
        ]}
        {...rest}
      />
      {hint ? (
        <Text variant="footnote" tone="tertiary">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: spacing.sm }}>
      <Text variant="caption" tone="secondary" style={{ textTransform: 'uppercase' }}>
        {title}
      </Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button">
          <Text variant="footnote" tone="accent" style={{ fontWeight: '600' }}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Avatar({ name, size = 36, tone = 'primary' }: { name: string; size?: number; tone?: 'primary' | 'soft' }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: tone === 'primary' ? c.primary : c.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text variant="headline" style={{ color: tone === 'primary' ? c.onPrimary : c.primary, fontSize: size * 0.42 }}>
        {name.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

export function Divider() {
  const { c } = useTheme();
  return <View style={{ height: 1, backgroundColor: c.separator, marginVertical: spacing.md }} />;
}

// --- États de chargement, vide et erreur -------------------------------------------------

export function Skeleton({
  height = 16,
  width = '100%',
  style,
}: {
  height?: number;
  width?: number | `${number}%`;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const opacity = useSharedValue(0.5);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      accessibilityLabel="Chargement"
      style={[{ height, width, borderRadius: radius.sm, backgroundColor: c.surfaceMuted }, animated, style]}
    />
  );
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <Card style={{ gap: spacing.sm }}>
      <Skeleton width="40%" height={12} />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '70%' : '100%'} />
      ))}
    </Card>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card tone="soft" style={{ alignItems: 'center', gap: spacing.md }}>
      <RNText style={{ fontSize: 28 }}>🌧️</RNText>
      <Text center tone="secondary">
        {message}
      </Text>
      {onRetry ? <Button title="Réessayer" variant="ghost" size="md" onPress={onRetry} /> : null}
    </Card>
  );
}

export function EmptyState({ emoji, title, body, action }: { emoji: string; title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.sm }}>
      <RNText style={{ fontSize: 40 }}>{emoji}</RNText>
      <Text variant="title" center>
        {title}
      </Text>
      {body ? (
        <Text center tone="secondary" style={{ maxWidth: 300 }}>
          {body}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

/** Battement doux : utilisé pour signaler un élément en attente (ex. réponse du partenaire). */
export function Pulse({ children }: { children: ReactNode }) {
  const s = useSharedValue(1);
  useEffect(() => {
    s.value = withRepeat(withTiming(1.08, { duration: 700 }), -1, true);
  }, [s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
