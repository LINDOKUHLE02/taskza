import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { palette } from '@/constants/Colors';
import { JobRouteMap } from '@/components/JobRouteMap';
import { useAuth } from '@/contexts/AuthContext';
import { type TaskerPendingJobRow } from '@/hooks/useTaskerJobs';
import { signCustomerPhoto } from '@/lib/customerPhotos';
import { goBackToTaskerHome } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';

type PendingOffer = {
  id: string;
  amount: number;
  expiresAt: string;
  message: string | null;
};

type PendingOfferRow = {
  id: string;
  amount: number | string;
  expires_at: string;
  message: string | null;
};

type CustomerProfileRow = {
  task_id: string;
  customer_name: string | null;
  avatar_path: string | null;
};

type CustomerDetails = {
  name: string;
  avatarUrl: string | null;
};

const OFFER_AMOUNT_ACCESSORY_ID = 'task-offer-amount-accessory';

async function fetchPendingOffer(taskId: string, taskerId: string): Promise<PendingOffer | null> {
  const { data, error } = await supabase
    .from('task_offers')
    .select('id,amount,expires_at,message')
    .eq('task_id', taskId)
    .eq('tasker_id', taskerId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const offer = data as PendingOfferRow;
  return {
    id: offer.id,
    amount: Number(offer.amount),
    expiresAt: offer.expires_at,
    message: offer.message,
  };
}

function friendlyRpcError(message: string): string {
  if (/not_an_approved_tasker|not an approved tasker/i.test(message)) {
    return 'Your tasker account is not approved yet.';
  }
  if (/budget|exceed|maximum amount/i.test(message)) {
    return "Offer exceeds the customer's maximum budget.";
  }
  if (/unavailable|not available|not_pending|not found|does not exist/i.test(message)) {
    return 'Task is unavailable.';
  }
  return message;
}

function formatPrice(value: number | string | null): string | null {
  if (value === null) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return `R ${amount.toLocaleString('en-ZA', { maximumFractionDigits: 2 })}`;
}

function formatExpiry(value: string): string {
  const expiry = new Date(value);
  if (Number.isNaN(expiry.getTime())) return 'Expiry unavailable';
  return expiry.toLocaleString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-ZA');
}

function sanitizeAmount(value: string): string {
  const numeric = value.replace(/[^\d.]/g, '');
  const decimalIndex = numeric.indexOf('.');
  if (decimalIndex < 0) return numeric;
  return `${numeric.slice(0, decimalIndex + 1)}${numeric.slice(decimalIndex + 1).replace(/\./g, '')}`;
}

export default function TaskDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session, role, isApproved, approvalStatus, user } = useAuth();
  const [job, setJob] = useState<TaskerPendingJobRow | null>(null);
  const [customer, setCustomer] = useState<CustomerDetails | null>(null);
  const [pendingOffer, setPendingOffer] = useState<PendingOffer | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [offerAmount, setOfferAmount] = useState('');
  const [offerMessage, setOfferMessage] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const requestId = useRef(0);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  const revealOfferFields = useCallback(() => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }, []);

  const loadJob = useCallback(async () => {
    const currentRequest = ++requestId.current;

    try {
      const { data, error } = await supabase.rpc('get_tasker_pending_tasks_priced');
      if (error) throw new Error(error.message);

      const row = ((data ?? []) as TaskerPendingJobRow[]).find((task) => task.id === id);
      if (!row) {
        if (currentRequest === requestId.current) {
          setLoadError(null);
          setJob(null);
          setCustomer(null);
          setPendingOffer(null);
        }
        return;
      }

      const [offer, profilesResult] = await Promise.all([
        row.pricing_mode === 'negotiable' && user?.id
          ? fetchPendingOffer(row.id, user.id)
          : Promise.resolve(null),
        supabase.rpc('get_task_customer_profiles', { p_task_ids: [row.id] }),
      ]);
      if (profilesResult.error) throw new Error(profilesResult.error.message);
      const customerProfile = ((profilesResult.data ?? []) as CustomerProfileRow[])
        .find((profile) => profile.task_id === row.id);
      const signedPhoto = customerProfile?.avatar_path
        ? await signCustomerPhoto(customerProfile.avatar_path)
        : { url: null, error: null };
      if (signedPhoto.error) {
        console.warn('Could not load the customer profile photo:', signedPhoto.error);
      }

      if (currentRequest !== requestId.current) return;
      setLoadError(null);
      setJob(row);
      setCustomer({
        name: customerProfile?.customer_name?.trim().split(/\s+/)[0] || 'Customer',
        avatarUrl: signedPhoto.url,
      });
      setPendingOffer(offer);
    } catch (error) {
      if (currentRequest === requestId.current) {
        setLoadError(error instanceof Error ? error.message : 'Could not load this job.');
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    const frame = session && role === 'tasker' && isApproved
      ? requestAnimationFrame(() => void loadJob())
      : null;
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      requestId.current += 1;
    };
  }, [isApproved, loadJob, role, session]);

  const acceptJob = useCallback(async () => {
    if (!job) return;
    setSubmitting(true);
    setActionError(null);
    setRefreshMessage(null);

    try {
      const { data, error } = await supabase.rpc('accept_task', { p_task_id: job.id });
      if (error) throw new Error(friendlyRpcError(error.message));
      if (data === 'unavailable') {
        setCompleted(true);
        Alert.alert(
          'Sorry, this job was just taken or is no longer available',
          undefined,
          [{ text: 'Go to Home', onPress: () => router.replace('/(tabs)') }]
        );
        return;
      }
      if (data !== 'accepted') throw new Error('Could not accept this job. Please try again.');

      const acceptedPrice = job.pricing_mode === 'fixed' ? job.offered_price : job.estimated_price;
      setPendingOffer(null);
      setCompleted(true);
      const amount = acceptedPrice === null
        ? 'Price not recorded'
        : Number(acceptedPrice).toLocaleString('en-ZA', { maximumFractionDigits: 2 });
      Alert.alert(
        `Job accepted! Agreed price: R${amount}.`,
        undefined,
        [{
          text: 'Go to my job',
          onPress: () => router.replace({ pathname: '/task/[id]', params: { id: job.id } }),
        }]
      );
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not accept this job.');
    } finally {
      setSubmitting(false);
    }
  }, [job, router]);

  const sendOffer = useCallback(async () => {
    if (!job || !user?.id) return;
    const amount = Number(offerAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setActionError('Enter an offer amount greater than zero.');
      return;
    }
    const estimatedPrice = job.estimated_price === null ? null : Number(job.estimated_price);
    const messageRequired = estimatedPrice === null
      || !Number.isFinite(estimatedPrice)
      || amount !== estimatedPrice;
    const trimmedMessage = offerMessage.trim();
    if (messageRequired && trimmedMessage.length < 10) {
      setActionError('Explain your price in at least 10 characters when it differs from the estimate.');
      return;
    }

    setSubmitting(true);
    setActionError(null);
    setRefreshMessage(null);
    setSuccessMessage(null);

    try {
      const { error } = await supabase.rpc('submit_counteroffer', {
        p_task_id: job.id,
        p_amount: amount,
        p_message: trimmedMessage || null,
      });
      if (error) throw new Error(friendlyRpcError(error.message));

      setSuccessMessage('Offer sent successfully.');
      setCompleted(true);
      try {
        setPendingOffer(await fetchPendingOffer(job.id, user.id));
      } catch {
        setRefreshMessage('Your offer was sent, but its expiry could not be refreshed. Return to opportunities and refresh to see it.');
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not send this offer.');
    } finally {
      setSubmitting(false);
    }
  }, [job, offerAmount, offerMessage, user]);

  const handleSendOffer = () => {
    if (pendingOffer) {
      Alert.alert(
        'Replace pending offer?',
        'Sending a new offer will expire your current pending offer.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Send new offer', onPress: () => void sendOffer() },
        ]
      );
      return;
    }
    void sendOffer();
  };

  const handleBack = () => {
    goBackToTaskerHome({
      canGoBack: () => router.canGoBack(),
      back: () => router.back(),
      replaceHome: () => router.replace('/(tabs)'),
    });
  };

  if (!session) return <Redirect href="/sign-in" />;
  if (role !== 'tasker') return <Redirect href="/" />;

  if (!isApproved) {
    return (
      <SafeAreaView style={s.safeArea} edges={['top']}>
        <BackButton onPress={handleBack} />
        <View style={s.messageCard}>
          <Text style={s.eyebrow}>TASKER ACTIVATION</Text>
          <Text style={s.title}>Your profile needs approval</Text>
          <Text style={s.body}>
            TaskZA must review and approve your tasker profile before you can view or accept jobs.
          </Text>
          {approvalStatus ? (
            <Text style={s.stage}>Application stage: {approvalStatus.replace(/[_-]+/g, ' ')}</Text>
          ) : null}
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={s.safeArea} edges={['top']}>
        <BackButton onPress={handleBack} />
        <View style={s.centerState}>
          <ActivityIndicator color={palette.emeraldDark} />
          <Text style={s.body}>Loading job details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError) {
    return (
      <SafeAreaView style={s.safeArea} edges={['top']}>
        <BackButton onPress={handleBack} />
        <View style={s.messageCard}>
          <Text style={s.title}>Could not load this job</Text>
          <Text style={s.body}>{loadError}</Text>
          <ActionButton
            label="Try again"
            onPress={() => {
              setLoading(true);
              setLoadError(null);
              setJob(null);
              setCustomer(null);
              setPendingOffer(null);
              void loadJob();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!job) {
    return (
      <SafeAreaView style={s.safeArea} edges={['top']}>
        <BackButton onPress={handleBack} />
        <View style={s.messageCard}>
          <Text style={s.title}>This job is no longer available</Text>
          <Text style={s.body}>It may have been accepted by another tasker.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isFixedPrice = job.pricing_mode === 'fixed';
  const price = isFixedPrice ? job.offered_price : job.estimated_price;
  const numericPrice = price === null ? null : Number(price);
  const canAcceptPrice = numericPrice !== null && Number.isFinite(numericPrice) && numericPrice > 0;
  const formattedPrice = canAcceptPrice ? formatPrice(price) : null;
  const validOfferAmount = Number.isFinite(Number(offerAmount)) && Number(offerAmount) > 0;

  return (
    <SafeAreaView style={s.safeArea} edges={['top']}>
      <View style={s.screen}>
        <BackButton onPress={handleBack} />
        <KeyboardAvoidingView
          style={s.scrollArea}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
            <ScrollView
              ref={scrollRef}
              style={s.scrollView}
              contentContainerStyle={s.content}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            >
              <View style={s.hero}>
                <Text style={s.eyebrow}>JOB DETAILS</Text>
                <Text style={[s.title, s.heroTitle]}>{job.title}</Text>
                <Text style={s.category}>{job.category_id.replace(/[-_]/g, ' ')}</Text>
              </View>

              <View style={s.card}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View customer profile"
                  onPress={() => router.push({ pathname: '/customer/[taskId]', params: { taskId: job.id } })}
                  style={s.customerProfile}
                  hitSlop={12}
                >
                  <View style={s.customerAvatar}>
                    {customer?.avatarUrl ? (
                      <Image
                        alt="Customer profile photo"
                        accessibilityLabel="Customer profile photo"
                        source={{ uri: customer.avatarUrl }}
                        resizeMode="cover"
                        style={s.customerAvatarImage}
                      />
                    ) : (
                      <Text style={s.customerAvatarInitial}>
                        {customer?.name.trim().charAt(0).toUpperCase() || '?'}
                      </Text>
                    )}
                  </View>
                  <Text style={s.customerProfileText}>
                    {customer?.name ?? 'Customer'} · View profile
                  </Text>
                </Pressable>
                <Text style={s.sectionTitle}>Pickup</Text>
                <Text selectable style={s.body}>{job.pickup_address?.trim() || 'Not specified'}</Text>
                <Text style={[s.sectionTitle, s.destinationTitle]}>Destination</Text>
                <Text selectable style={s.body}>{job.destination_address?.trim() || 'Not specified'}</Text>
                <JobRouteMap
                  pickupAddress={job.pickup_address}
                  destinationAddress={job.destination_address}
                  locationPermission="not_requested"
                />

                <View style={s.divider} />
                <Text style={s.sectionTitle}>Task details</Text>
                {job.description?.trim() ? <DetailField label="Description" value={job.description.trim()} /> : null}
                {job.preferred_date?.trim() ? <DetailField label="Preferred date" value={job.preferred_date} /> : null}
                {job.preferred_time?.trim() ? <DetailField label="Preferred time" value={job.preferred_time} /> : null}
                {job.urgency?.trim() ? <DetailField label="Urgency" value={job.urgency} /> : null}
                {job.handling?.trim() ? <DetailField label="Handling" value={job.handling} /> : null}
                <Text style={s.posted}>Posted {formatDate(job.created_at) ?? 'Date unavailable'}</Text>
              </View>

              <View style={s.card}>
                <Text style={s.sectionTitle}>{isFixedPrice ? 'Fixed price' : 'Negotiable task'}</Text>
                {formattedPrice ? (
                  <Text style={s.price}>
                    {isFixedPrice ? formattedPrice : `Estimated price: ${formattedPrice}`}
                  </Text>
                ) : (
                  <Text style={s.body}>
                    {isFixedPrice
                      ? 'No fixed price is available for this job.'
                      : 'No estimate is available. You can still send an offer.'}
                  </Text>
                )}

                {!isFixedPrice && pendingOffer ? (
                  <View style={s.pendingOffer}>
                    <Text style={s.pendingTitle}>Your pending offer: {formatPrice(pendingOffer.amount)}</Text>
                    <Text style={s.body}>Expires {formatExpiry(pendingOffer.expiresAt)} (24 hours after submission).</Text>
                    {pendingOffer.message ? <Text style={s.body}>Message: {pendingOffer.message}</Text> : null}
                    <Text style={s.warning}>Sending another offer will expire this pending offer.</Text>
                  </View>
                ) : null}

                {!completed && canAcceptPrice ? (
                  <ActionButton
                    label={submitting ? 'Accepting...' : isFixedPrice ? 'Accept job' : 'Accept estimated price'}
                    onPress={() => void acceptJob()}
                    disabled={submitting}
                  />
                ) : null}

                {!isFixedPrice && !completed ? (
                  <TextInput
                    accessibilityLabel="Your offer amount"
                    placeholder="Your offer amount (R)"
                    placeholderTextColor={palette.muted}
                    value={offerAmount}
                    inputAccessoryViewID={Platform.OS === 'ios' ? OFFER_AMOUNT_ACCESSORY_ID : undefined}
                    onFocus={revealOfferFields}
                    onChangeText={(value) => {
                      setOfferAmount(sanitizeAmount(value));
                      setActionError(null);
                    }}
                    keyboardType="decimal-pad"
                    style={s.input}
                  />
                ) : null}
              </View>

              {!isFixedPrice && !completed ? (
                <View style={s.card}>
                  <Text style={s.sectionTitle}>Why this amount?</Text>
                  <TextInput
                    accessibilityLabel="Why this amount?"
                    multiline
                    maxLength={300}
                    onFocus={revealOfferFields}
                    placeholder="Explain why your price differs from the customer's estimate"
                    placeholderTextColor={palette.muted}
                    value={offerMessage}
                    onChangeText={(value) => {
                      setOfferMessage(value);
                      setActionError(null);
                    }}
                    style={[s.input, s.messageInput]}
                    textAlignVertical="top"
                  />
                  <Text style={s.characterCount}>{offerMessage.length}/300</Text>
                  {!validOfferAmount && offerAmount ? (
                    <Text style={s.validation}>Enter an amount greater than zero.</Text>
                  ) : null}
                  <ActionButton
                    label={submitting ? 'Sending...' : 'Send offer'}
                    onPress={handleSendOffer}
                    disabled={submitting}
                  />
                </View>
              ) : null}

              {actionError ? <Text style={s.error}>{actionError}</Text> : null}
              {successMessage ? <Text style={s.success}>{successMessage}</Text> : null}
              {refreshMessage ? <Text style={s.warning}>{refreshMessage}</Text> : null}
              {completed ? (
                <View style={s.completedCard}>
                  <ActionButton label="Back to available jobs" onPress={handleBack} hitSlop={12} />
                </View>
              ) : null}
            </ScrollView>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
        {Platform.OS === 'ios' ? (
          <InputAccessoryView nativeID={OFFER_AMOUNT_ACCESSORY_ID}>
            <View style={s.inputAccessory}>
              <Pressable
                accessibilityRole="button"
                onPress={Keyboard.dismiss}
                style={s.doneButton}
              >
                <Text style={s.doneButtonText}>Done</Text>
              </Pressable>
            </View>
          </InputAccessoryView>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <Text style={s.detailField}>
      <Text style={s.detailLabel}>{label}: </Text>
      {value}
    </Text>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={s.backButton}
      hitSlop={12}
    >
      <Text style={s.backIcon}>‹</Text>
      <Text style={s.backText}>Back to home</Text>
    </Pressable>
  );
}

function ActionButton({
  label,
  onPress,
  disabled = false,
  hitSlop,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  hitSlop?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[s.button, disabled && s.buttonDisabled]}
      hitSlop={hitSlop}
    >
      <Text style={s.buttonText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  safeArea: { backgroundColor: palette.background, flex: 1 },
  screen: { flex: 1 },
  scrollArea: { flex: 1 },
  scrollView: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: 140 },
  backButton: {
    alignItems: 'center',
    backgroundColor: palette.white,
    borderBottomColor: palette.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 8,
    minHeight: 50,
    minWidth: 44,
    paddingHorizontal: 18,
  },
  customerProfile: { alignItems: 'center', flexDirection: 'row', gap: 10, marginBottom: 16, minHeight: 44 },
  customerAvatar: {
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 44,
  },
  customerAvatarImage: { height: '100%', width: '100%' },
  customerAvatarInitial: { color: palette.navy, fontSize: 18, fontWeight: '800' },
  customerProfileText: { color: palette.navy, fontSize: 12, fontWeight: '800' },
  backIcon: { color: palette.navy, fontSize: 28, lineHeight: 30 },
  backText: { color: palette.navy, fontSize: 13, fontWeight: '800' },
  hero: { backgroundColor: palette.navy, padding: 22, paddingBottom: 25 },
  eyebrow: { color: palette.emerald, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  title: { color: palette.navy, fontSize: 22, fontWeight: '900', marginTop: 9 },
  heroTitle: { color: palette.white },
  category: { color: '#CBD5E1', fontSize: 12, marginTop: 8, textTransform: 'capitalize' },
  card: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 18,
  },
  sectionTitle: { color: palette.navy, fontSize: 15, fontWeight: '800', marginBottom: 9 },
  destinationTitle: { marginTop: 16 },
  body: { color: palette.secondary, fontSize: 13, lineHeight: 20 },
  divider: { backgroundColor: palette.border, height: StyleSheet.hairlineWidth, marginVertical: 18 },
  posted: { color: palette.muted, fontSize: 11, marginTop: 14 },
  detailField: { color: palette.secondary, fontSize: 13, lineHeight: 20, marginTop: 5 },
  detailLabel: { color: palette.navy, fontWeight: '800' },
  price: { color: palette.emeraldDark, fontSize: 19, fontWeight: '900', marginBottom: 12 },
  pendingOffer: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
    borderRadius: 11,
    borderWidth: 1,
    marginBottom: 14,
    padding: 12,
  },
  pendingTitle: { color: palette.navy, fontSize: 13, fontWeight: '800', marginBottom: 5 },
  warning: { color: '#92400E', fontSize: 12, lineHeight: 18, marginTop: 8 },
  input: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 11,
    borderWidth: 1,
    color: palette.text,
    fontSize: 14,
    minHeight: 48,
    paddingHorizontal: 13,
  },
  messageInput: { minHeight: 100, paddingTop: 12 },
  characterCount: { color: palette.muted, fontSize: 11, marginTop: 5, textAlign: 'right' },
  inputAccessory: {
    alignItems: 'flex-end',
    backgroundColor: palette.white,
    borderTopColor: palette.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  doneButton: { paddingHorizontal: 10, paddingVertical: 6 },
  doneButtonText: { color: palette.emeraldDark, fontSize: 14, fontWeight: '800' },
  button: {
    alignItems: 'center',
    backgroundColor: palette.emerald,
    borderRadius: 11,
    justifyContent: 'center',
    marginTop: 13,
    minHeight: 48,
    paddingHorizontal: 18,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: palette.navy, fontSize: 13, fontWeight: '900' },
  validation: { color: '#B45309', fontSize: 11, marginTop: 7 },
  error: { color: '#B91C1C', fontSize: 12, lineHeight: 18, marginTop: 10 },
  success: { color: palette.emeraldDark, fontSize: 13, fontWeight: '800', marginTop: 12 },
  centerState: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  messageCard: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    margin: 20,
    padding: 22,
  },
  completedCard: { marginHorizontal: 16, marginBottom: 12 },
  stage: { color: palette.navy, fontSize: 13, fontWeight: '700', marginTop: 13, textTransform: 'capitalize' },
});
