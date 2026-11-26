import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from './supabase';

Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

const TOKEN_KEY = 'snappick:push-token';

/** Removes this phone's push token from the account. Never blocks signing out: it gives up after a few seconds. */
export async function removePushToken(userId: string | undefined): Promise<void> {
  if (!userId) return;
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    // Without a remembered token (registered by an older version) every Android token of the account is removed.
    let query = supabase.from('push_tokens').delete().eq('user_id', userId).eq('platform', 'android');
    if (token) query = query.eq('token', token);
    const { error } = await Promise.race([
      query,
      new Promise<{ error: Error }>((resolve) => setTimeout(() => resolve({ error: new Error('timed out') }), 4000)),
    ]);
    if (error) console.warn('Could not remove the notification token:', error.message);
    else await AsyncStorage.removeItem(TOKEN_KEY);
  } catch (error) {
    console.warn('Could not remove the notification token:', error);
  }
}

export async function registerForPushNotifications(): Promise<string | null> {
  if (Platform.OS !== 'android' || !Device.isDevice) return null;
  const existing = await Notifications.getPermissionsAsync();
  const permission = existing.status === 'granted' ? existing : await Notifications.requestPermissionsAsync();
  if (permission.status !== 'granted') return null;
  await Notifications.setNotificationChannelAsync('pickup-status', { name: 'Pickup status', importance: Notifications.AndroidImportance.DEFAULT });

  let token: Notifications.DevicePushToken | null = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      token = await Notifications.getDevicePushTokenAsync();
      break;
    } catch (err) {
      if (attempt === 3) throw err;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }

  if (!token || (token.type !== 'android' && (token.type as string) !== 'fcm') || typeof token.data !== 'string' || token.data.length < 10) {
    return null;
  }
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) return null;
  const { error } = await supabase.from('push_tokens').upsert({ user_id: user.id, token: token.data, platform: 'android', last_seen_at: new Date().toISOString() }, { onConflict: 'user_id,token' });
  if (error) throw error;
  await AsyncStorage.setItem(TOKEN_KEY, token.data);
  return token.data;
}
