import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MapButton } from '@/components/MapButton';
import { EmptyState, ScreenHeader } from '@/components/TaskzaUI';
import { palette } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { useTaskerTasks, type TaskerTask } from '@/hooks/useTaskerTasks';

type Segment = 'active' | 'past';

const SEGMENTS: { id: Segment; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'past', label: 'Past' },
];

function formatPrice(value: number | string | null): string {
  if (value === null || !Number.isFinite(Number(value))) return 'Price not recorded';
  return `R ${Number(value).toLocaleString('en-ZA', { maximumFractionDigits: 2 })}`;
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-ZA');
}

function statusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function ActivityScreen() {
  const authorized = useRequireAuth();
  const router = useRouter();
  const { role, user } = useAuth();
  const [segment, setSegment] = useState<Segment>('active');

  if (!authorized) return null;
  if (role === 'tasker') return <TaskerJobsActivity userId={user?.id ?? null} />;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Activity"
        subtitle="Follow your tasks from booking to completion."
      />

      <ScrollView style={styles.body} contentContainerStyle={styles.content}>
        <View style={styles.segments} accessibilityRole="tablist">
          {SEGMENTS.map((item) => {
            const selected = segment === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setSegment(item.id)}
                style={[styles.segment, selected && styles.segmentSelected]}
              >
                <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {segment === 'active' ? (
          <EmptyState
            symbol={{ ios: 'list.bullet.rectangle.fill', android: 'receipt_long', web: 'receipt_long' }}
            title="No active tasks"
            message="When you book a task, you will follow its progress here, from the tasker accepting it to the moment it is delivered."
            actionLabel="Book a task"
            onAction={() => router.navigate('/')}
          />
        ) : (
          <EmptyState
            symbol={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
            title="No past tasks yet"
            message="Completed and cancelled tasks will be saved here, together with your ratings."
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function TaskerJobsActivity({ userId }: { userId: string | null }) {
  const router = useRouter();
  const tasks = useTaskerTasks(userId);
  const [segment, setSegment] = useState<Segment>('active');

  const visibleTasks = tasks.tasks.filter((task) =>
    segment === 'active'
      ? task.status === 'accepted' || task.status === 'in_progress'
      : task.status === 'completed' || task.status === 'cancelled'
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.screen}>
        <ScreenHeader title="My Jobs" subtitle="Manage your accepted tasks and past work." />
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          refreshControl={
            <RefreshControl
              refreshing={tasks.refreshing}
              onRefresh={() => void tasks.refresh()}
              tintColor={palette.emeraldDark}
              colors={[palette.emeraldDark]}
            />
          }
        >
        <View style={styles.segments} accessibilityRole="tablist">
          {SEGMENTS.map((item) => {
            const selected = segment === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setSegment(item.id)}
                style={[styles.segment, selected && styles.segmentSelected]}
              >
                <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tasks.loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator color={palette.emeraldDark} />
            <Text style={styles.stateText}>Loading your jobs...</Text>
          </View>
        ) : tasks.error ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Could not load your jobs</Text>
            <Text style={styles.stateText}>{tasks.error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void tasks.refresh()} style={styles.retryButton}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : visibleTasks.length === 0 ? (
          <EmptyState
            symbol={{
              ios: segment === 'active' ? 'list.bullet.rectangle.fill' : 'checkmark.circle.fill',
              android: segment === 'active' ? 'receipt_long' : 'check_circle',
              web: segment === 'active' ? 'receipt_long' : 'check_circle',
            }}
            title={segment === 'active' ? 'No active jobs' : 'No past jobs yet'}
            message={
              segment === 'active'
                ? 'Jobs you accept will appear here.'
                : 'Completed and cancelled jobs will appear here.'
            }
          />
        ) : (
          visibleTasks.map((task) => (
            <TaskerTaskCard
              key={task.id}
              task={task}
              onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
            />
          ))
        )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function TaskerTaskCard({
  task,
  onPress,
}: {
  task: TaskerTask;
  onPress: () => void;
}) {
  const taskDate = task.status === 'completed'
    ? formatDate(task.completedAt)
    : task.status === 'cancelled'
      ? formatDate(task.cancelledAt)
      : formatDate(task.acceptedAt);

  return (
    <View style={styles.taskCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View job: ${task.title}`}
        onPress={onPress}
        style={styles.taskCardDetails}
      >
        <View style={styles.taskHeading}>
          <Text style={styles.taskTitle}>{task.title}</Text>
          <Text style={styles.statusBadge}>{statusLabel(task.status)}</Text>
        </View>
        <Text style={styles.customerName}>Customer: {task.customerName}</Text>
        <Text style={styles.taskPrice}>{formatPrice(task.agreedPrice)}</Text>
        <Text style={styles.addressLine}>
          <Text style={styles.addressLabel}>From: </Text>{task.pickupAddress?.trim() || 'Not specified'}
        </Text>
        <Text style={styles.addressLine}>
          <Text style={styles.addressLabel}>To: </Text>{task.destinationAddress?.trim() || 'Not specified'}
        </Text>
        {taskDate ? (
          <Text style={styles.taskDate}>
            {task.status === 'completed'
              ? `Completed ${taskDate}`
              : task.status === 'cancelled'
                ? `Cancelled ${taskDate}`
                : `Accepted ${taskDate}`}
          </Text>
        ) : null}
      </Pressable>
      <MapButton address={task.pickupAddress} />
      <MapButton address={task.destinationAddress} />
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.viewTaskButton}>
        <Text style={styles.viewTaskText}>View job</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: palette.navy },
  screen: { flex: 1 },
  body: { flex: 1, backgroundColor: palette.background },
  content: { paddingBottom: 140 },
  segments: {
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 18,
    padding: 4,
  },
  segment: {
    alignItems: 'center',
    borderRadius: 9,
    flex: 1,
    paddingVertical: 10,
  },
  segmentSelected: { backgroundColor: palette.white },
  segmentText: { color: palette.secondary, fontSize: 13, fontWeight: '700' },
  segmentTextSelected: { color: palette.navy },
  stateCard: {
    alignItems: 'center',
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 18,
    padding: 24,
  },
  stateTitle: { color: palette.navy, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  stateText: { color: palette.secondary, fontSize: 13, lineHeight: 20, marginTop: 8, textAlign: 'center' },
  retryButton: { backgroundColor: palette.emerald, borderRadius: 9, marginTop: 14, paddingHorizontal: 16, paddingVertical: 10 },
  retryText: { color: palette.navy, fontSize: 12, fontWeight: '800' },
  taskCard: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 15,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 14,
    padding: 16,
  },
  taskCardDetails: { borderRadius: 10, paddingVertical: 2 },
  taskHeading: { alignItems: 'flex-start', flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  taskTitle: { color: palette.navy, flex: 1, fontSize: 15, fontWeight: '800' },
  statusBadge: {
    backgroundColor: '#E0F2FE',
    borderRadius: 18,
    color: '#075985',
    fontSize: 9,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
    textTransform: 'uppercase',
  },
  customerName: { color: palette.secondary, fontSize: 12, marginTop: 9 },
  taskPrice: { color: palette.emeraldDark, fontSize: 15, fontWeight: '900', marginTop: 9 },
  addressLine: { color: palette.secondary, fontSize: 12, lineHeight: 18, marginTop: 10 },
  addressLabel: { color: palette.navy, fontWeight: '800' },
  taskDate: { color: palette.muted, fontSize: 11, marginTop: 12 },
  viewTaskButton: {
    alignItems: 'center',
    borderColor: palette.navy,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    marginTop: 12,
  },
  viewTaskText: { color: palette.navy, fontSize: 12, fontWeight: '800' },
});
