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
import { useAuth } from '@/contexts/AuthContext';

export default function SignInScreen() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = email.trim().length > 0 && password.length > 0;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const submit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(null);
    const result = await login(email, password);
    setBusy(false);
    if (result.success) leave();
    else setError(result.error ?? 'Sign in failed. Please try again.');
  };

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
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Sign in to your account to continue</Text>
          </View>

          <View style={styles.card}>
            {error ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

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
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Your password"
              secure
              autoCapitalize="none"
              autoComplete="password"
              textContentType="password"
              onSubmitEditing={submit}
            />

            <PrimaryButton label="Sign in" onPress={submit} loading={busy} disabled={!canSubmit} />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Don&apos;t have an account? </Text>
            <Pressable onPress={() => router.replace('/sign-up')} accessibilityRole="link" hitSlop={10}>
              <Text style={styles.footerLink}>Sign up for free</Text>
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
  footerRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginTop: 22 },
  footerText: { color: palette.secondary, fontSize: 13 },
  footerLink: { color: palette.emeraldDark, fontSize: 13, fontWeight: '800' },
});
