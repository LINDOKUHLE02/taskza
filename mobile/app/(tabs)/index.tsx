import { useAuth } from '@/contexts/AuthContext';
import ClientHome from '@/components/home/ClientHome';
import TaskerHome from '@/components/home/TaskerHome';
import { palette } from '@/constants/Colors';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';

export default function Home() {
  const { session, isTasker, role, loading } = useAuth();

  if (loading) return null;
  if (!session) return <ClientHome guest />;
  if (isTasker && role === 'tasker') return <TaskerHome />;
  if (role === 'customer') return <ClientHome guest={false} />;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.message}>
        <Text style={styles.title}>We couldn't load your account type.</Text>
        <Text style={styles.body}>
          Your profile role is unavailable. Please open Profile, sign out, and sign in again.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: palette.background, flex: 1, justifyContent: 'center' },
  message: { padding: 24 },
  title: { color: palette.navy, fontSize: 20, fontWeight: '800' },
  body: { color: palette.secondary, fontSize: 14, lineHeight: 21, marginTop: 10 },
});