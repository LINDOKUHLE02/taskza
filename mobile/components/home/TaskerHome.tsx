import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/contexts/AuthContext';
import { palette } from '@/constants/Colors';
import { useTaskerJobs, type TaskerJob } from '@/hooks/useTaskerJobs';
import { useTaskerOffers } from '@/hooks/useTaskerOffers';

const CATEGORIES = [
  { id: 'parcel-pickup', label: 'Parcel Pickup' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'queue-standing', label: 'Queue Standing' },
  { id: 'document-delivery', label: 'Document Delivery' },
  { id: 'car-errands', label: 'Car Errands' },
  { id: 'household-help', label: 'Household Help' },
  { id: 'pharmacy-pickup', label: 'Pharmacy Pickup' },
  { id: 'pet-errands', label: 'Pet Errands' },
  { id: 'custom-tasks', label: 'Custom Tasks' },
];

function categoryName(categoryId: string): string {
  return CATEGORIES.find((category) => category.id === categoryId)?.label
    ?? categoryId.replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatApprovalStatus(status: string): string {
  return status.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatPrice(price: number | null): string {
  if (price === null) return 'Price on request';
  return `R ${price.toLocaleString('en-ZA', { maximumFractionDigits: 2 })}`;
}

function formatDate(value: string | null): string {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Date unavailable';
  return new Date(value).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatExpiry(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Expiry unavailable';
  return date.toLocaleString('en-ZA', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function StatCard({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statHint}>{hint}</Text>
    </View>
  );
}

export default function TaskerHome() {
  const router = useRouter();
  const { isApproved, approvalStatus, user } = useAuth();
  const jobs = useTaskerJobs(user?.id ?? null);
  const offers = useTaskerOffers(user?.id ?? null);
  const hasFocused = useRef(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [maxPrice, setMaxPrice] = useState('');
  const [location, setLocation] = useState('');

  const visibleJobs = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const place = location.trim().toLocaleLowerCase();
    const limit = maxPrice.trim() ? Number(maxPrice) : null;

    return jobs.availableJobs.filter((job) => {
      if (selectedCategory && job.categoryId !== selectedCategory) return false;
      if (limit !== null && Number.isFinite(limit) && (job.price === null || job.price > limit)) return false;

      const searchable = [
        job.title,
        job.description,
        job.customerName,
        job.categoryId,
        categoryName(job.categoryId),
      ].join(' ').toLocaleLowerCase();
      if (query && !searchable.includes(query)) return false;

      const jobLocation = `${job.pickupAddress ?? ''} ${job.destinationAddress ?? ''}`.toLocaleLowerCase();
      if (place && !jobLocation.includes(place)) return false;
      return true;
    });
  }, [jobs.availableJobs, location, maxPrice, search, selectedCategory]);

  const pendingOfferItems = useMemo(
    () => offers.offers.map((offer) => ({
      offer,
      job: jobs.availableJobs.find((job) => job.id === offer.taskId) ?? null,
    })),
    [jobs.availableJobs, offers.offers]
  );

  const openJob = useCallback((jobId: string) => {
    router.push({ pathname: '/job/[id]', params: { id: jobId } });
  }, [router]);

  const openCustomerProfile = useCallback((taskId: string) => {
    router.push({ pathname: '/customer/[taskId]', params: { taskId } });
  }, [router]);

  const refresh = useCallback(async () => {
    await Promise.all([jobs.refresh(), offers.refresh()]);
  }, [jobs.refresh, offers.refresh]);

  useFocusEffect(useCallback(() => {
    if (!hasFocused.current) {
      hasFocused.current = true;
      return;
    }
    if (isApproved) void refresh();
  }, [isApproved, refresh]));

  const retry = () => {
    void refresh();
  };

  if (!isApproved) {
    return (
      <SafeAreaView style={s.activationSafeArea} edges={['top']}>
        <View style={s.activationCard}>
          <Text style={s.eyebrow}>TASKER ACTIVATION</Text>
          <Text style={s.activationTitle}>Your profile needs approval</Text>
          <Text style={s.activationText}>
            TaskZA must review and approve your tasker profile before job opportunities are available.
            Once approved, your marketplace will appear here.
          </Text>
          {approvalStatus ? (
            <Text style={s.activationStatus}>
              Application stage: {formatApprovalStatus(approvalStatus)}
            </Text>
          ) : null}
        </View>
      </SafeAreaView>
    );
  }

  const hasError = Boolean(jobs.error || offers.error);
  const isLoading = jobs.loading || offers.loading;

  return (
    <SafeAreaView style={s.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <FlatList
            style={s.list}
            contentContainerStyle={s.listContent}
            data={visibleJobs}
            keyExtractor={(job) => job.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            refreshControl={
              <RefreshControl
                refreshing={jobs.refreshing || offers.refreshing}
                onRefresh={() => void refresh()}
                tintColor={palette.emeraldDark}
                colors={[palette.emeraldDark]}
              />
            }
            ListHeaderComponent={
              <View>
            <View style={s.hero}>
              <Text style={s.eyebrow}>TASKER WORKSPACE</Text>
              <Text style={s.title}>Find work. Earn more.</Text>
              <Text style={s.sub}>
                Discover opportunities and grow your earnings one task at a time.
              </Text>
            </View>

            <View style={s.statsGrid}>
              <StatCard label="Available jobs" value={jobs.availableJobs.length} hint="Opportunities to explore" />
              <StatCard label="Pending offers" value={offers.count} hint="Waiting for customer" />
              <StatCard label="Active jobs" value={jobs.activeCount} hint="Assigned to you" />
              <StatCard label="Completed" value={jobs.completedCount} hint="Successfully completed" />
            </View>

            <View style={s.offersSection}>
              <Text style={s.section}>Pending offers</Text>
              {jobs.loading || offers.loading ? (
                <Text style={s.offersEmpty}>Loading pending offers...</Text>
              ) : jobs.error || offers.error ? (
                <Text style={s.offersEmpty}>Pending offers could not be loaded.</Text>
              ) : pendingOfferItems.length === 0 ? (
                <Text style={s.offersEmpty}>You have no pending offers.</Text>
              ) : (
                pendingOfferItems.map(({ offer, job }) => (
                  <Pressable
                    key={offer.id}
                    accessibilityRole={job ? 'button' : undefined}
                    disabled={!job}
                    onPress={() => job && openJob(job.id)}
                    style={s.offerCard}
                  >
                    <Text style={s.offerTitle}>{job?.title ?? 'Task no longer available'}</Text>
                    <Text style={s.offerMeta}>Your offer: {formatPrice(offer.amount)}</Text>
                    {offer.message ? <Text style={s.offerMeta}>Message: {offer.message}</Text> : null}
                    <Text style={s.offerMeta}>Expires {formatExpiry(offer.expiresAt)}</Text>
                  </Pressable>
                ))
              )}
            </View>

            <View style={s.filters}>
              <Text style={s.section}>Available opportunities</Text>
              <TextInput
                accessibilityLabel="Search jobs"
                placeholder="Search jobs or customers"
                placeholderTextColor={palette.muted}
                value={search}
                onChangeText={setSearch}
                style={s.input}
                returnKeyType="search"
              />
              <View style={s.filterRow}>
                <TextInput
                  accessibilityLabel="Maximum job price"
                  placeholder="Max price (R)"
                  placeholderTextColor={palette.muted}
                  value={maxPrice}
                  onChangeText={(value) => setMaxPrice(value.replace(/[^\d.]/g, ''))}
                  keyboardType="decimal-pad"
                  style={[s.input, s.halfInput]}
                />
                <TextInput
                  accessibilityLabel="Filter by location"
                  placeholder="Location"
                  placeholderTextColor={palette.muted}
                  value={location}
                  onChangeText={setLocation}
                  style={[s.input, s.halfInput]}
                  returnKeyType="search"
                />
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.categoryList}
                keyboardShouldPersistTaps="handled"
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedCategory === null }}
                  onPress={() => setSelectedCategory(null)}
                  style={[s.categoryChip, selectedCategory === null && s.categoryChipSelected]}
                >
                  <Text style={[s.categoryChipText, selectedCategory === null && s.categoryChipTextSelected]}>
                    All
                  </Text>
                </Pressable>
                {CATEGORIES.map((category) => {
                  const selected = selectedCategory === category.id;
                  return (
                    <Pressable
                      key={category.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setSelectedCategory(selected ? null : category.id)}
                      style={[s.categoryChip, selected && s.categoryChipSelected]}
                    >
                      <Text style={[s.categoryChipText, selected && s.categoryChipTextSelected]}>
                        {category.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {hasError ? (
              <View style={s.errorCard}>
                <Text style={s.errorTitle}>Some information couldn&apos;t be loaded</Text>
                <Text style={s.errorText}>{jobs.error ?? offers.error}</Text>
                <Pressable accessibilityRole="button" onPress={retry} style={s.retryButton}>
                  <Text style={s.retryText}>Try again</Text>
                </Pressable>
              </View>
            ) : null}
            {jobs.avatarError ? (
              <Text style={s.avatarError}>{jobs.avatarError}</Text>
            ) : null}
              </View>
            }
            ListEmptyComponent={
              isLoading ? (
                <View style={s.stateCard}>
                  <ActivityIndicator color={palette.emeraldDark} />
                  <Text style={s.stateText}>Loading jobs...</Text>
                </View>
              ) : hasError ? (
                <View style={s.stateCard}>
                  <Text style={s.stateTitle}>Jobs are temporarily unavailable</Text>
                  <Text style={s.stateText}>Check your connection and try again.</Text>
                </View>
              ) : jobs.availableJobs.length > 0 ? (
                <View style={s.stateCard}>
                  <Text style={s.stateTitle}>No matching jobs</Text>
                  <Text style={s.stateText}>Try changing your search or filters.</Text>
                </View>
              ) : (
                <View style={s.stateCard}>
                  <Text style={s.stateTitle}>No jobs available right now</Text>
                  <Text style={s.stateText}>Pull down to check for new opportunities.</Text>
                </View>
              )
            }
            renderItem={({ item }) => (
              <JobCard
                job={item}
                onViewDetails={() => openJob(item.id)}
                onMakeOffer={() => openJob(item.id)}
                onOpenCustomerProfile={() => openCustomerProfile(item.id)}
              />
            )}
          />
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function JobCard({
  job,
  onViewDetails,
  onMakeOffer,
  onOpenCustomerProfile,
}: {
  job: TaskerJob;
  onViewDetails: () => void;
  onMakeOffer: () => void;
  onOpenCustomerProfile: () => void;
}) {
  const isInstant = job.urgency === 'instant';
  const pickup = job.pickupAddress?.trim() || 'Not specified';
  const destination = job.destinationAddress?.trim() || 'Not specified';

  return (
    <View style={s.card}>
      <View style={s.cardTop}>
        <Text style={s.customer}>{job.customerName}</Text>
        <View style={s.cardRight}>
          <View style={[s.badge, isInstant ? s.instantBadge : s.postedBadge]}>
            <Text style={[s.badgeText, isInstant ? s.instantBadgeText : s.postedBadgeText]}>
              {isInstant ? 'INSTANT' : 'POSTED'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View customer profile and ratings"
            onPress={onOpenCustomerProfile}
            style={s.customerProfileLink}
            hitSlop={12}
          >
            <CustomerAvatar name={job.customerName} uri={job.customerAvatarUrl} />
            <Text
              style={[
                s.customerRating,
                job.customerReviewCount === 0
                  ? s.ratingNone
                  : job.customerAverageRating !== null && job.customerAverageRating >= 4.5
                    ? s.ratingHigh
                    : job.customerAverageRating !== null && job.customerAverageRating >= 3.5
                      ? s.ratingMid
                      : s.ratingLow,
              ]}
            >
              {job.customerReviewCount === 0
                ? 'New customer'
                : `★ ${job.customerAverageRating?.toFixed(1) ?? '—'} (${job.customerReviewCount})`}
            </Text>
          </Pressable>
        </View>
      </View>
      <Text style={s.cardTitle}>{job.title}</Text>
      <View style={s.metaRow}>
        <Text style={s.categoryLabel}>{categoryName(job.categoryId)}</Text>
        <Text style={s.date}>Posted {formatDate(job.createdAt)}</Text>
      </View>
      <Text style={s.cardRoute}><Text style={s.routeLabel}>From: </Text>{pickup}</Text>
      <Text style={s.cardRoute}><Text style={s.routeLabel}>To: </Text>{destination}</Text>
      {job.description ? <Text style={s.description} numberOfLines={3}>{job.description}</Text> : null}
      <Text style={s.price}>{formatPrice(job.price)}</Text>
      <View style={s.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={onViewDetails}
          style={s.secondaryButton}
        >
          <Text style={s.secondaryButtonText}>View details</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onMakeOffer}
          style={s.primaryButton}
        >
          <Text style={s.primaryButtonText}>Make an offer</Text>
        </Pressable>
      </View>
    </View>
  );
}

function CustomerAvatar({ name, uri }: { name: string; uri: string | null }) {
  const [failed, setFailed] = useState(false);
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  return (
    <View style={s.avatar}>
      {uri && !failed ? (
        <Image
          alt={`${name}'s profile photo`}
          accessibilityLabel={`${name}'s profile photo`}
          onError={() => setFailed(true)}
          resizeMode="cover"
          source={{ uri }}
          style={s.avatarImage}
        />
      ) : (
        <Text style={s.avatarInitial}>{initial}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: palette.navy },
  flex: { flex: 1 },
  list: { flex: 1, backgroundColor: palette.background },
  listContent: { flexGrow: 1, paddingBottom: 140 },
  activationSafeArea: { flex: 1, backgroundColor: palette.background, justifyContent: 'center' },
  activationCard: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 18,
    borderWidth: 1,
    margin: 20,
    padding: 22,
  },
  activationTitle: { color: palette.navy, fontSize: 22, fontWeight: '900', marginTop: 10 },
  activationText: { color: palette.secondary, fontSize: 14, lineHeight: 21, marginTop: 8 },
  activationStatus: { color: palette.navy, fontSize: 13, fontWeight: '700', marginTop: 14 },
  hero: { backgroundColor: palette.navy, padding: 22, paddingBottom: 25 },
  eyebrow: { color: palette.emerald, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  title: { color: palette.white, fontSize: 28, fontWeight: '900', marginTop: 8 },
  sub: { color: '#CBD5E1', fontSize: 12, lineHeight: 19, marginTop: 8 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  stat: {
    width: '48%',
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
    padding: 14,
  },
  statLabel: { color: palette.secondary, fontSize: 11, fontWeight: '700' },
  statValue: { color: palette.navy, fontSize: 26, fontWeight: '900', marginTop: 4 },
  statHint: { color: palette.muted, fontSize: 10, marginTop: 2 },
  filters: { paddingHorizontal: 16, paddingTop: 8 },
  offersSection: { paddingHorizontal: 16, paddingTop: 5 },
  offersEmpty: { color: palette.secondary, fontSize: 12, marginBottom: 10 },
  offerCard: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 9,
    padding: 13,
  },
  offerTitle: { color: palette.navy, fontSize: 13, fontWeight: '800' },
  offerMeta: { color: palette.secondary, fontSize: 11, marginTop: 5 },
  avatarError: { color: '#92400E', fontSize: 11, marginHorizontal: 16, marginTop: 8 },
  section: { color: palette.navy, fontSize: 18, fontWeight: '800', marginBottom: 12 },
  input: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 11,
    borderWidth: 1,
    color: palette.text,
    fontSize: 13,
    minHeight: 46,
    paddingHorizontal: 13,
  },
  filterRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  halfInput: { flex: 1, minWidth: 0 },
  categoryList: { gap: 8, paddingVertical: 13 },
  categoryChip: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  categoryChipSelected: { backgroundColor: palette.navy, borderColor: palette.navy },
  categoryChipText: { color: palette.secondary, fontSize: 11, fontWeight: '700' },
  categoryChipTextSelected: { color: palette.white },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderRadius: 13,
    borderWidth: 1,
    marginHorizontal: 16,
    marginBottom: 14,
    padding: 14,
  },
  errorTitle: { color: '#991B1B', fontSize: 13, fontWeight: '800' },
  errorText: { color: '#7F1D1D', fontSize: 12, lineHeight: 18, marginTop: 5 },
  retryButton: { alignSelf: 'flex-start', marginTop: 10, paddingVertical: 5 },
  retryText: { color: '#991B1B', fontSize: 12, fontWeight: '800' },
  stateCard: {
    alignItems: 'center',
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 14,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 4,
    padding: 24,
  },
  stateTitle: { color: palette.navy, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  stateText: { color: palette.secondary, fontSize: 12, lineHeight: 18, marginTop: 8, textAlign: 'center' },
  card: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 15,
    borderWidth: 1,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
  },
  cardTop: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  cardRight: { alignItems: 'center', gap: 8 },
  customerProfileLink: { alignItems: 'center', gap: 3, minWidth: 68, minHeight: 44 },
  customerRating: { fontSize: 10, fontWeight: '800', textAlign: 'center' },
  ratingHigh: { color: '#15803D' },
  ratingMid: { color: '#B45309' },
  ratingLow: { color: '#B91C1C' },
  ratingNone: { color: palette.muted },
  avatar: {
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 44,
  },
  avatarImage: { height: '100%', width: '100%' },
  avatarInitial: { color: palette.navy, fontSize: 18, fontWeight: '800' },
  customer: { color: palette.secondary, fontSize: 12, fontWeight: '700' },
  badge: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 },
  instantBadge: { backgroundColor: '#FEF3C7' },
  postedBadge: { backgroundColor: '#E0F2FE' },
  badgeText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.4 },
  instantBadgeText: { color: '#92400E' },
  postedBadgeText: { color: '#075985' },
  cardTitle: { color: palette.navy, fontSize: 16, fontWeight: '800', marginTop: 9 },
  metaRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 7 },
  categoryLabel: { color: palette.emeraldDark, fontSize: 11, fontWeight: '700' },
  date: { color: palette.muted, fontSize: 10 },
  cardRoute: { color: palette.secondary, fontSize: 12, lineHeight: 18, marginTop: 7 },
  routeLabel: { color: palette.navy, fontWeight: '800' },
  description: { color: palette.secondary, fontSize: 12, lineHeight: 18, marginTop: 7 },
  price: { color: palette.emeraldDark, fontSize: 17, fontWeight: '900', marginTop: 12 },
  actions: { flexDirection: 'row', gap: 9, marginTop: 13 },
  secondaryButton: {
    alignItems: 'center',
    borderColor: palette.navy,
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  secondaryButtonText: { color: palette.navy, fontSize: 11, fontWeight: '800' },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: palette.emerald,
    borderRadius: 10,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  primaryButtonText: { color: palette.navy, fontSize: 11, fontWeight: '800' },
});
