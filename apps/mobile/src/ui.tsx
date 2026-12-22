import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Category } from '@decor/scene';

export const colors = {
  bg: '#f6f3ee',
  surface: '#ffffff',
  ink: '#1d1b18',
  muted: '#5f5a52', // 6.3:1 on white
  line: '#e2ddd4',
  accent: '#7b4a2d', // sheesham brown, 8.6:1 on white
  accentInk: '#ffffff',
  ok: '#1e7a45',
  warn: '#8a5a00',
  warnBg: '#fff4d6',
  error: '#b3261e',
  errorBg: '#fde7e5',
  info: '#1f4fa8',
};

/** Icons next to words (proposal §6: for users who read less). */
export const CATEGORY_ICON: Record<Category, string> = {
  sofa: '🛋️',
  chair: '🪑',
  bed: '🛏️',
  wardrobe: '🚪',
  table: '☕',
  dining: '🍽️',
  diwan: '🛋️',
  'tv-unit': '📺',
  rug: '🟫',
  'side-table': '🪴',
};

interface ButtonProps {
  label: string;
  icon?: string;
  onPress(): void;
  kind?: 'primary' | 'plain' | 'danger';
  disabled?: boolean;
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

/** Buttons are at least 48 dp tall, with a TalkBack label. */
export function Button({ label, icon, onPress, kind = 'plain', disabled, selected, style, compact }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.compact,
        kind === 'primary' && styles.primary,
        kind === 'danger' && styles.danger,
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {icon ? <Text style={[styles.icon, kind !== 'plain' && styles.lightText]}>{icon}</Text> : null}
      {compact && icon ? null : <Text style={[styles.label, kind !== 'plain' && styles.lightText]}>{label}</Text>}
    </Pressable>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  compact: { paddingHorizontal: 0 },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  danger: { backgroundColor: colors.error, borderColor: colors.error },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  icon: { fontSize: 18, color: colors.ink },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  lightText: { color: colors.accentInk },
});
