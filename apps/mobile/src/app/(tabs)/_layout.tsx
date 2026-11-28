import * as React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, History, ScanLine, MapPin, User } from 'lucide-react-native';

import { LoadingScreen } from '@/components/LoadingScreen';
import { hasRequiredConsents } from '@/lib/consent';
import { useAuth } from '@/providers/AuthProvider';
import { tr } from '@/lib/i18n';

export default function TabsLayout() {
  const { loading, session, profile, profileLoading } = useAuth();
  const insets = useSafeAreaInsets();

  if (!loading && !session) return <Redirect href="/(auth)/sign-in" />;
  if (session && profileLoading) return <LoadingScreen message={tr('Loading...')} />;
  if (session && !hasRequiredConsents(profile)) return <Redirect href="/(consent)/image-storage" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#19806d',
        tabBarInactiveTintColor: '#5b7072',
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: -2,
          marginBottom: insets.bottom > 0 ? 0 : 4,
        },
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopColor: '#e5e7eb',
          borderTopWidth: 1,
          height: 84 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 6,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: tr('Home'),
          tabBarIcon: ({ color, focused }) => (
            <View className="h-8 w-12 items-center justify-center">
              <Home size={20} color={color} strokeWidth={focused ? 2.4 : 1.8} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: tr('Activity'),
          tabBarIcon: ({ color, focused }) => (
            <View className="h-8 w-12 items-center justify-center">
              <History size={20} color={color} strokeWidth={focused ? 2.4 : 1.8} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: tr('Scan'),
          tabBarIcon: ({ color, focused }) => (
            <View className="h-8 w-12 items-center justify-center">
              <ScanLine size={20} color={color} strokeWidth={focused ? 2.4 : 1.8} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="collect"
        options={{
          title: tr('Collect'),
          tabBarIcon: ({ color, focused }) => (
            <View className="h-8 w-12 items-center justify-center">
              <MapPin size={20} color={color} strokeWidth={focused ? 2.4 : 1.8} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: tr('Profile'),
          tabBarIcon: ({ color, focused }) => (
            <View className="h-8 w-12 items-center justify-center">
              <User size={20} color={color} strokeWidth={focused ? 2.4 : 1.8} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
