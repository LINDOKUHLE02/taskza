import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton, SecondaryButton } from '@/components/FormControls';
import { ScreenHeader } from '@/components/TaskzaUI';
import { palette } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

type ProfileRow = {
  full_name: string;
  email: string;
  phone: string | null;
  suburb: string | null;
  city: string | null;
  bio: string | null;
  avatar_path: string | null;
  verification_status: string;
};

const COMPLETION_FIELDS = [
  { key: 'photo', label: 'Add a profile photo', column: 'avatar_path' },
  { key: 'phone', label: 'Add a phone number', column: 'phone' },
  { key: 'suburb', label: 'Add your suburb', column: 'suburb' },
  { key: 'city', label: 'Add your city', column: 'city' },
  { key: 'bio', label: 'Write a short bio', column: 'bio' },
] as const;

function displayStatus(value: string | null) {
  if (!value) return 'Status unavailable';
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile: authProfile, role, isApproved, approvalStatus, loading: authLoading, logout } = useAuth();
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const avatarExpiresAt = useRef(0);
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const loadProfile = useCallback(async (isRefresh = false) => {
    if (!user?.id) {
      setProfile(null);
      setLoadingProfile(false);
      return;
    }

    const request = ++requestId.current;
    if (isRefresh) setRefreshing(true);
    else setLoadingProfile(true);
    setError(null);
    try {
      const { data, error: queryError } = await supabase
        .from('profiles')
        .select('full_name,email,phone,suburb,city,bio,avatar_path,verification_status')
        .eq('id', user.id)
        .maybeSingle();
      if (queryError) throw new Error(queryError.message);
      if (!data) throw new Error('Your saved profile could not be found.');
      if (request === requestId.current) setProfile(data as ProfileRow);
    } catch (loadError) {
      if (request === requestId.current) {
        setError(loadError instanceof Error ? loadError.message : 'Please try again.');
      }
    } finally {
      if (request === requestId.current) {
        setLoadingProfile(false);
        setRefreshing(false);
      }
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void loadProfile();
      return () => {
        requestId.current += 1;
      };
    }, [loadProfile])
  );

  const avatarPath = profile?.avatar_path?.trim() || null;
  const refreshAvatarUrl = useCallback(async () => {
    if (!avatarPath) {
      setAvatarUrl(null);
      setAvatarError(null);
      avatarExpiresAt.current = 0;
      return;
    }

    const { data, error: signedUrlError } = await supabase
      .storage
      .from('profile-photos')
      .createSignedUrl(avatarPath, 60 * 60);
    if (signedUrlError) {
      setAvatarUrl(null);
      setAvatarError('Your profile photo could not be loaded. Pull to refresh and try again.');
      return;
    }
    setAvatarUrl(data.signedUrl);
    setAvatarError(null);
    avatarExpiresAt.current = Date.now() + 60 * 60 * 1000;
  }, [avatarPath]);

  useEffect(() => {
    const initialRefresh = setTimeout(() => void refreshAvatarUrl(), 0);
    if (!avatarPath) {
      return () => clearTimeout(initialRefresh);
    }

    const refreshTimer = setInterval(() => void refreshAvatarUrl(), 55 * 60 * 1000);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() >= avatarExpiresAt.current - 5 * 60 * 1000) {
        void refreshAvatarUrl();
      }
    });

    return () => {
      clearTimeout(initialRefresh);
      clearInterval(refreshTimer);
      appStateSubscription.remove();
    };
  }, [avatarPath, refreshAvatarUrl]);

  const confirmSignOut = () =>
    Alert.alert('Sign out of TaskZA?', 'You will need to sign in again to see your tasks.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          logout().catch((logoutError) =>
            Alert.alert('Could not sign out', logoutError instanceof Error ? logoutError.message : 'Please try again.')
          );
        },
      },
    ]);

  const displayName = profile?.full_name || authProfile?.fullName || user?.email?.split('@')[0] || 'Your account';
  const initial = displayName.trim().charAt(0).toUpperCase() || '?';
  const roleLabel = role === 'tasker' ? 'Tasker' : role === 'customer' ? 'Customer' : 'Account';
  const completedFields = COMPLETION_FIELDS.filter(({ column }) => Boolean(profile?.[column]?.trim())).length;
  const completionPercent = Math.round((completedFields / COMPLETION_FIELDS.length) * 100);
  const approvalLabel = isApproved ? 'Approved' : displayStatus(approvalStatus);
  const verificationLabel = displayStatus(profile?.verification_status ?? null);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="Profile" subtitle="Your account and personal details." />

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.content}
        refreshControl={
          user ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void loadProfile(true)}
              tintColor={palette.emeraldDark}
              colors={[palette.emeraldDark]}
            />
          ) : undefined
        }
      >
        {authLoading || (user && loadingProfile) ? (
          <View style={styles.loading}>
            <ActivityIndicator color={palette.emeraldDark} />
            <Text style={styles.loadingText}>Loading your profile...</Text>
          </View>
        ) : user ? (
          <>
            {error ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorText}>We couldn&apos;t load your profile: {error}</Text>
                <Pressable onPress={() => void loadProfile()} accessibilityRole="button">
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.card}>
              <View style={styles.avatar}>
                {avatarUrl ? (
                  // eslint-disable-next-line jsx-a11y/alt-text
                  <Image
                    accessibilityLabel="Profile photo"
                    source={{ uri: avatarUrl }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <Text style={styles.avatarText}>{initial}</Text>
                )}
              </View>
              {avatarError ? <Text style={styles.avatarError}>{avatarError}</Text> : null}
              <Text style={styles.cardTitle}>{displayName}</Text>
              <Text style={styles.email}>{profile?.email || authProfile?.email || user.email}</Text>

              <View style={styles.badges}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{roleLabel}</Text>
                </View>
                {role === 'tasker' ? (
                  <View style={[styles.badge, isApproved ? styles.badgeGood : styles.badgeWait]}>
                    <Text style={[styles.badgeText, !isApproved && styles.badgeWaitText]}>{approvalLabel}</Text>
                  </View>
                ) : null}
              </View>
              {role === 'tasker' ? (
                <Text style={styles.readOnlyStatus}>Verification: {verificationLabel}</Text>
              ) : null}

              <View style={styles.buttonSpacer} />
              <PrimaryButton label="Edit profile" onPress={() => router.push('/edit-profile')} />
              <View style={styles.buttonSpacerSmall} />
              <SecondaryButton label="Sign out" onPress={confirmSignOut} />
            </View>

            {profile ? (
              <>
                <View style={styles.card}>
                  <View style={styles.completionHeading}>
                    <Text style={styles.sectionTitle}>Profile completion</Text>
                    <Text style={styles.percent}>{completionPercent}%</Text>
                  </View>
                  <View
                    accessibilityRole="progressbar"
                    accessibilityValue={{ min: 0, max: 100, now: completionPercent }}
                    style={styles.progressTrack}
                  >
                    <View style={[styles.progressFill, { width: `${completionPercent}%` }]} />
                  </View>
                  {completedFields === COMPLETION_FIELDS.length ? (
                    <Text style={styles.completeMessage}>Your profile is complete. Nice work.</Text>
                  ) : (
                    <View style={styles.checklist}>
                      {COMPLETION_FIELDS.filter(({ column }) => !profile[column]?.trim()).map((field) => (
                        <Pressable
                          key={field.key}
                          accessibilityRole="button"
                          onPress={() => router.push({
                            pathname: '/edit-profile',
                            params: { field: field.key },
                          })}
                          style={styles.checklistItem}
                        >
                          <View style={styles.emptyCircle} />
                          <Text style={styles.checklistText}>{field.label}</Text>
                          <Text style={styles.chevron}>›</Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>About</Text>
                  <Text style={styles.detailLabel}>Phone</Text>
                  <Text style={styles.detailValue}>{profile.phone || 'Not added yet'}</Text>
                  <Text style={styles.detailLabel}>Location</Text>
                  <Text style={styles.detailValue}>
                    {[profile.suburb, profile.city].filter(Boolean).join(', ') || 'Not added yet'}
                  </Text>
                  <Text style={styles.detailLabel}>Bio</Text>
                  <Text style={styles.detailValue}>{profile.bio || 'Not added yet'}</Text>
                </View>
              </>
            ) : null}
          </>
        ) : (
          <View style={styles.card}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>?</Text>
            </View>
            <Text style={styles.cardTitle}>You&apos;re browsing as a guest</Text>
            <Text style={styles.cardText}>
              Sign in to manage your profile, book tasks and follow their progress.
            </Text>
            <View style={styles.buttonSpacer} />
            <PrimaryButton label="Sign in" onPress={() => router.push('/sign-in')} />
            <View style={styles.buttonSpacerSmall} />
            <SecondaryButton label="Create an account" onPress={() => router.push('/sign-up')} />
          </View>
        )}

        <Text style={styles.footer}>TaskZA · Your errands. Handled.{'\n'}Version {version}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: palette.navy },
  body: { flex: 1, backgroundColor: palette.background },
  content: { paddingBottom: 40 },
  loading: { alignItems: 'center', gap: 10, marginTop: 60 },
  loadingText: { color: palette.secondary, fontSize: 13 },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 14,
  },
  errorText: { color: '#B91C1C', fontSize: 13, lineHeight: 19 },
  retryText: { color: palette.navy, fontSize: 13, fontWeight: '800', marginTop: 8 },
  card: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 18,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 20,
  },
  avatar: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: palette.navy,
    borderColor: palette.emerald,
    borderRadius: 48,
    borderWidth: 3,
    height: 96,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 96,
  },
  avatarImage: { height: '100%', width: '100%' },
  avatarText: { color: palette.emerald, fontSize: 36, fontWeight: '800' },
  avatarError: { color: palette.danger, fontSize: 11, marginTop: 7, textAlign: 'center' },
  cardTitle: { color: palette.navy, fontSize: 20, fontWeight: '800', marginTop: 14, textAlign: 'center' },
  email: { color: palette.secondary, fontSize: 13, marginTop: 4, textAlign: 'center' },
  cardText: { color: palette.secondary, fontSize: 13, lineHeight: 20, marginTop: 8, textAlign: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 14 },
  badge: { backgroundColor: palette.navy, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  badgeGood: { backgroundColor: palette.emeraldDark },
  badgeWait: { backgroundColor: '#FEF3C7' },
  badgeText: { color: palette.white, fontSize: 12, fontWeight: '800' },
  badgeWaitText: { color: '#854D0E' },
  readOnlyStatus: { color: palette.secondary, fontSize: 11, marginTop: 8, textAlign: 'center' },
  buttonSpacer: { height: 20 },
  buttonSpacerSmall: { height: 10 },
  completionHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  sectionTitle: { color: palette.navy, fontSize: 17, fontWeight: '800' },
  percent: { color: palette.navy, fontSize: 18, fontWeight: '800' },
  progressTrack: { backgroundColor: '#E2E8F0', borderRadius: 10, height: 9, marginTop: 12, overflow: 'hidden' },
  progressFill: { backgroundColor: palette.emeraldDark, borderRadius: 10, height: '100%' },
  checklist: { marginTop: 12 },
  checklistItem: {
    alignItems: 'center',
    borderBottomColor: '#F1F5F9',
    borderBottomWidth: 1,
    flexDirection: 'row',
    minHeight: 44,
  },
  emptyCircle: { borderColor: '#CBD5E1', borderRadius: 8, borderWidth: 2, height: 16, marginRight: 10, width: 16 },
  checklistText: { color: palette.navy, flex: 1, fontSize: 13, fontWeight: '600' },
  chevron: { color: palette.emeraldDark, fontSize: 24, fontWeight: '700' },
  completeMessage: { color: palette.secondary, fontSize: 13, marginTop: 12 },
  detailLabel: { color: palette.secondary, fontSize: 12, marginTop: 14 },
  detailValue: { color: palette.navy, fontSize: 14, lineHeight: 20, marginTop: 3 },
  footer: { color: palette.muted, fontSize: 11, lineHeight: 17, marginTop: 24, textAlign: 'center' },
});
