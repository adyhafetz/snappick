import * as Device from 'expo-device';
import { Alert, Linking } from 'react-native';

import { getLanguage, tr } from './i18n';
import { webPageUrl, type WebPage } from './web-url';

/** Opens a page of the SnapPick website in the phone's browser, in the app's language. */
export async function openWebPage(page: WebPage): Promise<void> {
  const url = webPageUrl(process.env.EXPO_PUBLIC_WEB_URL, page, getLanguage(), Device.modelName);
  if (!url) {
    Alert.alert(tr('Website not available'), tr('The SnapPick website is not published yet.'));
    return;
  }
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(tr('Unable to open link'), url);
  }
}
