import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState, ScreenHeader } from '@/components/TaskzaUI';
import { palette } from '@/constants/Colors';
import { useRequireAuth } from '@/hooks/useRequireAuth';

export default function ChatScreen() {
  const authorized = useRequireAuth();
  const router = useRouter();

  if (!authorized) return null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Chat"
        subtitle="Message your tasker or customer about a task."
      />

      <ScrollView style={styles.body} contentContainerStyle={styles.content}>
        <EmptyState
          symbol={{ ios: 'bubble.left.and.bubble.right.fill', android: 'chat', web: 'chat' }}
          title="No conversations yet"
          message="A chat opens for each task once a tasker is assigned. You will also see automatic progress updates here, so you do not have to keep asking."
          actionLabel="Book a task"
          onAction={() => router.navigate('/')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: palette.navy },
  body: { flex: 1, backgroundColor: palette.background },
  content: { paddingBottom: 40 },
});
