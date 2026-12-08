import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/FormControls';
import { palette } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { goBackToTaskerHome } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';

const PHONE_ACCESSORY_ID = 'edit-profile-phone-done';
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const AVATAR_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

type ProfileRow = {
  full_name: string;
  phone: string | null;
  suburb: string | null;
  city: string | null;
  bio: string | null;
  avatar_path: string | null;
};

type FormValues = {
  full_name: string;
  phone: string;
  suburb: string;
  city: string;
  bio: string;
};

type Notice = { type: 'success' | 'error'; text: string } | null;

const EMPTY_FORM: FormValues = {
  full_name: '',
  phone: '',
  suburb: '',
  city: '',
  bio: '',
};

function formFromProfile(profile: ProfileRow): FormValues {
  return {
    full_name: profile.full_name ?? '',
    phone: profile.phone ?? '',
    suburb: profile.suburb ?? '',
    city: profile.city ?? '',
    bio: profile.bio ?? '',
  };
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Please try again.';
}

export default function EditProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ field?: string }>();
  const { user, loading: authLoading, refetch } = useAuth();
  const targetField = Array.isArray(params.field) ? params.field[0] : params.field;
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [form, setForm] = useState<FormValues>(EMPTY_FORM);
  const [savedForm, setSavedForm] = useState<FormValues>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [photoPreviewUri, setPhotoPreviewUri] = useState<string | null>(null);
  const [orphanedPhotoPath, setOrphanedPhotoPath] = useState<string | null>(null);
  const requestId = useRef(0);
  const seeded = useRef(false);
  const avatarExpiresAt = useRef(0);

  const isDirty = JSON.stringify(form) !== JSON.stringify(savedForm);
  const busy = saving || photoBusy;

  usePreventRemove(isDirty || busy, ({ repeat }) => {
    if (busy) {
      Alert.alert('Please wait', 'Your profile update is still in progress.');
      return;
    }
    Alert.alert('Discard unsaved changes?', 'Your profile edits have not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setForm(savedForm);
          repeat();
        },
      },
    ]);
  });

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      router.replace('/sign-in');
      return;
    }

    let active = true;
    const request = ++requestId.current;

    const loadProfile = async () => {
      try {
        const { data, error: queryError } = await supabase
          .from('profiles')
          .select('full_name,phone,suburb,city,bio,avatar_path')
          .eq('id', user.id)
          .maybeSingle();
        if (queryError) throw new Error(queryError.message);
        if (!data) throw new Error('Your saved profile could not be found.');
        if (!active || request !== requestId.current) return;
        const row = data as ProfileRow;
        setProfile(row);
        if (!seeded.current) {
          const initialForm = formFromProfile(row);
          setForm(initialForm);
          setSavedForm(initialForm);
          seeded.current = true;
        }
      } catch (loadError) {
        if (active && request === requestId.current) {
          setNotice({ type: 'error', text: `We couldn’t load your profile: ${errorText(loadError)}` });
        }
      } finally {
        if (active && request === requestId.current) setLoading(false);
      }
    };

    void loadProfile();
    return () => {
      active = false;
      requestId.current += 1;
    };
  }, [authLoading, router, user?.id]);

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
      setAvatarError('The saved profile photo could not be loaded.');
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

  const saveProfile = async () => {
    if (!user?.id || !profile || busy) return;
    setNotice(null);
    const fullName = form.full_name.trim();
    const phone = form.phone.trim();
    if (!fullName) {
      setNotice({ type: 'error', text: 'Please enter your full name.' });
      return;
    }
    if (phone && !/^(\+27|0)[0-9\s-]{8,12}$/.test(phone)) {
      setNotice({
        type: 'error',
        text: 'Enter a South African phone number, for example 082 123 4567.',
      });
      return;
    }

    const nextForm: FormValues = {
      full_name: fullName,
      phone,
      suburb: form.suburb.trim(),
      city: form.city.trim(),
      bio: form.bio.trim(),
    };
    setSaving(true);
    try {
      const { data, error: updateError } = await supabase
        .from('profiles')
        .update({
          full_name: nextForm.full_name,
          phone: nextForm.phone || null,
          suburb: nextForm.suburb || null,
          city: nextForm.city || null,
          bio: nextForm.bio || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id)
        .select('id')
        .maybeSingle();
      if (updateError) throw new Error(updateError.message);
      if (!data) throw new Error('No profile row was updated. Please reload and try again.');

      setProfile((current) => current ? { ...current, ...nextForm } : current);
      setForm(nextForm);
      setSavedForm(nextForm);
      await refetch();
      setNotice({ type: 'success', text: 'Your profile has been saved.' });
    } catch (saveError) {
      setNotice({ type: 'error', text: `We couldn’t save your profile: ${errorText(saveError)}` });
    } finally {
      setSaving(false);
    }
  };

  const uploadPhoto = async (asset: ImagePicker.ImagePickerAsset) => {
    if (!user?.id || !profile) throw new Error('Your profile is not ready yet.');
    const mimeType = asset.mimeType?.toLowerCase() || 'image/jpeg';
    const extension = AVATAR_TYPES[mimeType];
    if (!extension) throw new Error('Please choose a JPG, PNG or WebP image.');

    const response = await fetch(asset.uri);
    const imageBytes = await response.arrayBuffer();
    if (imageBytes.byteLength > AVATAR_MAX_BYTES) {
      throw new Error('That photo is larger than 2 MB. Choose a smaller image.');
    }

    const path = `${user.id}/avatar-${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase
      .storage
      .from('profile-photos')
      .upload(path, imageBytes, { contentType: mimeType, upsert: true });
    if (uploadError) throw new Error(uploadError.message);

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ avatar_path: path, updated_at: new Date().toISOString() })
      .eq('id', user.id);
    if (updateError) {
      const { error: cleanupError } = await supabase.storage.from('profile-photos').remove([path]);
      if (cleanupError) setOrphanedPhotoPath(path);
      throw new Error(
        cleanupError
          ? `${updateError.message}. The newly uploaded photo could not be cleaned up: ${cleanupError.message}`
          : updateError.message,
      );
    }

    setProfile({ ...profile, avatar_path: path });
    setPhotoPreviewUri(asset.uri);
    await refetch();
  };

  const choosePhoto = async (source: 'library' | 'camera') => {
    if (photoBusy || !profile) return;
    setPhotoBusy(true);
    setNotice(null);
    try {
      const permission = source === 'library'
        ? await ImagePicker.requestMediaLibraryPermissionsAsync()
        : await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setNotice({
          type: 'error',
          text: source === 'library'
            ? 'Allow photo library access in your device settings to choose a profile photo.'
            : 'Allow camera access in your device settings to take a profile photo.',
        });
        return;
      }

      const result = source === 'library'
        ? await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.7,
            exif: false,
          })
        : await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.7,
            exif: false,
          });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('No image was selected.');
      await uploadPhoto(asset);
      setNotice({ type: 'success', text: 'Photo updated.' });
    } catch (photoError) {
      setNotice({ type: 'error', text: `We couldn’t update your photo: ${errorText(photoError)}` });
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    if (!user?.id || !profile?.avatar_path || photoBusy) return;
    const oldPath = profile.avatar_path;
    setPhotoBusy(true);
    setNotice(null);
    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_path: null, updated_at: new Date().toISOString() })
        .eq('id', user.id);
      if (updateError) throw new Error(updateError.message);

      setProfile({ ...profile, avatar_path: null });
      setAvatarUrl(null);
      setPhotoPreviewUri(null);
      await refetch();

      const { error: deleteError } = await supabase.storage.from('profile-photos').remove([oldPath]);
      if (deleteError) {
        setOrphanedPhotoPath(oldPath);
        setNotice({
          type: 'error',
          text: `Your photo was removed from your profile, but its stored file could not be deleted: ${deleteError.message}`,
        });
        return;
      }
      setOrphanedPhotoPath(null);
      setNotice({ type: 'success', text: 'Photo removed.' });
    } catch (photoError) {
      setNotice({ type: 'error', text: `We couldn’t remove your photo: ${errorText(photoError)}` });
    } finally {
      setPhotoBusy(false);
    }
  };

  const retryPhotoDeletion = async () => {
    if (!orphanedPhotoPath || photoBusy) return;
    setPhotoBusy(true);
    setNotice(null);
    try {
      const { error: deleteError } = await supabase
        .storage
        .from('profile-photos')
        .remove([orphanedPhotoPath]);
      if (deleteError) throw new Error(deleteError.message);
      setOrphanedPhotoPath(null);
      setNotice({ type: 'success', text: 'The stored photo file was deleted.' });
    } catch (deleteError) {
      setNotice({ type: 'error', text: `We couldn’t delete the stored photo: ${errorText(deleteError)}` });
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleBack = () => {
    goBackToTaskerHome({
      canGoBack: () => router.canGoBack(),
      back: () => router.back(),
      replaceHome: () => router.replace('/(tabs)'),
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          >
            <View style={styles.header}>
              <Pressable
                onPress={handleBack}
                accessibilityRole="button"
                hitSlop={12}
                style={styles.backButton}
              >
                <Text style={styles.back}>‹ Profile</Text>
              </Pressable>
              <Text style={styles.title}>Edit profile</Text>
              <Text style={styles.subtitle}>Update your personal details and photo.</Text>
            </View>

            {notice ? (
              <View
                accessibilityRole={notice.type === 'error' ? 'alert' : 'summary'}
                style={[styles.notice, notice.type === 'error' ? styles.noticeError : styles.noticeSuccess]}
              >
                <Text style={notice.type === 'error' ? styles.noticeErrorText : styles.noticeSuccessText}>
                  {notice.text}
                </Text>
                {orphanedPhotoPath ? (
                  <Pressable
                    disabled={photoBusy}
                    onPress={() => void retryPhotoDeletion()}
                    style={styles.retryDelete}
                  >
                    <Text style={styles.retryDeleteText}>Retry deleting the stored photo</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {loading ? (
              <View style={styles.loading}>
                <ActivityIndicator color={palette.emeraldDark} />
                <Text style={styles.loadingText}>Loading your saved details...</Text>
              </View>
            ) : profile ? (
              <>
                <View style={styles.photoCard}>
                  <Text style={styles.sectionTitle}>Profile photo</Text>
                  <View style={styles.photoRow}>
                    <View style={styles.avatar}>
                      {photoPreviewUri || avatarUrl ? (
                        // eslint-disable-next-line jsx-a11y/alt-text
                        <Image
                          accessibilityLabel="Profile photo"
                          source={{ uri: photoPreviewUri ?? avatarUrl ?? undefined }}
                          style={styles.avatarImage}
                        />
                      ) : (
                        <Text style={styles.avatarText}>
                          {form.full_name.trim().charAt(0).toUpperCase() || '?'}
                        </Text>
                      )}
                    </View>
                    <View style={styles.photoActions}>
                      <Pressable
                        disabled={photoBusy}
                        onPress={() => void choosePhoto('library')}
                        style={[styles.outlineButton, photoBusy && styles.disabled]}
                      >
                        <Text style={styles.outlineButtonText}>
                          {photoBusy ? 'Working...' : 'Choose from library'}
                        </Text>
                      </Pressable>
                      <Pressable
                        disabled={photoBusy}
                        onPress={() => void choosePhoto('camera')}
                        style={[styles.outlineButton, photoBusy && styles.disabled]}
                      >
                        <Text style={styles.outlineButtonText}>Take a photo</Text>
                      </Pressable>
                      {profile.avatar_path ? (
                        <Pressable
                          disabled={photoBusy}
                          onPress={() => void removePhoto()}
                          style={[styles.removeButton, photoBusy && styles.disabled]}
                        >
                          <Text style={styles.removeButtonText}>Remove photo</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                  <Text style={styles.helpText}>Square crop · JPG, PNG or WebP · up to 2 MB</Text>
                  {avatarError ? <Text style={styles.fieldError}>{avatarError}</Text> : null}
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Full name *</Text>
                  <TextInput
                    accessibilityLabel="Full name"
                    autoComplete="name"
                    autoCapitalize="words"
                    onChangeText={(full_name) => setForm((current) => ({ ...current, full_name }))}
                    placeholder="Your full name"
                    placeholderTextColor={palette.muted}
                    returnKeyType="next"
                    style={styles.input}
                    value={form.full_name}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Phone number</Text>
                  <TextInput
                    accessibilityLabel="Phone number"
                    autoComplete="tel"
                    autoFocus={targetField === 'phone'}
                    inputAccessoryViewID={Platform.OS === 'ios' ? PHONE_ACCESSORY_ID : undefined}
                    keyboardType="phone-pad"
                    onChangeText={(phone) => setForm((current) => ({ ...current, phone }))}
                    placeholder="082 123 4567"
                    placeholderTextColor={palette.muted}
                    style={styles.input}
                    textContentType="telephoneNumber"
                    value={form.phone}
                  />
                  <Text style={styles.helpText}>Use a South African number, for example 082 123 4567.</Text>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Suburb</Text>
                  <TextInput
                    accessibilityLabel="Suburb"
                    autoFocus={targetField === 'suburb'}
                    autoCapitalize="words"
                    onChangeText={(suburb) => setForm((current) => ({ ...current, suburb }))}
                    placeholder="For example Hatfield"
                    placeholderTextColor={palette.muted}
                    returnKeyType="next"
                    style={styles.input}
                    value={form.suburb}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>City</Text>
                  <TextInput
                    accessibilityLabel="City"
                    autoFocus={targetField === 'city'}
                    autoCapitalize="words"
                    onChangeText={(city) => setForm((current) => ({ ...current, city }))}
                    placeholder="Your city or town"
                    placeholderTextColor={palette.muted}
                    returnKeyType="next"
                    style={styles.input}
                    value={form.city}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Bio</Text>
                  <TextInput
                    accessibilityLabel="Bio"
                    autoFocus={targetField === 'bio'}
                    maxLength={300}
                    multiline
                    onChangeText={(bio) => setForm((current) => ({ ...current, bio }))}
                    placeholder="Tell people a little about yourself"
                    placeholderTextColor={palette.muted}
                    style={[styles.input, styles.bioInput]}
                    textAlignVertical="top"
                    value={form.bio}
                  />
                  <Text style={styles.characterCount}>{form.bio.length}/300</Text>
                </View>

                <Text style={styles.unsavedText}>
                  {isDirty ? 'You have unsaved changes.' : 'Your details are up to date.'}
                </Text>
                <PrimaryButton
                  label={saving ? 'Saving...' : 'Save changes'}
                  onPress={() => void saveProfile()}
                  loading={saving}
                  disabled={!isDirty || photoBusy}
                />
              </>
            ) : (
              <View style={styles.errorCard}>
                <Text style={styles.errorTitle}>Profile unavailable</Text>
                <Text style={styles.helpText}>
                  {notice?.text ?? 'We could not load your saved profile.'}
                </Text>
                <Pressable onPress={handleBack} style={styles.outlineButton} hitSlop={12}>
                  <Text style={styles.outlineButtonText}>Back to profile</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>

      {Platform.OS === 'ios' ? (
        <InputAccessoryView nativeID={PHONE_ACCESSORY_ID}>
          <View style={styles.accessory}>
            <Pressable onPress={Keyboard.dismiss} accessibilityRole="button" hitSlop={12}>
              <Text style={styles.accessoryDone}>Done</Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { backgroundColor: palette.navy, flex: 1 },
  body: { backgroundColor: palette.background, flex: 1 },
  content: { paddingBottom: 150 },
  header: { backgroundColor: palette.navy, paddingBottom: 24, paddingHorizontal: 20, paddingTop: 14 },
  backButton: { alignSelf: 'flex-start', justifyContent: 'center', minHeight: 44, minWidth: 44 },
  back: { color: palette.emerald, fontSize: 15, fontWeight: '700' },
  title: { color: palette.white, fontSize: 25, fontWeight: '800', marginTop: 18 },
  subtitle: { color: '#CBD5E1', fontSize: 13, marginTop: 4 },
  notice: { borderRadius: 12, borderWidth: 1, marginHorizontal: 16, marginTop: 16, padding: 13 },
  noticeError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  noticeSuccess: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  noticeErrorText: { color: '#B91C1C', fontSize: 13, lineHeight: 19 },
  noticeSuccessText: { color: '#065F46', fontSize: 13, lineHeight: 19 },
  retryDelete: { alignSelf: 'flex-start', marginTop: 8, paddingVertical: 4 },
  retryDeleteText: { color: palette.navy, fontSize: 12, fontWeight: '800' },
  loading: { alignItems: 'center', gap: 10, marginTop: 48 },
  loadingText: { color: palette.secondary, fontSize: 13 },
  photoCard: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
  },
  sectionTitle: { color: palette.navy, fontSize: 16, fontWeight: '800' },
  photoRow: { alignItems: 'center', flexDirection: 'row', gap: 14, marginTop: 14 },
  avatar: {
    alignItems: 'center',
    backgroundColor: palette.navy,
    borderColor: palette.emerald,
    borderRadius: 42,
    borderWidth: 2,
    height: 84,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 84,
  },
  avatarImage: { height: '100%', width: '100%' },
  avatarText: { color: palette.emerald, fontSize: 30, fontWeight: '800' },
  photoActions: { flex: 1, gap: 8 },
  outlineButton: {
    alignItems: 'center',
    borderColor: palette.navy,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  outlineButtonText: { color: palette.navy, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  removeButton: { alignItems: 'center', paddingVertical: 5 },
  removeButtonText: { color: palette.danger, fontSize: 12, fontWeight: '700' },
  disabled: { opacity: 0.5 },
  helpText: { color: palette.secondary, fontSize: 11, lineHeight: 16, marginTop: 7 },
  fieldError: { color: palette.danger, fontSize: 12, marginTop: 6 },
  field: { marginHorizontal: 16, marginTop: 16 },
  label: { color: palette.navy, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  input: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 11,
    borderWidth: 1,
    color: palette.text,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  bioInput: { minHeight: 110 },
  characterCount: { color: palette.secondary, fontSize: 11, marginTop: 5, textAlign: 'right' },
  unsavedText: { color: palette.secondary, fontSize: 12, marginHorizontal: 18, marginVertical: 12 },
  errorCard: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    margin: 16,
    padding: 18,
  },
  errorTitle: { color: palette.navy, fontSize: 16, fontWeight: '800' },
  accessory: {
    alignItems: 'flex-end',
    backgroundColor: '#F8FAFC',
    borderTopColor: palette.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  accessoryDone: { color: palette.emeraldDark, fontSize: 16, fontWeight: '800' },
});
