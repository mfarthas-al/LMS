import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { Button, Empty, Loading } from '@/ui/components';
import { colors } from '@/ui/theme';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000 } },
});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="dark" />
          <Gate />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/** Signed out → sign-in screens. Signed in → the app. The API enforces the same rules on every call. */
function Gate() {
  const { user, offline, signOut } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const inAuth = segments[0] === '(auth)';

  useEffect(() => {
    if (user === undefined) return;
    if (!user && !inAuth) router.replace('/login');
    else if (user && inAuth) router.replace('/');
  }, [user, inAuth, router]);

  if (user === undefined) {
    return <Loading label={offline ? 'Can’t reach the server — reconnecting…' : 'Loading…'} />;
  }

  // The mobile app is for students; teachers and admins use the website.
  if (user && user.role !== 'STUDENT') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 16, backgroundColor: colors.bg }}>
        <Empty
          icon="desktop-outline"
          title="Please use the website"
          text={`The mobile app is for students. Sign in on the LMS website to manage ${user.role === 'TEACHER' ? 'your courses' : 'the platform'}.`}
          action={<Button title="Sign out" variant="secondary" onPress={signOut} />}
        />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.text,
        headerStyle: { backgroundColor: colors.surface },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="course/[courseId]" options={{ title: 'Course' }} />
      <Stack.Screen name="checkout/[courseId]" options={{ title: 'Pay by bank slip' }} />
      <Stack.Screen name="lesson/[lessonId]" options={{ title: 'Lesson' }} />
      <Stack.Screen name="payments" options={{ title: 'Payments' }} />
    </Stack>
  );
}
