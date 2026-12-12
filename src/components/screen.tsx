import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useTheme } from '@/theme';

import { Text } from './ui';

/**
 * Écran standard : fond crème, grand titre, défilement, tirer-pour-rafraîchir,
 * marge basse pour la barre d'onglets flottante.
 */
export function Screen({
  title,
  subtitle,
  eyebrow,
  right,
  children,
  onRefresh,
  refreshing = false,
  tone = 'default',
  modal,
  contentStyle,
}: {
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  right?: ReactNode;
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  tone?: 'default' | 'calm';
  modal?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: tone === 'calm' ? c.calm : c.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} /> : undefined
        }
        contentContainerStyle={[
          {
            paddingTop: modal ? spacing.xl : insets.top + spacing.lg,
            paddingBottom: insets.bottom + (modal ? spacing.xxl : 110),
            paddingHorizontal: spacing.xl,
            gap: spacing.lg,
          },
          contentStyle,
        ]}>
        {title ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md }}>
            <View style={{ flex: 1, gap: 2 }}>
              {eyebrow ? (
                <Text variant="caption" tone="accent" style={{ textTransform: 'uppercase' }}>
                  {eyebrow}
                </Text>
              ) : null}
              <Text variant="display" accessibilityRole="header">
                {title}
              </Text>
              {subtitle ? <Text tone="secondary">{subtitle}</Text> : null}
            </View>
            {right}
          </View>
        ) : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
