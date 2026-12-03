import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, space } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Scrollable page with safe-area padding and optional pull-to-refresh. */
export function Screen({
  children,
  onRefresh,
  refreshing = false,
  edges = ['bottom'],
  padded = true,
}: {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  edges?: ('top' | 'bottom')[];
  padded?: boolean;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <ScrollView
        contentContainerStyle={padded ? styles.screenPad : undefined}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <View style={{ marginBottom: space(5) }}>
      <Text style={styles.title}>{children}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = 'primary',
  icon,
  style,
}: {
  title: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const fg = variant === 'primary' || variant === 'danger' ? colors.white : variant === 'ghost' ? colors.brand : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        variant === 'primary' && { backgroundColor: colors.brand },
        variant === 'danger' && { backgroundColor: colors.danger },
        variant === 'secondary' && { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
        variant === 'ghost' && { backgroundColor: 'transparent' },
        (disabled || loading) && { opacity: 0.55 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
          <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  error,
  hint,
  ...props
}: TextInputProps & { label: string; error?: string; hint?: string }) {
  return (
    <View style={{ marginBottom: space(4) }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.faint}
        style={[styles.input, error ? { borderColor: colors.danger } : null]}
        {...props}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'success' | 'info' | 'warning'; children?: ReactNode }) {
  if (!children) return null;
  const tone = {
    error: [colors.dangerSoft, colors.danger, 'alert-circle'],
    success: [colors.successSoft, colors.success, 'checkmark-circle'],
    info: [colors.brandSoft, colors.brandText, 'information-circle'],
    warning: [colors.warningSoft, colors.warning, 'time'],
  }[kind] as [string, string, IconName];
  return (
    <View style={[styles.alert, { backgroundColor: tone[0] }]} accessibilityRole="alert">
      <Ionicons name={tone[2]} size={18} color={tone[1]} style={{ marginTop: 1 }} />
      <Text style={[styles.alertText, { color: tone[1] }]}>{children}</Text>
    </View>
  );
}

export function Badge({ tone = 'slate', children }: { tone?: 'slate' | 'green' | 'amber' | 'red' | 'blue'; children: ReactNode }) {
  const [bg, fg] = {
    slate: [colors.surfaceAlt, colors.muted],
    green: [colors.successSoft, colors.success],
    amber: [colors.warningSoft, colors.warning],
    red: [colors.dangerSoft, colors.danger],
    blue: [colors.brandSoft, colors.brandText],
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{children}</Text>
    </View>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.brand} size="large" />
      <Text style={[styles.sub, { marginTop: space(3) }]}>{label}</Text>
    </View>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={[styles.card, { alignItems: 'center', paddingVertical: space(10) }]}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={colors.brand} />
      </View>
      <Text style={[styles.h3, { textAlign: 'center' }]}>{title}</Text>
      {text ? <Text style={[styles.sub, { textAlign: 'center', marginTop: space(1) }]}>{text}</Text> : null}
      {action ? <View style={{ marginTop: space(5), alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

export function Row({ icon, label, value }: { icon?: IconName; label: string; value?: ReactNode }) {
  return (
    <View style={styles.row}>
      {icon ? <Ionicons name={icon} size={18} color={colors.muted} /> : null}
      <Text style={[styles.sub, { flex: 1, marginTop: 0 }]}>{label}</Text>
      {typeof value === 'string' ? <Text style={styles.rowValue}>{value}</Text> : value}
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  screenPad: { padding: space(4), paddingBottom: space(10) },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space(8), backgroundColor: colors.bg },
  title: { fontSize: 24, fontWeight: '700', color: colors.text, letterSpacing: -0.3 },
  h3: { fontSize: 16, fontWeight: '600', color: colors.text },
  sub: { fontSize: 14, color: colors.muted, marginTop: space(1), lineHeight: 20 },
  body: { fontSize: 15, color: colors.text, lineHeight: 22 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space(4),
    marginBottom: space(3),
  },
  btn: {
    minHeight: 48,
    borderRadius: radius.md,
    paddingHorizontal: space(4),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2),
  },
  btnText: { fontSize: 15, fontWeight: '600' },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: space(1.5) },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: space(3),
    fontSize: 16,
    color: colors.text,
  },
  fieldError: { color: colors.danger, fontSize: 13, marginTop: space(1) },
  hint: { color: colors.muted, fontSize: 13, marginTop: space(1) },
  alert: { flexDirection: 'row', gap: space(2), borderRadius: radius.md, padding: space(3), marginBottom: space(4) },
  alertText: { flex: 1, fontSize: 14, lineHeight: 20 },
  badge: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: space(2.5), paddingVertical: space(1) },
  badgeText: { fontSize: 12, fontWeight: '600' },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space(3),
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(2.5) },
  rowValue: { fontSize: 14, fontWeight: '600', color: colors.text },
});
