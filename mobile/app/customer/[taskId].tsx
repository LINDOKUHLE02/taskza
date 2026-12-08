import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { palette } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { signCustomerPhoto } from '@/lib/customerPhotos';
import { goBackToTaskerHome } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';

type CustomerProfileRow = {
  task_id: string;
  display_name: string | null;
  avatar_path: string | null;
  bio: string | null;
  city: string | null;
  member_since: string | null;
  average: number | string | null;
  review_count: number;
  completed_tasks: number;
};

type CustomerProfile = {
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  city: string | null;
  memberSince: string | null;
  average: number | null;
  reviewCount: number;
  completedTasks: number;
};

type ViewerOrigin = { x: number; y: number; scale: number };

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : 'Could not load this customer profile.';
  if (/network|fetch|offline|connection|timeout/i.test(message)) {
    return "You're offline or the network is unavailable. Reconnect and try again.";
  }
  return message;
}

function formatMemberSince(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });
}

function toAverage(value: number | string | null): number | null {
  if (value === null) return null;
  const average = Number(value);
  return Number.isFinite(average) ? average : null;
}

function formatFileSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function CustomerProfileScreen() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const router = useRouter();
  const { session, role, isApproved } = useAuth();
  const { width, height } = useWindowDimensions();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [viewerVisible, setViewerVisible] = useState(false);
  const [photoSize, setPhotoSize] = useState<{ width: number; height: number } | null>(null);
  const [fileSize, setFileSize] = useState<string | null>(null);
  const [viewerOrigin, setViewerOrigin] = useState<ViewerOrigin>({ x: 0, y: 0, scale: 0.3 });
  const avatarRef = useRef<ComponentRef<typeof View> | null>(null);
  const [viewerProgress] = useState(() => new Animated.Value(0));
  const requestId = useRef(0);

  const loadProfile = useCallback(async () => {
    if (!session || role !== 'tasker' || !isApproved || !taskId) return;
    const currentRequest = ++requestId.current;
    setLoading(true);
    setLoadError(null);
    setNotAvailable(false);
    setProfile(null);
    setPhotoError(false);
    setPhotoSize(null);
    setFileSize(null);

    try {
      const { data, error } = await supabase.rpc('get_task_customer_profile', {
        p_task_id: taskId,
      });
      if (error) throw new Error(error.message);
      const row = ((data ?? []) as CustomerProfileRow[])[0];
      if (!row) {
        if (currentRequest === requestId.current) setNotAvailable(true);
        return;
      }

      const signedPhoto = row.avatar_path
        ? await signCustomerPhoto(row.avatar_path)
        : { url: null, error: null };
      if (currentRequest !== requestId.current) return;
      if (signedPhoto.error) setPhotoError(true);

      const displayName = row.display_name?.trim().split(/\s+/)[0] || 'Customer';
      setProfile({
        displayName,
        avatarUrl: signedPhoto.url,
        bio: row.bio,
        city: row.city,
        memberSince: row.member_since,
        average: toAverage(row.average),
        reviewCount: Number(row.review_count) || 0,
        completedTasks: Number(row.completed_tasks) || 0,
      });
    } catch (error) {
      if (currentRequest === requestId.current) setLoadError(friendlyError(error));
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [isApproved, role, session, taskId]);

  useEffect(() => {
    if (session && role === 'tasker' && isApproved) {
      const frame = requestAnimationFrame(() => void loadProfile());
      return () => {
        cancelAnimationFrame(frame);
        requestId.current += 1;
      };
    }
    return () => {
      requestId.current += 1;
    };
  }, [isApproved, loadProfile, role, session]);

  useEffect(() => {
    if (!profile?.avatarUrl) return;
    let active = true;
    Image.getSize(
      profile.avatarUrl,
      (imageWidth, imageHeight) => {
        if (active) setPhotoSize({ width: imageWidth, height: imageHeight });
      },
      () => {
        if (active) setPhotoSize(null);
      }
    );

    void (async () => {
      try {
        const response = await fetch(profile.avatarUrl!, { method: 'HEAD' });
        const contentLength = response.headers.get('Content-Length');
        const bytes = contentLength ? Number(contentLength) : NaN;
        if (active && Number.isFinite(bytes) && bytes > 0) setFileSize(formatFileSize(bytes));
      } catch {
        if (active) setFileSize(null);
      }
    })();

    return () => {
      active = false;
    };
  }, [profile?.avatarUrl]);

  const handleBack = () => {
    goBackToTaskerHome({
      canGoBack: () => router.canGoBack(),
      back: () => router.back(),
      replaceHome: () => router.replace('/(tabs)'),
    });
  };

  const openPhotoViewer = () => {
    if (!profile?.avatarUrl) return;
    avatarRef.current?.measureInWindow((x, y, photoWidth, photoHeight) => {
      const frameWidth = width - 32;
      const frameHeight = height * 0.76;
      setViewerOrigin({
        x: x + photoWidth / 2 - width / 2,
        y: y + photoHeight / 2 - height / 2,
        scale: Math.min(photoWidth / frameWidth, photoHeight / frameHeight),
      });
      viewerProgress.setValue(0);
      setViewerVisible(true);
      requestAnimationFrame(() => {
        Animated.timing(viewerProgress, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }).start();
      });
    });
  };

  const closePhotoViewer = () => {
    Animated.timing(viewerProgress, {
      toValue: 0,
      duration: 220,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setViewerVisible(false);
    });
  };

  if (!session) return <Redirect href="/sign-in" />;
  if (role !== 'tasker') return <Redirect href="/" />;

  const frameWidth = width - 32;
  const frameHeight = height * 0.76;
  const translateX = viewerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [viewerOrigin.x, 0],
  });
  const translateY = viewerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [viewerOrigin.y, 0],
  });
  const scale = viewerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [viewerOrigin.scale, 1],
  });
  const opacity = viewerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.25, 1],
  });
  const filledStars = profile?.average == null
    ? 0
    : Math.max(0, Math.min(5, Math.round(profile.average)));
  const stars = `${'★'.repeat(filledStars)}${'☆'.repeat(5 - filledStars)}`;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.screen}>
        <Pressable
          accessibilityRole="button"
          onPress={handleBack}
          style={styles.backButton}
          hitSlop={12}
        >
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>

        {loading && isApproved ? (
          <View style={styles.state}>
            <ActivityIndicator color={palette.emeraldDark} />
            <Text style={styles.stateText}>Loading customer profile...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.stateCard}>
            <Text style={styles.errorTitle}>Could not load this profile</Text>
            <Text style={styles.stateText}>{loadError}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadProfile()} style={styles.actionButton}>
              <Text style={styles.actionText}>Try again</Text>
            </Pressable>
          </View>
        ) : notAvailable ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>This customer&apos;s profile is no longer available</Text>
          </View>
        ) : !isApproved ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Your profile needs approval</Text>
            <Text style={styles.stateText}>Customer profiles are available to approved taskers.</Text>
          </View>
        ) : profile ? (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.profileHeader}>
              <Pressable
                accessibilityRole={profile.avatarUrl ? 'button' : undefined}
                accessibilityLabel={profile.avatarUrl ? 'View customer photo' : undefined}
                disabled={!profile.avatarUrl}
                onPress={openPhotoViewer}
              >
                <View ref={avatarRef} collapsable={false} style={styles.avatar}>
                  {profile.avatarUrl ? (
                    <Image
                      alt="Customer profile photo"
                      accessibilityLabel="Customer profile photo"
                      source={{ uri: profile.avatarUrl }}
                      onError={() => {
                        setPhotoError(true);
                        setProfile((current) => current ? { ...current, avatarUrl: null } : current);
                      }}
                      resizeMode="cover"
                      style={styles.avatarImage}
                    />
                  ) : (
                    <Text style={styles.avatarInitial}>
                      {profile.displayName.charAt(0).toUpperCase() || '?'}
                    </Text>
                  )}
                </View>
              </Pressable>
              {photoError ? <Text style={styles.photoError}>Customer photo unavailable.</Text> : null}
              <Text style={styles.name}>{profile.displayName}</Text>
              {profile.reviewCount === 0 ? (
                <Text style={styles.newCustomer}>New customer</Text>
              ) : (
                <View style={styles.rating}>
                  <Text style={styles.stars}>{stars}</Text>
                  <Text style={styles.ratingValue}>
                    {profile.average?.toFixed(1) ?? '—'} ({profile.reviewCount} reviews)
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.stats}>
              <Stat label="Completed tasks" value={String(profile.completedTasks)} />
              <Stat label="Member since" value={formatMemberSince(profile.memberSince)} />
              <Stat label="City" value={profile.city?.trim() || '—'} />
            </View>

            <View style={styles.about}>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.bio}>
                {profile.bio?.trim() || "This customer hasn't added a bio yet."}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace({ pathname: '/job/[id]', params: { id: taskId } })}
              style={styles.actionButton}
              hitSlop={12}
            >
              <Text style={styles.actionText}>Back to job</Text>
            </Pressable>
          </ScrollView>
        ) : null}
      </View>

      <Modal
        visible={viewerVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closePhotoViewer}
      >
        <View style={styles.viewerRoot}>
          <Pressable
            accessibilityLabel="Close photo viewer"
            onPress={closePhotoViewer}
            style={StyleSheet.absoluteFill}
          />
          <Animated.View
            style={[
              styles.viewerFrame,
              {
                width: frameWidth,
                height: frameHeight,
                opacity,
                transform: [{ translateX }, { translateY }, { scale }],
              },
            ]}
          >
            <ScrollView
              contentContainerStyle={styles.viewerImageContent}
              maximumZoomScale={Platform.OS === 'ios' ? 3 : 1}
              minimumZoomScale={1}
              bouncesZoom={Platform.OS === 'ios'}
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
            >
              {profile?.avatarUrl ? (
                <Image
                  alt="Customer profile photo full screen"
                  accessibilityLabel="Customer profile photo full screen"
                  source={{ uri: profile.avatarUrl }}
                  resizeMode="contain"
                  style={styles.viewerImage}
                />
              ) : null}
            </ScrollView>
          </Animated.View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close photo viewer"
            onPress={closePhotoViewer}
            style={styles.viewerClose}
            hitSlop={12}
          >
            <Text style={styles.viewerCloseText}>×</Text>
          </Pressable>
          <Text style={styles.viewerCaption}>
            {photoSize
              ? `${photoSize.width} × ${photoSize.height} px${fileSize ? ` · ${fileSize}` : ''}`
              : 'Image dimensions unavailable'}
          </Text>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={2}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: palette.background, flex: 1 },
  screen: { flex: 1 },
  backButton: { alignItems: 'flex-start', justifyContent: 'center', minHeight: 44, minWidth: 44, paddingHorizontal: 16 },
  backText: { color: palette.navy, fontSize: 14, fontWeight: '800' },
  content: { paddingBottom: 40, paddingHorizontal: 18 },
  state: { alignItems: 'center', flex: 1, gap: 10, justifyContent: 'center' },
  stateCard: {
    alignItems: 'center',
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    margin: 20,
    padding: 22,
  },
  stateTitle: { color: palette.navy, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  errorTitle: { color: '#B91C1C', fontSize: 16, fontWeight: '800', textAlign: 'center' },
  stateText: { color: palette.secondary, fontSize: 13, lineHeight: 20, marginTop: 8, textAlign: 'center' },
  profileHeader: { alignItems: 'center', paddingTop: 14 },
  avatar: {
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    borderRadius: 60,
    height: 120,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 120,
  },
  avatarImage: { height: '100%', width: '100%' },
  avatarInitial: { color: palette.navy, fontSize: 42, fontWeight: '800' },
  photoError: { color: palette.muted, fontSize: 11, marginTop: 6 },
  name: { color: palette.navy, fontSize: 23, fontWeight: '900', marginTop: 14 },
  newCustomer: { color: palette.muted, fontSize: 14, fontWeight: '700', marginTop: 8 },
  rating: { alignItems: 'center', gap: 2, marginTop: 7 },
  stars: { color: '#B45309', fontSize: 20, letterSpacing: 1 },
  ratingValue: { color: palette.secondary, fontSize: 13, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 8, marginTop: 24 },
  stat: {
    alignItems: 'center',
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 78,
    paddingHorizontal: 6,
    paddingVertical: 10,
  },
  statValue: { color: palette.navy, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  statLabel: { color: palette.muted, fontSize: 9, marginTop: 5, textAlign: 'center' },
  about: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 18,
    padding: 16,
  },
  sectionTitle: { color: palette.navy, fontSize: 16, fontWeight: '800' },
  bio: { color: palette.secondary, fontSize: 13, lineHeight: 20, marginTop: 8 },
  actionButton: {
    alignItems: 'center',
    backgroundColor: palette.emerald,
    borderRadius: 11,
    justifyContent: 'center',
    marginTop: 20,
    minHeight: 48,
    paddingHorizontal: 18,
  },
  actionText: { color: palette.navy, fontSize: 13, fontWeight: '900' },
  viewerRoot: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.96)',
    flex: 1,
    justifyContent: 'center',
  },
  viewerFrame: { alignItems: 'center', justifyContent: 'center' },
  viewerImageContent: { alignItems: 'center', flexGrow: 1, justifyContent: 'center' },
  viewerImage: { height: '100%', width: '100%' },
  viewerClose: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
    position: 'absolute',
    right: 12,
    top: 38,
    width: 48,
  },
  viewerCloseText: { color: '#FFFFFF', fontSize: 36, lineHeight: 40 },
  viewerCaption: { bottom: 30, color: '#FFFFFF', fontSize: 12, position: 'absolute' },
});
