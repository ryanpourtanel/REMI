import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/lib/haptics';
import { registerForPush } from '@/lib/push';
import { useSession } from '@/providers/session';
import { useTheme, type ColorTokens } from '@/theme';

/**
 * Version web (PWA) de la barre d'onglets : la barre native d'iOS n'existe pas dans un
 * navigateur. Barre flottante en bas, effet verre dépoli, utilisable au pouce.
 */
const ICONS: Record<string, string> = {
  // Cœur
  index:
    'M12 20.5s-7.5-4.6-7.5-10.2C4.5 7.4 6.6 5.5 9 5.5c1.4 0 2.4.7 3 1.7.6-1 1.6-1.7 3-1.7 2.4 0 4.5 1.9 4.5 4.8 0 5.6-7.5 10.2-7.5 10.2z',
  // Photos
  souvenirs:
    'M4.5 7.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2zM4.5 15l4-4 3.5 3.5 2.5-2.5 5 5M15.5 9.2a.3.3 0 1 0 0 .01',
  // Dé
  jouer:
    'M6.5 4.5h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM8.6 8.6h.01M15.4 8.6h.01M12 12h.01M8.6 15.4h.01M15.4 15.4h.01',
  // Bulles
  parler:
    'M4.5 6.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-4l-3 2.5v-2.5a2 2 0 0 1-2-2zM15.5 8.5h2a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2v2.5l-3-2.5h-3a2 2 0 0 1-1.6-.8',
  // Globe
  monde:
    'M12 19.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM4.5 12h15M12 4.5c2 2 3 4.5 3 7.5s-1 5.5-3 7.5c-2-2-3-4.5-3-7.5s1-5.5 3-7.5z',
};

const TABS = [
  { name: 'index', href: '/', label: 'Nous' },
  { name: 'souvenirs', href: '/souvenirs', label: 'Souvenirs' },
  { name: 'jouer', href: '/jouer', label: 'Jouer' },
  { name: 'parler', href: '/parler', label: 'Se parler' },
  { name: 'monde', href: '/monde', label: 'Notre monde' },
] as const;

export default function TabsLayout() {
  const { c, dark } = useTheme();
  const { userId } = useSession();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (userId) registerForPush(userId, false).catch(() => {});
  }, [userId]);

  return (
    // La hauteur doit rester celle de l'écran : sinon les conteneurs grandissent avec le contenu
    // et plus rien ne défile (la page elle-même ne défile pas, comme dans une app native).
    <Tabs style={[styles.fill, { backgroundColor: c.background }]}>
      <TabSlot style={styles.fill} />
      <TabList
        style={[
          styles.bar,
          {
            bottom: Math.max(insets.bottom, 10),
            backgroundColor: dark ? 'rgba(34, 23, 25, 0.72)' : 'rgba(255, 252, 248, 0.72)',
            borderColor: c.border,
            shadowColor: c.shadow,
          },
          glass,
        ]}>
        {TABS.map((t) => (
          <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
            <TabButton label={t.label} icon={ICONS[t.name]} c={c} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

// Propriété CSS propre au web : flou d'arrière-plan façon « Liquid Glass ».
const glass = { backdropFilter: 'blur(22px) saturate(180%)', WebkitBackdropFilter: 'blur(22px) saturate(180%)' } as object;

type ButtonProps = TabTriggerSlotProps & { label: string; icon: string; c: ColorTokens };

function TabButton({ label, icon, c, isFocused, onPress, ref, ...rest }: ButtonProps) {
  const color = isFocused ? c.primary : c.textSecondary;
  return (
    <Pressable
      ref={ref as never}
      {...rest}
      onPress={(e) => {
        if (!isFocused) haptic.tap();
        onPress?.(e);
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      style={styles.item}>
      <View style={[styles.pill, isFocused && { backgroundColor: c.primarySoft }]}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path
            d={icon}
            stroke={color}
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={isFocused && label === 'Nous' ? color : 'none'}
          />
        </Svg>
      </View>
      <Text numberOfLines={1} style={[styles.label, { color }, isFocused && styles.labelFocused]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, overflow: 'hidden' },
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    maxWidth: 520,
    marginHorizontal: 'auto',
    flexDirection: 'row',
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 6,
    paddingHorizontal: 4,
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
  },
  item: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2, cursor: 'pointer' } as object,
  pill: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10.5, fontWeight: '500', letterSpacing: 0.1 },
  labelFocused: { fontWeight: '700' },
});
