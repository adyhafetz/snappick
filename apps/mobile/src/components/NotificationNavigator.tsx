import { useEffect, useRef } from 'react';
import { router, type Href } from 'expo-router';
import * as Notifications from 'expo-notifications';

import { hasRequiredConsents } from '@/lib/consent';
import { pickupIdFromNotification } from '@/lib/notification-target';
import { useAuth } from '@/providers/AuthProvider';

/** Opens the pickup a tapped notification is about, also when the tap started the app. */
export function NotificationNavigator() {
  const { session, profile } = useAuth();
  const response = Notifications.useLastNotificationResponse();
  const opened = useRef<string | null>(null);
  const ready = !!session && hasRequiredConsents(profile);

  useEffect(() => {
    if (!ready || !response) return;
    const key = response.notification.request.identifier;
    const id = pickupIdFromNotification(response.notification.request.content.data);
    if (!id || opened.current === key) return;
    // A short delay lets the start screen finish redirecting to the tabs, or the pickup would be replaced by it.
    const timer = setTimeout(() => {
      opened.current = key;
      router.push(`/pickup/${id}` as Href);
    }, 400);
    return () => clearTimeout(timer);
  }, [ready, response]);

  return null;
}
