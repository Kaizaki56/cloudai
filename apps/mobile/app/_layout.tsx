import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../src/context/AuthContext';
import { FileProvider } from '../src/context/FileContext';
import { useAuth } from '../src/context/AuthContext';

function RootNavigator() {
  const router = useRouter();
  const segments = useSegments();
  const { userProfile, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!userProfile && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (userProfile && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [loading, userProfile, segments, router]);

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="preview/[id]"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: 'Document Preview',
            headerStyle: { backgroundColor: '#2563EB' },
            headerTintColor: '#FFFFFF'
          }}
        />
        <Stack.Screen
          name="trash"
          options={{
            headerShown: true,
            title: 'Trash',
            headerStyle: { backgroundColor: '#E11D48' },
            headerTintColor: '#FFFFFF'
          }}
        />
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <FileProvider>
        <RootNavigator />
      </FileProvider>
    </AuthProvider>
  );
}
