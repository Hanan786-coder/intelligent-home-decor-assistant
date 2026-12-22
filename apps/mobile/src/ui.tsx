import { useEffect, useState, type ReactNode } from 'react';
import {
  BackHandler,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

export const colors = {
  bg: '#F6F6F1',
  surface: '#FFFFFF',
  ink: '#172E2B',
  muted: '#536561',
  line: '#D7DFDB',
  accent: '#145B50',
  accentInk: '#FFFFFF',
  tint: '#E2F1EB',
  ok: '#196451',
  warn: '#845012',
  warnBg: '#FFF1D6',
  error: '#A12E28',
  errorBg: '#FDEBE8',
  info: '#265C98',
};

const paths = {
  home: 'M3 10L12 3l9 7v11H3z M8 21v-9h8v9',
  scan: 'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M2 12h20M8 9l4-2 4 2M8 15l4 2 4-2',
  measure: 'M2 15L15 2l7 7L9 22z M6 11l3 3m0-6 2 2m1-5 3 3',
  settings:
    'M3 6h4m4 0h10M3 18h10m4 0h4M3 12h10m4 0h4M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  back: 'M20 12H4m7-7-7 7 7 7',
  forward: 'M4 12h16m-7-7 7 7-7 7',
  next: 'M9 6l6 6-6 6',
  prev: 'M15 6l-6 6 6 6',
  undo: 'M9 4 3 10l6 6M3 10h12a6 6 0 0 1 6 6v3',
  redo: 'M15 4l6 6-6 6m6-6H9a6 6 0 0 0-6 6v3',
  reset: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  top: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M8 8h8v8H8z',
  check: 'M4 12l5 5L20 6',
  close: 'M6 6l12 12M6 18 18 6',
  plus: 'M5 12h14M12 5v14',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0',
  moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  dawn: 'M2 17h20M6 21h12M7 17a5 5 0 1 1 10 0M12 3v4M3 8l2 2m14 0 2-2',
  more: 'M4 12h.3m7.5 0h.3m7.5 0h.3',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  edit: 'M4 16 17 3l4 4L8 20l-5 1z M14 6l4 4',
  furniture:
    'M5 10V7q0-3 3-3h8q3 0 3 3v3M7 15h10v-3a2.5 2.5 0 0 1 5 0v5q0 2-2 2H4q-2 0-2-2v-5a2.5 2.5 0 0 1 5 0v3M5 19v2m14-2v2',
  finishes: 'M3 4h15v6H3zM18 7h3v6h-10v3m-1 0h2v5h-2z',
  openings: 'M3 21h18M6 21V4h12v17M14 13h.4',
  window: 'M4 4h16v16H4zM12 4v16M4 12h16',
  share:
    'M8 11l8-5M8 13l8 5M2 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M16 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M16 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  photo: 'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M14 8h.5',
  search: 'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M15 15l6 6',
  pdf: 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h4',
  cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
  alert: 'M12 3 2 21h20zM12 10v4m0 3v.2',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
};
export type Glyph = keyof typeof paths;
export function Icon({ name, size = 21, color = colors.ink }: { name: Glyph; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d={paths[name]}
        stroke={color}
        strokeWidth={name === 'more' ? 3.4 : 1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

interface ButtonProps {
  label: string;
  icon?: Glyph;
  onPress(): void;
  kind?: 'primary' | 'plain' | 'danger' | 'quiet' | 'tint';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  selected?: boolean;
  hint?: string;
}
export function Button({
  label,
  icon,
  onPress,
  kind = 'plain',
  disabled,
  style,
  compact,
  selected,
  hint,
}: ButtonProps) {
  const color = disabled
    ? '#747E7A'
    : kind === 'primary'
      ? colors.accentInk
      : kind === 'danger'
        ? colors.error
        : colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ?? label}
      accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        styles[kind],
        compact && styles.compact,
        disabled && kind !== 'quiet' && { backgroundColor: '#E9ECEA', borderColor: '#E9ECEA' },
        style,
        pressed && styles.pressed,
      ]}
    >
      {icon && <Icon name={icon} color={color} />}
      {!(compact && icon) && <Text style={[styles.label, { color }]}>{label}</Text>}
    </Pressable>
  );
}

export function Row({
  children,
  style,
  pointerEvents,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'none' | 'auto';
}) {
  return (
    <View pointerEvents={pointerEvents} style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>
      {children}
    </View>
  );
}
export function Field({ label, error, style, ...props }: TextInputProps & { label: string; error?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={common.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        selectionColor={colors.accent}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...props}
        style={[
          common.input,
          focused && { borderColor: colors.accent, borderWidth: 2 },
          error && { borderColor: colors.error },
          style,
        ]}
      />
      {!!error && (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.error }}>
          {error}
        </Text>
      )}
    </View>
  );
}

export function useBack(handler: () => boolean) {
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', handler);
    return () => sub.remove();
  }, [handler]);
}
export function useKeyboard() {
  const [visible, setVisible] = useState(Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

export const common = StyleSheet.create({
  grow: { flex: 1 },
  pair: { alignItems: 'stretch' },
  title: { fontSize: 21, letterSpacing: -0.4, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  heading: { fontSize: 17, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  label: { fontSize: 14, fontWeight: '600', color: colors.ink },
  muted: { fontSize: 14, lineHeight: 21, color: colors.muted, flexShrink: 1 },
  input: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#A5B6B1',
    paddingHorizontal: 13,
    paddingVertical: 10,
    color: colors.ink,
    backgroundColor: colors.surface,
    fontSize: 16,
  },
  card: {
    padding: 16,
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
  },
});
const styles = StyleSheet.create({
  btn: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  compact: { width: 48, paddingHorizontal: 0 },
  plain: { backgroundColor: colors.surface, borderColor: colors.line },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  danger: { backgroundColor: colors.errorBg, borderColor: 'transparent' },
  tint: { backgroundColor: colors.tint, borderColor: 'transparent' },
  quiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
  pressed: { opacity: 0.66 },
  label: { flexShrink: 1, fontSize: 15, textAlign: 'center', fontWeight: '600' },
});
