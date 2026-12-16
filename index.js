/**
 * @format
 */

import { AppRegistry } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, { EventType } from '@notifee/react-native';
import App from './App';
import { name as appName } from './app.json';
import {
  ensureChannel,
  displayRemoteMessage,
  PENDING_PRESS_KEY,
} from './src/services/localNotifications';

// Heads-up channel has to exist before the first background push arrives
ensureChannel();

// Background / quit pushes. A push with a `notification` payload is shown by the system itself;
// a data-only push is shown here, otherwise it would never appear.
messaging().setBackgroundMessageHandler(async remoteMessage => {
  if (!remoteMessage?.notification) {
    await displayRemoteMessage(remoteMessage);
  }
});

// Tap on a notification we displayed while the app was in the background:
// remember it, NotificationInitializer opens the screen once the app is up.
notifee.onBackgroundEvent(async ({ type, detail }) => {
  if (type === EventType.PRESS && detail?.notification) {
    await AsyncStorage.setItem(
      PENDING_PRESS_KEY,
      JSON.stringify({ id: detail.notification.id, data: detail.notification.data || {} }),
    );
  }
});

AppRegistry.registerComponent(appName, () => App);
