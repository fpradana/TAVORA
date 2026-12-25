import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { tokens } from '@tavora/ui';
import { revalidate } from '../src/auth';
import { lockOffline, access } from '../src/offline-access';

export default function Layout() {
  useEffect(() => {
    const timer = setInterval(() => void revalidate(), 30000);
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') void revalidate();
      else if (s === 'background' && access.current()) lockOffline();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: tokens.color.nav },
          headerTintColor: '#fff',
          contentStyle: { backgroundColor: tokens.color.canvas },
        }}
      >
        <Stack.Screen name="login" options={{ title: 'Masuk' }} />
        <Stack.Screen name="index" options={{ title: 'TAVORA' }} />
        <Stack.Screen name="qa" options={{ headerShown: false }} />
        <Stack.Screen name="offline/index" options={{ title: 'Kasir Offline' }} />
        <Stack.Screen name="offline/sales" options={{ title: 'Penjualan Offline' }} />
        <Stack.Screen name="offline/shift" options={{ title: 'Shift Kasir' }} />
        <Stack.Screen name="offline/sync" options={{ title: 'Sinkronisasi' }} />
        <Stack.Screen name="offline/access" options={{ title: 'Aktivasi PIN' }} />
        <Stack.Screen name="offline/unlock" options={{ title: 'Buka Kunci PIN' }} />
        <Stack.Screen name="(cashier)" options={{ headerShown: false }} />
        <Stack.Screen name="(operations)" options={{ headerShown: false }} />
        <Stack.Screen name="(management)" options={{ headerShown: false }} />
      </Stack>
    </SafeAreaProvider>
  );
}
