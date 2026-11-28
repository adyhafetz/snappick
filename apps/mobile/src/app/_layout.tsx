import '../global.css';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { LogBox, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NotificationNavigator } from '@/components/NotificationNavigator';
import { getLanguage, subscribeLanguage } from '@/lib/i18n';
import { loadLanguage } from '@/lib/i18n/storage';
import { AuthProvider } from '@/providers/AuthProvider';

LogBox.ignoreLogs(['[Mbgl]', 'Invalid geometry in line layer']);

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const language = useSyncExternalStore(subscribeLanguage, getLanguage);
  const [languageReady, setLanguageReady] = useState(false);
  useEffect(() => {
    void loadLanguage().finally(() => setLanguageReady(true));
  }, []);
  if (!languageReady) return null;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider key={language} value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(consent)" />
            <Stack.Screen name="(tabs)" />
          </Stack>
          <NotificationNavigator />
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
