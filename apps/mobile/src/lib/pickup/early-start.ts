import { Alert } from 'react-native';

import { tr } from '../i18n';
import { startsWellBefore } from './window';

/** Starts the pickup, asking first when it is long before the pickup time. `windowText` is the window as shown. */
export function startPickupAfterAsking(windowStart: string | null | undefined, windowText: string, start: () => void) {
  if (!startsWellBefore(windowStart)) return start();
  Alert.alert(
    tr('Start before the pickup time?'),
    tr('This pickup is set for {window}. Only start if the requester expects you now.', { window: windowText }),
    [
      { text: tr('Not Yet'), style: 'cancel' },
      { text: tr('Start Now'), onPress: start },
    ],
  );
}
