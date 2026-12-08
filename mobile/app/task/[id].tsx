import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Animated,
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';

import { JobRouteMap } from '@/components/JobRouteMap';
import { MapButton } from '@/components/MapButton';
import { palette } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { signCustomerPhoto } from '@/lib/customerPhotos';
import { goBackToTaskerHome } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';

type TaskRow = {
  id: string;
  customer_id: string;
  tasker_id: string;
  title: string;
  category_id: string;
  description: string | null;
  pickup_address: string | null;
  destination_address: string | null;
  status: string;
  agreed_price: number | string | null;
  accepted_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
};

type CustomerNameRow = { task_id: string; customer_name: string | null };
type CustomerPhotoRow = { task_id: string; customer_name: string | null; avatar_path: string | null };
type CustomerRatingRow = { task_id: string; average: number | string | null; review_count: number };

type TaskEvent = {
  id: string;
  task_id: string;
  actor_id: string | null;
  kind: string;
  message: string | null;
  created_at: string;
};

type TaskMessage = {
  id: string;
  task_id: string;
  sender_id: string;
  message: string;
  created_at: string;
};

type CustomerInfo = {
  name: string;
  avatarUrl: string | null;
  average: number | null;
  reviewCount: number;
};

function formatPrice(value: number | string | null): string {
  if (value === null || !Number.isFinite(Number(value))) return 'Price not recorded';
  return `R ${Number(value).toLocaleString('en-ZA', { maximumFractionDigits: 2 })}`;
}

function formatDateTime(value: string | null): string {
  if (!value) return 'Time unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time unavailable';
  return date.toLocaleString('en-ZA', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusLabel(status: string): string {
  if (status === 'in_progress' || status === 'in-progress') return 'In progress';
  return status.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function friendlyTaskError(message: string): string {
  if (/not_an_approved_tasker|not an approved tasker/i.test(message)) {
    return 'Your tasker account is not approved yet.';
  }
  if (/unavailable|not assigned|not found|not accepted|not in_progress|cannot be started/i.test(message)) {
    return 'This job can no longer be updated. Refresh the task to check its current status.';
  }
  if (/already reviewed|already submitted/i.test(message)) {
    return 'You have already rated this customer.';
  }
  if (/network|fetch|offline|connection|timeout/i.test(message)) {
    return "You're offline or the network is unavailable. Reconnect and try again.";
  }
  return message;
}

function averageRating(value: number | string | null | undefined): number | null {
  if (value == null) return null;
  const rating = Number(value);
  return Number.isFinite(rating) ? rating : null;
}

function ratingColor(info: CustomerInfo | null) {
  if (!info || info.reviewCount === 0 || info.average === null) return styles.ratingNone;
  if (info.average >= 4.5) return styles.ratingHigh;
  if (info.average >= 3.5) return styles.ratingMid;
  return styles.ratingLow;
}

function eventTime(value: string): string {
  return formatDateTime(value);
}

export default function TaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session, role, user } = useAuth();
  const [task, setTask] = useState<TaskRow | null>(null);
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const [events, setEvents] = useState<TaskEvent[]>([]);
  const [messages, setMessages] = useState<TaskMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [eventError, setEventError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [incidentInput, setIncidentInput] = useState('');
  const [incidentModalVisible, setIncidentModalVisible] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [sendingIncident, setSendingIncident] = useState(false);
  const [sharingLocation, setSharingLocation] = useState(false);
  const [appIsActive, setAppIsActive] = useState(AppState.currentState === 'active');
  const [locationPermission, setLocationPermission] = useState<'pending' | 'granted' | 'denied' | 'not_requested'>('not_requested');
  const [locationError, setLocationError] = useState<string | null>(null);
  const [lastLocationSentAt, setLastLocationSentAt] = useState<string | null>(null);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const taskRequestId = useRef(0);
  const promptedLocationTaskId = useRef<string | null>(null);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setAppIsActive(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  const loadEvents = useCallback(async () => {
    if (!id) return;
    setEventError(null);
    const { data, error } = await supabase
      .from('task_events')
      .select('id,task_id,actor_id,kind,message,created_at')
      .eq('task_id', id)
      .order('created_at', { ascending: true });
    if (error) {
      setEventError(friendlyTaskError(error.message));
      return;
    }
    setEvents((data ?? []) as TaskEvent[]);
  }, [id]);

  const loadTask = useCallback(async (isRefresh = false) => {
    if (!id || !user?.id) return;
    const request = ++taskRequestId.current;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);
    setUnavailable(false);

    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('id,customer_id,tasker_id,title,category_id,description,pickup_address,destination_address,status,agreed_price,accepted_at,completed_at,cancelled_at')
        .eq('id', id)
        .eq('tasker_id', user.id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) {
        if (request === taskRequestId.current) {
          setTask(null);
          setCustomer(null);
          setUnavailable(true);
        }
        return;
      }

      const row = data as TaskRow;
      const [namesResult, photosResult, ratingsResult, reviewedResult] = await Promise.all([
        supabase.rpc('get_task_customer_names', { p_task_ids: [row.id] }),
        supabase.rpc('get_task_customer_profiles', { p_task_ids: [row.id] }),
        supabase.rpc('get_task_customer_ratings', { p_task_ids: [row.id] }),
        row.status === 'completed'
          ? supabase.rpc('has_reviewed', { p_task_id: row.id })
          : Promise.resolve({ data: false, error: null }),
      ]);
      if (namesResult.error) throw new Error(namesResult.error.message);
      if (photosResult.error) throw new Error(photosResult.error.message);
      if (ratingsResult.error) throw new Error(ratingsResult.error.message);
      if (reviewedResult.error) throw new Error(reviewedResult.error.message);

      const nameRow = ((namesResult.data ?? []) as CustomerNameRow[]).find((item) => item.task_id === row.id);
      const photoRow = ((photosResult.data ?? []) as CustomerPhotoRow[]).find((item) => item.task_id === row.id);
      const ratingRow = ((ratingsResult.data ?? []) as CustomerRatingRow[]).find((item) => item.task_id === row.id);
      const photo = photoRow?.avatar_path ? await signCustomerPhoto(photoRow.avatar_path) : { url: null, error: null };
      if (photo.error) console.warn('Could not sign the customer photo:', photo.error);

      if (request !== taskRequestId.current) return;
      if ((row.status === 'accepted' || row.status === 'in_progress')
        && promptedLocationTaskId.current !== row.id) {
        setLocationPermission('pending');
      }
      setTask(row);
      setCustomer({
        name: nameRow?.customer_name ?? photoRow?.customer_name ?? 'Customer',
        avatarUrl: photo.url,
        average: averageRating(ratingRow?.average),
        reviewCount: Number(ratingRow?.review_count ?? 0),
      });
      setHasReviewed(reviewedResult.data === true);
    } catch (error) {
      if (request === taskRequestId.current) {
        const message = error instanceof Error ? error.message : 'Could not load this job.';
        setLoadError(friendlyTaskError(message));
      }
    } finally {
      if (request === taskRequestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [id, user]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadTask(true), loadEvents()]);
  }, [loadEvents, loadTask]);

  useEffect(() => {
    if (!session || role !== 'tasker' || !user?.id) return;
    const frame = requestAnimationFrame(() => {
      void loadTask();
      void loadEvents();
    });
    return () => {
      cancelAnimationFrame(frame);
      taskRequestId.current += 1;
    };
  }, [loadEvents, loadTask, role, session, user?.id]);

  const taskId = task?.id;
  const taskStatus = task?.status;
  useEffect(() => {
    if (!taskId || !user?.id
      || !(taskStatus === 'in_progress' || taskStatus === 'completed' || taskStatus === 'cancelled')) {
      return;
    }

    let active = true;
    void (async () => {
      try {
        const { data, error } = await supabase
          .from('task_messages')
          .select('id,task_id,sender_id,message,created_at')
          .eq('task_id', taskId)
          .order('created_at', { ascending: true });
        if (!active) return;
        if (error) {
          setChatError(friendlyTaskError(error.message));
          return;
        }
        setChatError(null);
        const loadedMessages = (data ?? []) as TaskMessage[];
        setMessages((current) => {
          const merged = new Map(
            [...loadedMessages, ...current.filter((message) => message.task_id === taskId)]
              .map((message) => [message.id, message] as const)
          );
          return [...merged.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
        });
      } catch (error) {
        if (active) {
          setChatError(error instanceof Error ? friendlyTaskError(error.message) : 'Could not load messages.');
        }
      }
    })();

    const channel = supabase
      .channel(`task-chat:${taskId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'task_messages',
          filter: `task_id=eq.${taskId}`,
        },
        (payload) => {
          const incoming = payload.new as TaskMessage;
          setMessages((current) => current.some((message) => message.id === incoming.id)
            ? current
            : [...current, incoming].sort((a, b) => a.created_at.localeCompare(b.created_at)));
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setChatError('Realtime connection lost. New messages may not appear until you reconnect.');
        }
      });
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [taskId, taskStatus, user?.id]);

  const backToHome = () => {
    goBackToTaskerHome({
      canGoBack: () => router.canGoBack(),
      back: () => router.back(),
      replaceHome: () => router.replace('/(tabs)'),
    });
  };

  const isAccepted = task?.status === 'accepted';
  const isInProgress = task?.status === 'in_progress';
  const isActive = isAccepted || isInProgress;
  const isCompleted = task?.status === 'completed';

  const latestCustomerRequest = [...events].reverse().find(
    (event) => event.kind === 'update_request' && event.actor_id === task?.customer_id
  );
  const latestTaskerMessage = [...messages].reverse().find(
    (message) => message.sender_id === user?.id
  );
  const hasPendingCustomerRequest = Boolean(
    latestCustomerRequest
    && (!latestTaskerMessage
      || new Date(latestCustomerRequest.created_at).getTime() > new Date(latestTaskerMessage.created_at).getTime())
  );

  const startTrip = async () => {
    if (!task) return;
    setBusyAction(true);
    setLoadError(null);
    setNotice(null);
    try {
      const { data, error } = await supabase.rpc('start_task', { p_task_id: task.id });
      if (error) throw new Error(friendlyTaskError(error.message));
      if (data === 'unavailable') {
        throw new Error('This job is no longer available to start.');
      }
      if (data !== 'started') throw new Error('The task could not be started. Please try again.');
      setNotice('Trip started.');
      await refreshAll();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not start this trip.');
    } finally {
      setBusyAction(false);
    }
  };

  const completeTask = async () => {
    if (!task) return;
    setBusyAction(true);
    setLoadError(null);
    setNotice(null);
    try {
      const { data, error } = await supabase.rpc('complete_task', { p_task_id: task.id });
      if (error) throw new Error(friendlyTaskError(error.message));
      if (data === 'unavailable') throw new Error('This job can no longer be marked complete.');
      if (data !== 'completed') throw new Error('The task could not be marked complete. Please try again.');
      setSharingLocation(false);
      setNotice('Task completed.');
      await refreshAll();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not complete this task.');
    } finally {
      setBusyAction(false);
    }
  };

  const confirmComplete = () => Alert.alert(
    'Mark as complete?',
    'Only mark this task complete after the work is finished.',
    [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Mark as complete', onPress: () => void completeTask() },
    ]
  );

  const reportIncident = async (kind: 'issue' | 'emergency') => {
    if (!task) return;
    const message = incidentInput.trim() || 'No details provided.';
    setSendingIncident(true);
    setLoadError(null);
    setNotice(null);
    try {
      const { error } = await supabase.rpc('report_incident', {
        p_task_id: task.id,
        p_kind: kind,
        p_message: message,
      });
      if (error) throw new Error(friendlyTaskError(error.message));
      setIncidentInput('');
      setIncidentModalVisible(false);
      setNotice(kind === 'emergency' ? 'Emergency reported.' : 'Issue reported.');
      await Promise.all([loadEvents(), loadTask(true)]);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not send this report.');
    } finally {
      setSendingIncident(false);
    }
  };

  const confirmIncident = (kind: 'issue' | 'emergency') => {
    const label = kind === 'emergency' ? 'emergency' : 'issue';
    Alert.alert(
      `Report this ${label}?`,
      kind === 'emergency'
        ? 'If anyone is in danger, call emergency services first. This report will be shared with the customer.'
        : 'This report will be shared with the customer and saved to the task.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm report', onPress: () => void reportIncident(kind) },
      ]
    );
  };

  const submitReview = async () => {
    if (!task || reviewRating === 0) return;
    setBusyAction(true);
    setLoadError(null);
    try {
      const { error } = await supabase.rpc('submit_review', {
        p_task_id: task.id,
        p_rating: reviewRating,
        p_comment: reviewComment.trim() || null,
      });
      if (error) throw new Error(friendlyTaskError(error.message));
      setReviewSubmitted(true);
      setNotice('Your rating was submitted.');
      await refreshAll();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not submit your rating.');
    } finally {
      setBusyAction(false);
    }
  };

  const confirmReview = () => Alert.alert(
    'Submit this rating?',
    'Ratings are permanent and cannot be changed after submission.',
    [
      { text: 'Review again', style: 'cancel' },
      { text: 'Submit rating', onPress: () => void submitReview() },
    ]
  );

  const activeLocationTaskId = task && (task.status === 'accepted' || task.status === 'in_progress')
    ? task.id
    : null;

  useEffect(() => {
    if (!activeLocationTaskId || promptedLocationTaskId.current === activeLocationTaskId) return;
    promptedLocationTaskId.current = activeLocationTaskId;
    let active = true;
    const frame = requestAnimationFrame(() => {
      void Location.requestForegroundPermissionsAsync()
        .then((permission) => {
          if (!active) return;
          if (!permission.granted) {
            setLocationPermission('denied');
            setLocationError('Location permission is needed to share your route with the customer.');
            return;
          }
          setLocationPermission('granted');
          setLocationError(null);
          setSharingLocation(true);
        })
        .catch((error: unknown) => {
          if (!active) return;
          setLocationPermission('denied');
          setLocationError(error instanceof Error
            ? error.message
            : 'Could not request location permission.');
        });
    });

    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [activeLocationTaskId]);

  useEffect(() => {
    if (!activeLocationTaskId || locationPermission !== 'denied' || !appIsActive) return;
    void Location.getForegroundPermissionsAsync()
      .then((permission) => {
        if (!permission.granted) return;
        setLocationPermission('granted');
        setLocationError(null);
        setSharingLocation(true);
      })
      .catch((error: unknown) => {
        setLocationError(error instanceof Error
          ? error.message
          : 'Could not check location permission.');
      });
  }, [activeLocationTaskId, appIsActive, locationPermission]);

  useEffect(() => {
    if (!sharingLocation || !appIsActive || !task || !(task.status === 'accepted' || task.status === 'in_progress')) {
      return;
    }
    let active = true;
    let sending = false;
    let subscription: Location.LocationSubscription | null = null;

    void Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 10_000,
        distanceInterval: 25,
      },
      (position) => {
        if (!active || sending) return;
        sending = true;
        void (async () => {
          try {
            const { error } = await supabase.rpc('update_task_location', {
              p_task_id: task.id,
              p_lat: position.coords.latitude,
              p_lng: position.coords.longitude,
              p_heading: position.coords.heading,
              p_accuracy: position.coords.accuracy,
            });
            if (error) throw new Error(error.message);
            if (active) {
              setLastLocationSentAt(new Date().toISOString());
              setLocationError(null);
            }
          } catch (error) {
            if (active) {
              setLocationError(error instanceof Error ? friendlyTaskError(error.message) : 'Could not share your location.');
            }
          } finally {
            sending = false;
          }
        })();
      }
    ).then((watcher) => {
      if (active) subscription = watcher;
      else watcher.remove();
    }).catch((error: unknown) => {
      if (active) {
        setLocationError(error instanceof Error ? friendlyTaskError(error.message) : 'Could not start location sharing.');
        setSharingLocation(false);
      }
    });

    return () => {
      active = false;
      subscription?.remove();
    };
  }, [appIsActive, sharingLocation, task]);

  const callEmergencyServices = async () => {
    try {
      await Linking.openURL('tel:112');
    } catch {
      setLoadError('Your phone could not open the emergency call screen. Please dial 112 directly.');
    }
  };

  if (!session) return <Redirect href="/sign-in" />;
  if (role !== 'tasker') return <Redirect href="/" />;

  if (loading && !task && !unavailable && !loadError) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <BackButton onPress={backToHome} />
        <View style={styles.state}>
          <ActivityIndicator color={palette.emeraldDark} />
          <Text style={styles.stateText}>Loading your job...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (unavailable) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <BackButton onPress={backToHome} />
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>This job isn&apos;t available</Text>
          <Text style={styles.bodyText}>It may have been removed or may belong to a different tasker account.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError && !task) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <BackButton onPress={backToHome} />
        <View style={styles.stateCard}>
          <Text style={styles.errorTitle}>Could not load this job</Text>
          <Text style={styles.bodyText}>{loadError}</Text>
          <PrimaryButton label="Try again" onPress={() => void loadTask()} />
        </View>
      </SafeAreaView>
    );
  }

  if (!task) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <BackButton onPress={backToHome} />
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>This job isn&apos;t available</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.screen}>
        <BackButton onPress={backToHome} />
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
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => void refreshAll()}
                  tintColor={palette.emeraldDark}
                  colors={[palette.emeraldDark]}
                />
              }
            >
              <View style={styles.hero}>
                <View style={styles.heroTop}>
                  <Text style={styles.eyebrow}>MY JOB</Text>
                  <Text style={styles.statusBadge}>{statusLabel(task.status)}</Text>
                </View>
                <Text style={styles.title}>{task.title}</Text>
                <Text style={styles.priceLabel}>Agreed price</Text>
                <Text style={styles.price}>{formatPrice(task.agreed_price)}</Text>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Customer</Text>
                <View style={styles.customerRow}>
                  <View style={styles.customerAvatar}>
                    {customer?.avatarUrl ? (
                      <Image
                        alt="Customer profile photo"
                        accessibilityLabel="Customer profile photo"
                        source={{ uri: customer.avatarUrl }}
                        resizeMode="cover"
                        style={styles.customerAvatarImage}
                      />
                    ) : (
                      <Text style={styles.customerInitial}>
                        {customer?.name.trim().charAt(0).toUpperCase() || '?'}
                      </Text>
                    )}
                  </View>
                  <View style={styles.customerDetails}>
                    <Text style={styles.customerName}>{customer?.name ?? 'Customer'}</Text>
                    <Text style={[styles.customerRating, ratingColor(customer)]}>
                      {customer?.reviewCount
                        ? `★ ${customer.average?.toFixed(1) ?? '—'} (${customer.reviewCount})`
                        : 'New customer'}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Route</Text>
                <Text style={styles.addressLabel}>From</Text>
                <Text selectable style={styles.address}>
                  {task.pickup_address?.trim() || 'Not specified'}
                </Text>
                <MapButton address={task.pickup_address} />
                <Text style={[styles.addressLabel, styles.destinationLabel]}>To</Text>
                <Text selectable style={styles.address}>
                  {task.destination_address?.trim() || 'Not specified'}
                </Text>
                <MapButton address={task.destination_address} />
                <JobRouteMap
                  pickupAddress={task.pickup_address}
                  destinationAddress={task.destination_address}
                  locationPermission={isActive ? locationPermission : 'not_requested'}
                />
                {isActive ? (
                  <>
                    <View style={styles.quickActions}>
                      {task.status !== 'accepted' ? (
                        <QuickAction
                          label={isInProgress ? 'Message customer' : 'View conversation'}
                          symbol="CHAT"
                          onPress={() => router.push({ pathname: '/task/chat/[id]', params: { id: task.id } })}
                        />
                      ) : null}
                      <QuickAction
                        label="Report issue"
                        symbol="!"
                        onPress={() => setIncidentModalVisible(true)}
                      />
                      <QuickAction
                        label="Emergency"
                        symbol="SOS"
                        danger
                        onPress={() => confirmIncident('emergency')}
                      />
                    </View>
                    <Pressable
                      accessibilityRole="link"
                      onPress={() => void callEmergencyServices()}
                      style={styles.callButton}
                    >
                      <Text style={styles.callText}>Call emergency services (112)</Text>
                    </Pressable>
                  </>
                ) : task.status === 'completed' || task.status === 'cancelled' ? (
                  <View style={styles.quickActions}>
                    <QuickAction
                      label="View conversation"
                      symbol="CHAT"
                      onPress={() => router.push({ pathname: '/task/chat/[id]', params: { id: task.id } })}
                    />
                  </View>
                ) : null}
              </View>

              {loadError ? <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text> : null}
              {notice ? <Text accessibilityRole="status" style={styles.success}>{notice}</Text> : null}

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Task status</Text>
                {isAccepted ? (
                  <>
                    <Text style={styles.bodyText}>The task is accepted and ready to start.</Text>
                    <SlideToStart
                      disabled={busyAction}
                      label={busyAction ? 'Starting trip...' : 'Slide to start trip'}
                      onComplete={startTrip}
                    />
                  </>
                ) : null}
                {isInProgress ? (
                  <>
                    <Text style={styles.bodyText}>The task is in progress.</Text>
                    <PrimaryButton
                      label={busyAction ? 'Completing...' : 'Mark as complete'}
                      onPress={confirmComplete}
                      loading={busyAction}
                      disabled={busyAction}
                    />
                  </>
                ) : null}
                {isCompleted ? (
                  <>
                    <Text style={styles.successTitle}>Task completed</Text>
                    {!hasReviewed && !reviewSubmitted ? (
                      <View style={styles.reviewSection}>
                        <Text style={styles.sectionTitle}>Rate the customer</Text>
                        <View style={styles.ratingStars} accessibilityRole="radiogroup">
                          {[1, 2, 3, 4, 5].map((value) => (
                            <Pressable
                              key={value}
                              accessibilityRole="radio"
                              accessibilityState={{ selected: reviewRating === value }}
                              accessibilityLabel={`${value} star${value === 1 ? '' : 's'}`}
                              onPress={() => setReviewRating(value)}
                              style={styles.starButton}
                              hitSlop={6}
                            >
                              <Text style={[styles.star, value <= reviewRating && styles.starSelected]}>★</Text>
                            </Pressable>
                          ))}
                        </View>
                        <TextInput
                          accessibilityLabel="Optional review comment"
                          maxLength={500}
                          multiline
                          onChangeText={setReviewComment}
                          placeholder="Optional comment"
                          placeholderTextColor={palette.muted}
                          style={[styles.input, styles.commentInput]}
                          textAlignVertical="top"
                          value={reviewComment}
                        />
                        <Text style={styles.counter}>{reviewComment.length}/500</Text>
                        {reviewRating === 0 ? <Text style={styles.hint}>Choose a rating from 1 to 5.</Text> : null}
                        <PrimaryButton
                          label={busyAction ? 'Submitting...' : 'Submit rating'}
                          onPress={confirmReview}
                          loading={busyAction}
                          disabled={busyAction || reviewRating === 0}
                        />
                      </View>
                    ) : (
                      <Text style={styles.bodyText}>
                        {hasReviewed || reviewSubmitted ? 'Your rating has been recorded.' : ''}
                      </Text>
                    )}
                  </>
                ) : null}
                {task.status === 'cancelled' ? (
                  <Text style={styles.cancelledNotice}>This task was cancelled.</Text>
                ) : null}
              </View>

              {isActive ? (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Live location</Text>
                  <Text style={styles.bodyText}>
                    {sharingLocation
                      ? 'Your live location is being shared with the customer.'
                      : locationPermission === 'pending'
                        ? 'Waiting for location permission...'
                        : 'Location sharing works while this screen stays open.'}
                  </Text>
                  <Text style={styles.hint}>Your location is shared only for this active job.</Text>
                  {locationError ? (
                    <>
                      <Text style={styles.error}>{locationError}</Text>
                      {locationPermission === 'denied' ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            void Linking.openSettings().catch(() => {
                              setLocationError('Could not open settings. Enable location permission in your phone settings.');
                            });
                          }}
                          style={styles.settingsButton}
                        >
                          <Text style={styles.settingsButtonText}>Open location settings</Text>
                        </Pressable>
                      ) : null}
                    </>
                  ) : null}
                  {lastLocationSentAt ? (
                    <Text style={styles.hint}>Last sent {formatDateTime(lastLocationSentAt)}</Text>
                  ) : null}
                </View>
              ) : null}

              {hasPendingCustomerRequest && latestCustomerRequest ? (
                <View style={styles.requestNotice}>
                  <Text style={styles.requestTitle}>The customer requested an update</Text>
                  <Text style={styles.requestText}>{eventTime(latestCustomerRequest.created_at)}</Text>
                </View>
              ) : null}

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Activity</Text>
                {eventError ? <Text style={styles.error}>{eventError}</Text> : null}
                {chatError ? <Text style={styles.error}>{chatError}</Text> : null}
                {events.length === 0 ? (
                  <Text style={styles.bodyText}>No updates yet.</Text>
                ) : (
                  events.map((event) => (
                    <View key={event.id} style={styles.eventRow}>
                      <View style={styles.eventHeading}>
                        <Text style={styles.eventKind}>{event.kind.replace(/_/g, ' ')}</Text>
                        <Text style={styles.eventTime}>{eventTime(event.created_at)}</Text>
                      </View>
                      {event.message?.trim() ? <Text style={styles.eventMessage}>{event.message}</Text> : null}
                    </View>
                  ))
                )}
              </View>

            </ScrollView>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </View>
      <Modal
        animationType="fade"
        onRequestClose={() => setIncidentModalVisible(false)}
        transparent
        visible={incidentModalVisible}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalRoot}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close issue report"
            onPress={() => setIncidentModalVisible(false)}
            style={styles.modalBackdrop}
          />
          <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
              contentContainerStyle={styles.modalContent}
            >
              <View style={styles.modalCard}>
                <Text style={styles.sectionTitle}>Report an issue</Text>
                <Text style={styles.bodyText}>Describe the problem. This report will be shared with the customer.</Text>
                <TextInput
                  accessibilityLabel="Problem report details"
                  maxLength={500}
                  multiline
                  onChangeText={setIncidentInput}
                  placeholder="Add details (optional)"
                  placeholderTextColor={palette.muted}
                  style={[styles.input, styles.commentInput]}
                  textAlignVertical="top"
                  value={incidentInput}
                />
                <View style={styles.modalActions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setIncidentModalVisible(false)}
                    style={styles.modalCancelButton}
                  >
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </Pressable>
                  <PrimaryButton
                    label={sendingIncident ? 'Sending...' : 'Report issue'}
                    onPress={() => confirmIncident('issue')}
                    disabled={sendingIncident}
                    loading={sendingIncident}
                  />
                </View>
              </View>
            </ScrollView>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.backButton}
      hitSlop={12}
    >
      <Text style={styles.backText}>‹ Back</Text>
    </Pressable>
  );
}

function SlideToStart({
  disabled,
  label,
  onComplete,
}: {
  disabled: boolean;
  label: string;
  onComplete: () => Promise<void> | void;
}) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [translateX] = useState(() => new Animated.Value(0));
  const maxTranslate = Math.max(0, trackWidth - 60);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setTrackWidth(event.nativeEvent.layout.width);
  }, []);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_event, gesture) =>
      !disabled && Math.abs(gesture.dx) > 5 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderMove: (_event, gesture) => {
      translateX.setValue(Math.max(0, Math.min(gesture.dx, maxTranslate)));
    },
    onPanResponderRelease: (_event, gesture) => {
      if (maxTranslate > 0 && gesture.dx >= maxTranslate * 0.85) {
        Animated.timing(translateX, {
          toValue: maxTranslate,
          duration: 120,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) {
            void Promise.resolve(onComplete()).finally(() => {
              Animated.spring(translateX, {
                toValue: 0,
                useNativeDriver: true,
                bounciness: 5,
              }).start();
            });
          }
        });
        return;
      }
      Animated.spring(translateX, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 5,
      }).start();
    },
    onPanResponderTerminate: () => {
      Animated.spring(translateX, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 5,
      }).start();
    },
  }), [disabled, maxTranslate, onComplete, translateX]);

  return (
    <View onLayout={onLayout} style={[styles.slideTrack, disabled && styles.buttonDisabled]}>
      <Text pointerEvents="none" style={styles.slideLabel}>{label}</Text>
      <Animated.View
        {...responder.panHandlers}
        accessible
        accessibilityActions={[{ name: 'activate', label: 'Start trip' }]}
        accessibilityLabel="Slide right to start trip"
        accessibilityRole="adjustable"
        accessibilityState={{ disabled }}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'activate' && !disabled) onComplete();
        }}
        style={[styles.slideThumb, { transform: [{ translateX }] }]}
      >
        <Text style={styles.slideThumbText}>›</Text>
      </Animated.View>
    </View>
  );
}

function QuickAction({
  label,
  symbol,
  onPress,
  danger = false,
}: {
  label: string;
  symbol: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.quickAction, danger && styles.quickActionDanger]}
    >
      <Text style={[styles.quickActionSymbol, danger && styles.quickActionDangerText]}>{symbol}</Text>
      <Text style={[styles.quickActionLabel, danger && styles.quickActionDangerText]}>{label}</Text>
    </Pressable>
  );
}

function PrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      accessibilityState={{ disabled, busy: loading }}
      style={[styles.primaryButton, disabled && styles.buttonDisabled]}
    >
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: palette.background, flex: 1 },
  screen: { flex: 1 },
  flex: { flex: 1 },
  body: { backgroundColor: palette.background, flex: 1 },
  content: { paddingBottom: 180 },
  backButton: { backgroundColor: palette.white, justifyContent: 'center', minHeight: 44, minWidth: 44, paddingHorizontal: 16 },
  backText: { color: palette.navy, fontSize: 14, fontWeight: '800' },
  hero: { backgroundColor: palette.navy, padding: 20 },
  heroTop: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  eyebrow: { color: palette.emerald, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  title: { color: palette.white, fontSize: 24, fontWeight: '900', marginTop: 10 },
  statusBadge: {
    backgroundColor: '#E0F2FE',
    borderRadius: 18,
    color: '#075985',
    fontSize: 10,
    fontWeight: '900',
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 6,
    textTransform: 'uppercase',
  },
  priceLabel: { color: '#CBD5E1', fontSize: 11, fontWeight: '700', marginTop: 14, textTransform: 'uppercase' },
  price: { color: palette.emerald, fontSize: 22, fontWeight: '900', marginTop: 3 },
  card: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 15,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 14,
    padding: 16,
  },
  sectionTitle: { color: palette.navy, fontSize: 15, fontWeight: '900' },
  bodyText: { color: palette.secondary, fontSize: 13, lineHeight: 20, marginTop: 8 },
  customerRow: { alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 12 },
  customerAvatar: {
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    borderRadius: 25,
    height: 50,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 50,
  },
  customerAvatarImage: { height: '100%', width: '100%' },
  customerInitial: { color: palette.navy, fontSize: 20, fontWeight: '800' },
  customerDetails: { flex: 1 },
  customerName: { color: palette.navy, fontSize: 14, fontWeight: '800' },
  customerRating: { fontSize: 11, fontWeight: '800', marginTop: 4 },
  ratingHigh: { color: '#15803D' },
  ratingMid: { color: '#B45309' },
  ratingLow: { color: '#B91C1C' },
  ratingNone: { color: palette.muted },
  addressLabel: { color: palette.navy, fontSize: 12, fontWeight: '900', marginTop: 12 },
  destinationLabel: { marginTop: 16 },
  address: { color: palette.secondary, fontSize: 13, lineHeight: 20, marginTop: 4 },
  state: { alignItems: 'center', flex: 1, gap: 10, justifyContent: 'center' },
  stateCard: {
    alignItems: 'center',
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 15,
    borderWidth: 1,
    margin: 20,
    padding: 22,
  },
  stateTitle: { color: palette.navy, fontSize: 18, fontWeight: '900', textAlign: 'center' },
  stateText: { color: palette.secondary, fontSize: 13 },
  errorTitle: { color: '#B91C1C', fontSize: 16, fontWeight: '900' },
  error: { color: '#B91C1C', fontSize: 12, lineHeight: 18, marginTop: 10 },
  success: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderRadius: 10,
    borderWidth: 1,
    color: '#065F46',
    fontSize: 13,
    fontWeight: '800',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
  },
  successTitle: { color: palette.emeraldDark, fontSize: 16, fontWeight: '900', marginTop: 12 },
  cancelledNotice: { color: '#92400E', fontSize: 13, fontWeight: '800', marginTop: 12 },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: palette.emerald,
    borderRadius: 11,
    justifyContent: 'center',
    marginTop: 13,
    minHeight: 50,
    paddingHorizontal: 18,
  },
  buttonDisabled: { opacity: 0.55 },
  primaryButtonText: { color: palette.navy, fontSize: 14, fontWeight: '900' },
  slideTrack: {
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    borderRadius: 16,
    height: 60,
    justifyContent: 'center',
    marginTop: 14,
    overflow: 'hidden',
  },
  slideLabel: { color: palette.navy, fontSize: 13, fontWeight: '900' },
  slideThumb: {
    alignItems: 'center',
    backgroundColor: palette.emerald,
    borderRadius: 13,
    height: 52,
    justifyContent: 'center',
    left: 4,
    position: 'absolute',
    top: 4,
    width: 52,
  },
  slideThumbText: { color: palette.navy, fontSize: 30, fontWeight: '800', lineHeight: 34 },
  quickActions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  quickAction: {
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 82,
    paddingHorizontal: 5,
    paddingVertical: 9,
  },
  quickActionDanger: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  quickActionSymbol: {
    alignItems: 'center',
    color: palette.navy,
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
  },
  quickActionLabel: { color: palette.navy, fontSize: 10, fontWeight: '800', marginTop: 6, textAlign: 'center' },
  quickActionDangerText: { color: '#B91C1C' },
  reviewSection: { borderTopColor: palette.border, borderTopWidth: 1, marginTop: 16, paddingTop: 14 },
  ratingStars: { flexDirection: 'row', gap: 8, marginTop: 10 },
  starButton: { minHeight: 44, minWidth: 40 },
  star: { color: '#CBD5E1', fontSize: 32 },
  starSelected: { color: '#F59E0B' },
  input: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 10,
    borderWidth: 1,
    color: palette.text,
    fontSize: 13,
    marginTop: 10,
    padding: 12,
  },
  commentInput: { minHeight: 82 },
  counter: { color: palette.muted, fontSize: 10, marginTop: 4, textAlign: 'right' },
  hint: { color: palette.muted, fontSize: 11, lineHeight: 16, marginTop: 6 },
  settingsButton: { alignSelf: 'flex-start', marginTop: 10, minHeight: 44, justifyContent: 'center' },
  settingsButtonText: { color: palette.navy, fontSize: 12, fontWeight: '900', textDecorationLine: 'underline' },
  requestNotice: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 14,
    padding: 13,
  },
  requestTitle: { color: '#92400E', fontSize: 13, fontWeight: '900' },
  requestText: { color: '#92400E', fontSize: 11, marginTop: 4 },
  callButton: { alignSelf: 'flex-start', marginTop: 12, minHeight: 44, justifyContent: 'center' },
  callText: { color: '#B91C1C', fontSize: 12, fontWeight: '900', textDecorationLine: 'underline' },
  modalRoot: { flex: 1, justifyContent: 'center', padding: 20 },
  modalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15, 23, 42, 0.55)' },
  modalContent: { flexGrow: 1, justifyContent: 'center', paddingBottom: 120 },
  modalCard: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  modalActions: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'flex-end', marginTop: 8 },
  modalCancelButton: { justifyContent: 'center', minHeight: 48, paddingHorizontal: 10 },
  modalCancelText: { color: palette.secondary, fontSize: 13, fontWeight: '800' },
  eventRow: { borderBottomColor: palette.border, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
  eventHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  eventKind: { color: palette.navy, fontSize: 12, fontWeight: '800', textTransform: 'capitalize' },
  eventTime: { color: palette.muted, fontSize: 10 },
  eventMessage: { color: palette.secondary, fontSize: 12, lineHeight: 18, marginTop: 4 },
});
