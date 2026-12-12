import DateTimePicker from '@react-native-community/datetimepicker';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, Switch, View } from 'react-native';

import { formatDate, parseDay, toDayKey } from '@/lib/dates';
import { radius, spacing, useTheme } from '@/theme';

import { Text } from './ui';

/** Ligne de réglage (style iOS) : libellé, détail, et élément à droite. */
export function Row({
  label,
  detail,
  right,
  onPress,
  last,
}: {
  label: string;
  detail?: string;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.separator,
        opacity: pressed ? 0.6 : 1,
      })}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text>{label}</Text>
        {detail ? (
          <Text variant="footnote" tone="secondary">
            {detail}
          </Text>
        ) : null}
      </View>
      {right}
    </Pressable>
  );
}

export function ToggleRow({
  label,
  detail,
  value,
  onChange,
  last,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Row
      label={label}
      detail={detail}
      last={last}
      right={
        <Switch
          value={value}
          onValueChange={onChange}
          trackColor={{ true: c.primary, false: c.surfaceMuted }}
          accessibilityLabel={label}
        />
      }
    />
  );
}

/** Sélecteur de date : compact natif sur iOS, boîte de dialogue sur Android. */
export function DateField({
  label,
  value,
  onChange,
  maximumDate,
  optional,
}: {
  label: string;
  value: string | null;
  onChange: (day: string | null) => void;
  maximumDate?: Date;
  optional?: boolean;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const date = value ? parseDay(value) : new Date();

  if (Platform.OS === 'web') {
    return (
      <Row
        label={label}
        last
        right={
          <WebInput
            type="date"
            value={value ?? ''}
            max={maximumDate ? toDayKey(maximumDate) : undefined}
            onChange={(v) => onChange(v || (optional ? null : value))}
          />
        }
      />
    );
  }

  if (Platform.OS === 'ios') {
    return (
      <Row
        label={label}
        last
        right={
          value || !optional ? (
            <DateTimePicker
              value={date}
              mode="date"
              display="compact"
              locale="fr-FR"
              accentColor={c.primary}
              maximumDate={maximumDate}
              onChange={(_, d) => d && onChange(toDayKey(d))}
            />
          ) : (
            <Text tone="accent" onPress={() => onChange(toDayKey(new Date()))}>
              Ajouter
            </Text>
          )
        }
      />
    );
  }

  return (
    <>
      <Row
        label={label}
        last
        onPress={() => setOpen(true)}
        right={
          <View style={{ backgroundColor: c.surfaceMuted, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 6 }}>
            <Text tone={value ? 'primary' : 'accent'}>{value ? formatDate(value) : 'Choisir'}</Text>
          </View>
        }
      />
      {open ? (
        <DateTimePicker
          value={date}
          mode="date"
          maximumDate={maximumDate}
          onChange={(e, d) => {
            setOpen(false);
            if (e.type === 'set' && d) onChange(toDayKey(d));
          }}
        />
      ) : null}
    </>
  );
}

export function TimeField({ label, value, onChange }: { label: string; value: Date; onChange: (d: Date) => void }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  if (Platform.OS === 'web') {
    const hhmm = `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
    return (
      <Row
        label={label}
        right={
          <WebInput
            type="time"
            value={hhmm}
            onChange={(v) => {
              if (!v) return;
              const [h, m] = v.split(':').map(Number);
              const d = new Date(value);
              d.setHours(h, m, 0, 0);
              onChange(d);
            }}
          />
        }
      />
    );
  }
  if (Platform.OS === 'ios') {
    return (
      <Row
        label={label}
        right={
          <DateTimePicker
            value={value}
            mode="time"
            display="compact"
            locale="fr-FR"
            accentColor={c.primary}
            onChange={(_, d) => d && onChange(d)}
          />
        }
      />
    );
  }
  return (
    <>
      <Row
        label={label}
        onPress={() => setOpen(true)}
        right={
          <Text tone="accent">{`${String(value.getHours()).padStart(2, '0')}h${String(value.getMinutes()).padStart(2, '0')}`}</Text>
        }
      />
      {open ? (
        <DateTimePicker
          value={value}
          mode="time"
          is24Hour
          onChange={(e, d) => {
            setOpen(false);
            if (e.type === 'set' && d) onChange(d);
          }}
        />
      ) : null}
    </>
  );
}

/** Champ natif du navigateur (sélecteur de date/heure du système, y compris sur iPhone). */
function WebInput({
  type,
  value,
  max,
  onChange,
}: {
  type: 'date' | 'time';
  value: string;
  max?: string;
  onChange: (v: string) => void;
}) {
  const { c } = useTheme();
  return (
    <input
      type={type}
      value={value}
      max={max}
      onChange={(e) => onChange(e.target.value)}
      style={{
        font: 'inherit',
        fontSize: 16, // évite le zoom automatique de Safari
        color: c.text,
        background: c.surfaceMuted,
        border: `1px solid ${c.border}`,
        borderRadius: radius.sm,
        padding: '6px 10px',
        colorScheme: 'light dark',
      }}
    />
  );
}
