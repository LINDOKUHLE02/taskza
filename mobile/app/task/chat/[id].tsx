import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { palette } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { signCustomerPhoto } from '@/lib/customerPhotos';
import { supabase } from '@/lib/supabase';

type ChatTask = {
  id: string;
  tasker_id: string;
  title: string;
  status: string;
};

type ChatMessage = {
  id: string;
  task_id: string;
  sender_id: string;
  message: string;
  created_at: string;
};

type CustomerNameRow = { task_id: string; customer_name: string | null };
type CustomerPhotoRow = { task_id: string; avatar_path: string | null };

const MESSAGE_MAX_LENGTH = 4000;

function friendlyError(message: string): string {
  if (/network|fetch|offline|connection|timeout/i.test(message)) {
    return "You're offline or the network is unavailable. Reconnect and try again.";
  }
  if (/not_an_approved_tasker|not an approved tasker/i.test(message)) {
    return 'Your tasker account is not approved yet.';
  }
  return message;
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time unavailable';
  return date.toLocaleString('en-ZA', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TaskChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session, role, user } = useAuth();
  const [task, setTask] = useState<ChatTask | null>(null);
  const [customerName, setCustomerName] = useState('Customer');
  const [customerPhoto, setCustomerPhoto] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const requestId = useRef(0);

  const loadChat = useCallback(async (isRefresh = false) => {
    if (!id || !user?.id) return;
    const request = ++requestId.current;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('id,tasker_id,title,status')
        .eq('id', id)
        .eq('tasker_id', user.id)
        .maybeSingle();
      if (error) throw new Error(friendlyError(error.message));
      if (!data) {
        if (request === requestId.current) {
          setTask(null);
          setLoadError("This job isn't available.");
        }
        return;
      }

      const row = data as ChatTask;
      if (row.status === 'accepted') {
        if (request === requestId.current) {
          setTask(row);
          setCustomerName('Customer');
          setCustomerPhoto(null);
          setMessages([]);
        }
        return;
      }

      const [namesResult, photosResult] = await Promise.all([
        supabase.rpc('get_task_customer_names', { p_task_ids: [row.id] }),
        supabase.rpc('get_task_customer_profiles', { p_task_ids: [row.id] }),
      ]);
      if (namesResult.error) throw new Error(friendlyError(namesResult.error.message));
      if (photosResult.error) throw new Error(friendlyError(photosResult.error.message));

      const nameRow = ((namesResult.data ?? []) as CustomerNameRow[])
        .find((item) => item.task_id === row.id);
      const photoRow = ((photosResult.data ?? []) as CustomerPhotoRow[])
        .find((item) => item.task_id === row.id);
      const signedPhoto = photoRow?.avatar_path
        ? await signCustomerPhoto(photoRow.avatar_path)
        : { url: null, error: null };
      if (signedPhoto.error) {
        console.warn('Could not sign the customer photo:', signedPhoto.error);
      }

      let nextMessages: ChatMessage[] = [];
      if (row.status === 'in_progress' || row.status === 'completed' || row.status === 'cancelled') {
        const messagesResult = await supabase
          .from('task_messages')
          .select('id,task_id,sender_id,message,created_at')
          .eq('task_id', row.id)
          .order('created_at', { ascending: true });
        if (messagesResult.error) throw new Error(friendlyError(messagesResult.error.message));
        nextMessages = (messagesResult.data ?? []) as ChatMessage[];
      }

      if (request !== requestId.current) return;
      setTask(row);
      setCustomerName(nameRow?.customer_name?.trim() || 'Customer');
      setCustomerPhoto(signedPhoto.url);
      setMessages((current) => {
        const merged = new Map(
          [...nextMessages, ...current.filter((message) => message.task_id === row.id)]
            .map((message) => [message.id, message] as const)
        );
        return [...merged.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
      });
    } catch (error) {
      if (request === requestId.current) {
        setLoadError(error instanceof Error ? error.message : 'Could not load this conversation.');
      }
    } finally {
      if (request === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [id, user]);

  useEffect(() => {
    if (!session || role !== 'tasker' || !user?.id) return;
    const frame = requestAnimationFrame(() => void loadChat());
    return () => {
      cancelAnimationFrame(frame);
      requestId.current += 1;
    };
  }, [loadChat, role, session, user?.id]);

  useEffect(() => {
    if (!task || !user?.id
      || !(task.status === 'in_progress' || task.status === 'completed' || task.status === 'cancelled')) {
      return;
    }
    const channel = supabase
      .channel(`task-chat:${task.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'task_messages',
          filter: `task_id=eq.${task.id}`,
        },
        (payload) => {
          const incoming = payload.new as ChatMessage;
          setMessages((current) => current.some((message) => message.id === incoming.id)
            ? current
            : [...current, incoming].sort((a, b) => a.created_at.localeCompare(b.created_at)));
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setLoadError('Realtime connection lost. Refresh to check for new messages.');
        }
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [task, user?.id]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    return () => cancelAnimationFrame(frame);
  }, [messages]);

  const backToTask = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/task/[id]', params: { id } });
  };

  const sendMessage = async () => {
    if (!task || !user?.id || task.status !== 'in_progress') return;
    const message = messageInput.trim();
    if (!message) return;
    if (message.length > MESSAGE_MAX_LENGTH) {
      setSendError(`Messages can be up to ${MESSAGE_MAX_LENGTH} characters.`);
      return;
    }

    setSending(true);
    setSendError(null);
    setNotice(null);
    try {
      const { error } = await supabase.from('task_messages').insert({
        task_id: task.id,
        sender_id: user.id,
        message,
      });
      if (error) throw new Error(friendlyError(error.message));
      setMessageInput('');
      setNotice('Message sent.');
      await loadChat(true);
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'Could not send this message.');
    } finally {
      setSending(false);
    }
  };

  if (!session) return <Redirect href="/sign-in" />;
  if (role !== 'tasker') return <Redirect href="/" />;

  if (loading && !task && !loadError) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <BackButton onPress={backToTask} />
        <View style={styles.centered}>
          <ActivityIndicator color={palette.emeraldDark} />
          <Text style={styles.muted}>Loading conversation...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loadError && !task) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <BackButton onPress={backToTask} />
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>Could not load this conversation</Text>
          <Text style={styles.bodyText}>{loadError}</Text>
          <PrimaryButton label="Try again" onPress={() => void loadChat()} />
        </View>
      </SafeAreaView>
    );
  }

  if (!task) return null;

  if (task.status === 'accepted') {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <BackButton onPress={backToTask} />
        <View style={styles.stateCard}>
          <Text style={styles.stateTitle}>Chat opens when the trip starts</Text>
          <Text style={styles.bodyText}>Start the trip from the job page to message the customer.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const canSend = task.status === 'in_progress';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <BackButton onPress={backToTask} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <ScrollView
            ref={scrollRef}
            style={styles.body}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void loadChat(true)}
                tintColor={palette.emeraldDark}
                colors={[palette.emeraldDark]}
              />
            }
          >
            <View style={styles.header}>
              <View style={styles.avatar}>
                {customerPhoto ? (
                  <Image
                    accessibilityLabel="Customer profile photo"
                    alt="Customer profile photo"
                    source={{ uri: customerPhoto }}
                    style={styles.avatarImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Text style={styles.avatarInitial}>{customerName.charAt(0).toUpperCase() || '?'}</Text>
                )}
              </View>
              <View style={styles.headerText}>
                <Text style={styles.customerName}>{customerName}</Text>
                <Text style={styles.taskTitle}>{task.title}</Text>
              </View>
              <Text style={[styles.status, canSend && styles.statusOpen]}>
                {canSend ? 'Open' : 'Read only'}
              </Text>
            </View>

            {loadError ? <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text> : null}
            {notice ? <Text accessibilityRole="status" style={styles.notice}>{notice}</Text> : null}
            {messages.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>No messages yet</Text>
                <Text style={styles.bodyText}>
                  {canSend ? 'Send a message to start the conversation.' : 'There are no messages in this conversation.'}
                </Text>
              </View>
            ) : (
              messages.map((message) => {
                const own = message.sender_id === user?.id;
                return (
                  <View
                    key={message.id}
                    style={[styles.messageBubble, own ? styles.ownMessage : styles.otherMessage]}
                  >
                    <Text style={[styles.messageText, own && styles.ownMessageText]}>{message.message}</Text>
                    <Text style={[styles.messageTime, own && styles.ownMessageTime]}>
                      {formatTime(message.created_at)}
                    </Text>
                  </View>
                );
              })
            )}

            {canSend ? (
              <View style={styles.composer}>
                {sendError ? <Text accessibilityRole="alert" style={styles.error}>{sendError}</Text> : null}
                <TextInput
                  accessibilityLabel="Message to customer"
                  maxLength={MESSAGE_MAX_LENGTH}
                  multiline
                  onChangeText={setMessageInput}
                  placeholder="Message customer..."
                  placeholderTextColor={palette.muted}
                  style={styles.input}
                  textAlignVertical="top"
                  value={messageInput}
                />
                <Text style={styles.counter}>{messageInput.length}/{MESSAGE_MAX_LENGTH}</Text>
                <PrimaryButton
                  label={sending ? 'Sending...' : 'Send message'}
                  onPress={() => void sendMessage()}
                  disabled={sending || !messageInput.trim()}
                  loading={sending}
                />
              </View>
            ) : (
              <Text style={styles.readOnlyNote}>This conversation is read-only because the task is no longer in progress.</Text>
            )}
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back to job"
      hitSlop={12}
      onPress={onPress}
      style={styles.backButton}
    >
      <Text style={styles.backText}>‹ Back to job</Text>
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
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.primaryButton, disabled && styles.buttonDisabled]}
    >
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: palette.background, flex: 1 },
  flex: { flex: 1 },
  body: { flex: 1 },
  content: { padding: 16, paddingBottom: 160 },
  backButton: {
    backgroundColor: palette.white,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 16,
  },
  backText: { color: palette.navy, fontSize: 14, fontWeight: '800' },
  header: {
    alignItems: 'center',
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
    padding: 13,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    borderRadius: 24,
    height: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 48,
  },
  avatarImage: { height: '100%', width: '100%' },
  avatarInitial: { color: palette.navy, fontSize: 18, fontWeight: '900' },
  headerText: { flex: 1 },
  customerName: { color: palette.navy, fontSize: 15, fontWeight: '900' },
  taskTitle: { color: palette.secondary, fontSize: 11, marginTop: 3 },
  status: { color: palette.muted, fontSize: 9, fontWeight: '900', textTransform: 'uppercase' },
  statusOpen: { color: palette.emeraldDark },
  centered: { alignItems: 'center', flex: 1, gap: 10, justifyContent: 'center' },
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
  bodyText: { color: palette.secondary, fontSize: 13, lineHeight: 20, marginTop: 8, textAlign: 'center' },
  muted: { color: palette.muted, fontSize: 12 },
  empty: { alignItems: 'center', paddingVertical: 28 },
  emptyTitle: { color: palette.navy, fontSize: 15, fontWeight: '900' },
  messageBubble: { borderRadius: 16, marginTop: 10, maxWidth: '86%', padding: 12 },
  ownMessage: { alignSelf: 'flex-end', backgroundColor: palette.navy, borderBottomRightRadius: 4 },
  otherMessage: { alignSelf: 'flex-start', backgroundColor: palette.white, borderBottomLeftRadius: 4 },
  messageText: { color: palette.navy, fontSize: 14, lineHeight: 20 },
  ownMessageText: { color: palette.white },
  messageTime: { color: palette.muted, fontSize: 9, marginTop: 5, textAlign: 'right' },
  ownMessageTime: { color: '#CBD5E1' },
  composer: {
    backgroundColor: palette.white,
    borderColor: palette.border,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 16,
    padding: 12,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    color: palette.text,
    fontSize: 14,
    marginTop: 4,
    maxHeight: 150,
    minHeight: 54,
    padding: 12,
  },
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
  counter: { color: palette.muted, fontSize: 10, marginTop: 4, textAlign: 'right' },
  error: { color: '#B91C1C', fontSize: 12, lineHeight: 18, marginTop: 8 },
  notice: { color: palette.emeraldDark, fontSize: 12, fontWeight: '800', marginBottom: 8 },
  readOnlyNote: { color: palette.muted, fontSize: 11, lineHeight: 16, marginTop: 16, textAlign: 'center' },
});
