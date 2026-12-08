import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton, TextField } from '@/components/FormControls';
import { palette } from '@/constants/Colors';
import { useAuth, type AccountType } from '@/contexts/AuthContext';

const OPTIONS: { id: AccountType; label: string; hint: string }[] = [
  { id: 'customer', label: 'Book services', hint: 'Get errands done' },
  { id: 'tasker', label: 'Offer services', hint: 'Earn as a tasker' },
];

export default function SignUpScreen() {
  const router = useRouter();
  const { signup } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('customer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);

  const passwordError = password.length > 0 && password.length < 8 ? 'Password must be at least 8 characters' : null;
  const confirmError = confirm.length > 0 && confirm !== password ? 'Passwords do not match' : null;
  const canSubmit =
    fullName.trim().length > 0 && email.trim().length > 0 && password.length >= 8 && confirm === password;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const submit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(null);
    const result = await signup({ fullName, email, password, accountType });
    setBusy(false);

    if (!result.success) {
      setError(result.error ?? 'Sign up failed. Please try again.');
      return;
    }
    if (result.needsEmailConfirmation) setCheckEmail(true);
    else router.replace('/profile');
  };

  if (checkEmail) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={[styles.body, styles.centered]}>
          <View style={styles.card}>
            <Text style={styles.doneTitle}>Check your email</Text>
            <Text style={styles.doneText}>
              We sent a confirmation link to {email.trim()}. Open it, then come back and sign in.
              {accountType === 'tasker'
                ? ' Your tasker profile will also be reviewed by our team before it is activated.'
                : ''}
            </Text>
            <View style={{ height: 18 }} />
            <PrimaryButton label="Go to sign in" onPress={() => router.replace('/sign-in')} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          >
          <View style={styles.header}>
            <Pressable onPress={leave} accessibilityRole="button" hitSlop={12}>
              <Text style={styles.back}>← Back</Text>
            </Pressable>
            <Text style={styles.logo}>
              Task<Text style={styles.logoAccent}>ZA</Text>
            </Text>
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>Join TaskZA and start getting tasks done</Text>
          </View>

          <View style={styles.card}>
            {error ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <TextField
              label="Full name"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Jane Doe"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
            />
            <TextField
              label="Email address"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />

            <Text style={styles.groupLabel}>I want to</Text>
            <View style={styles.options} accessibilityRole="radiogroup">
              {OPTIONS.map((option) => {
                const selected = accountType === option.id;
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => setAccountType(option.id)}
                    style={[styles.option, selected && styles.optionSelected]}
                  >
                    <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>{option.label}</Text>
                    <Text style={styles.optionHint}>{option.hint}</Text>
                  </Pressable>
                );
              })}
            </View>
            {accountType === 'tasker' ? (
              <View style={styles.notice}>
                <Text style={styles.noticeText}>
                  Your tasker profile will be reviewed by our team before activation. You will not be able to accept
                  tasks until you are approved.
                </Text>
              </View>
            ) : null}

            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="At least 8 characters"
              secure
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              error={passwordError}
            />
            <TextField
              label="Confirm password"
              value={confirm}
              onChangeText={setConfirm}
              placeholder="Repeat your password"
              secure
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              error={confirmError}
              onSubmitEditing={submit}
            />

            <PrimaryButton label="Sign up" onPress={submit} loading={busy} disabled={!canSubmit} />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Pressable onPress={() => router.replace('/sign-in')} accessibilityRole="link" hitSlop={10}>
              <Text style={styles.footerLink}>Sign in</Text>
            </Pressable>
          </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: palette.navy },
  body: { flex: 1, backgroundColor: palette.background },
  centered: { justifyContent: 'center' },
  content: { paddingBottom: 140 },
  header: { backgroundColor: palette.navy, paddingBottom: 30, paddingHorizontal: 22, paddingTop: 14 },
  back: { color: palette.emerald, fontSize: 14, fontWeight: '700' },
  logo: { color: palette.white, fontSize: 28, fontWeight: '900', letterSpacing: -1, marginTop: 20 },
  logoAccent: { color: palette.emerald },
  title: { color: palette.white, fontSize: 24, fontWeight: '800', marginTop: 14 },
  subtitle: { color: '#CBD5E1', fontSize: 13, marginTop: 4 },
  card: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 18,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: -14,
    padding: 20,
  },
  errorBox: { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderRadius: 10, borderWidth: 1, marginBottom: 16, padding: 12 },
  errorText: { color: '#B91C1C', fontSize: 13, lineHeight: 18 },
  groupLabel: { color: palette.navy, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  options: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  option: { borderColor: palette.border, borderRadius: 12, borderWidth: 1.5, flex: 1, padding: 12 },
  optionSelected: { backgroundColor: '#ECFDF5', borderColor: palette.emeraldDark },
  optionLabel: { color: palette.text, fontSize: 14, fontWeight: '800' },
  optionLabelSelected: { color: palette.navy },
  optionHint: { color: palette.secondary, fontSize: 11, marginTop: 3 },
  notice: { backgroundColor: '#FEFCE8', borderColor: '#FDE68A', borderRadius: 10, borderWidth: 1, marginBottom: 16, padding: 12 },
  noticeText: { color: '#854D0E', fontSize: 12, lineHeight: 18 },
  footerRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginTop: 22 },
  footerText: { color: palette.secondary, fontSize: 13 },
  footerLink: { color: palette.emeraldDark, fontSize: 13, fontWeight: '800' },
  doneTitle: { color: palette.navy, fontSize: 20, fontWeight: '800' },
  doneText: { color: palette.secondary, fontSize: 14, lineHeight: 21, marginTop: 10 },
});
