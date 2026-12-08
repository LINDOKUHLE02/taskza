/** Form pieces shared by the sign-in and sign-up screens. */

import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { palette } from '@/constants/Colors';

export function TextField({
  label,
  error,
  secure,
  ...inputProps
}: { label: string; error?: string | null; secure?: boolean } & TextInputProps) {
  const [hidden, setHidden] = useState(true);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, !!error && styles.inputError]}>
        <TextInput
          {...inputProps}
          accessibilityLabel={label}
          secureTextEntry={secure ? hidden : false}
          placeholderTextColor={palette.muted}
          style={styles.input}
        />
        {secure ? (
          <Pressable onPress={() => setHidden((value) => !value)} accessibilityRole="button" hitSlop={10}>
            <Text style={styles.toggle}>{hidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  loading,
  disabled,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, off && { opacity: 0.55 }, pressed && { opacity: 0.85 }]}
    >
      {loading ? <ActivityIndicator color={palette.navy} /> : <Text style={styles.primaryText}>{label}</Text>}
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.secondary, pressed && { opacity: 0.85 }]}
    >
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 16 },
  label: { color: palette.navy, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  inputWrap: {
    alignItems: 'center',
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    paddingHorizontal: 14,
  },
  inputError: { borderColor: palette.danger },
  input: { color: palette.text, flex: 1, fontSize: 15, paddingVertical: 13 },
  toggle: { color: palette.emeraldDark, fontSize: 13, fontWeight: '800' },
  error: { color: palette.danger, fontSize: 12, marginTop: 5 },
  primary: {
    alignItems: 'center',
    backgroundColor: palette.emerald,
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 50,
    paddingVertical: 14,
  },
  primaryText: { color: palette.navy, fontSize: 15, fontWeight: '800' },
  secondary: {
    alignItems: 'center',
    borderColor: palette.navy,
    borderRadius: 12,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 48,
    paddingVertical: 12,
  },
  secondaryText: { color: palette.navy, fontSize: 15, fontWeight: '800' },
});
