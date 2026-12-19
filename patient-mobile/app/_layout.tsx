import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { AuthProvider, useAuth } from '../src/auth/AuthContext';
import { Loading } from '../src/components/Loading';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ehrTokens } from '../src/theme/ehrTokens';

function NavigationGuard({ children }: { children: React.ReactNode }) {
  const { token, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === 'login';

    if (!token && !inAuthGroup) {
      // Redirect to login if user is not authenticated
      router.replace('/login');
    } else if (token && inAuthGroup) {
      // Redirect to main tabs if user is already authenticated
      router.replace('/(tabs)');
    }
  }, [token, isLoading, segments, router]);

  if (isLoading) {
    return <Loading message="Initializing MediCore..." />;
  }

  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <NavigationGuard>
          <Stack
            screenOptions={{
              headerStyle: {
                backgroundColor: ehrTokens.colors.headerBg,
              },
              headerTintColor: ehrTokens.colors.textPrimary,
              headerTitleStyle: {
                fontFamily: ehrTokens.fonts.sans,
                fontSize: 14,
                fontWeight: '700',
              },
              headerShadowVisible: false,
              contentStyle: {
                backgroundColor: ehrTokens.colors.pageBg,
              },
            }}
          >
            <Stack.Screen name="login" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="book"
              options={{
                title: 'Book Appointment',
                presentation: 'modal',
                headerShown: true,
              }}
            />
          </Stack>
        </NavigationGuard>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

