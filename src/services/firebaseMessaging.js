import messaging from '@react-native-firebase/messaging';
import { Platform, PermissionsAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../api/axiosInstance';

const FCM_TOKEN_KEY = 'fcm_token';

class FirebaseMessagingService {
  async requestPermission() {
    try {
      if (Platform.OS === 'android' && Platform.Version >= 33) {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          return false;
        }
      }
      const status = await messaging().requestPermission();
      return (
        status === messaging.AuthorizationStatus.AUTHORIZED ||
        status === messaging.AuthorizationStatus.PROVISIONAL
      );
    } catch (error) {
      return false;
    }
  }

  async getToken() {
    try {
      const token = await messaging().getToken();
      if (token) {
        await AsyncStorage.setItem(FCM_TOKEN_KEY, token);
      }
      return token;
    } catch (error) {
      return null;
    }
  }

  async getStoredToken() {
    try {
      return await AsyncStorage.getItem(FCM_TOKEN_KEY);
    } catch (error) {
      return null;
    }
  }

  // POST /device-token. Safe to call repeatedly.
  async registerToken(token, config) {
    if (!token) return;
    await api.post(
      'device-token',
      { token, device_type: Platform.OS === 'ios' ? 'ios' : 'android' },
      config,
    );
  }

  // DELETE /device-token
  async unregisterToken(token) {
    if (!token) return;
    await api.delete('device-token', { data: { token } });
  }

  // Calls onToken with each new token Firebase issues. Returns unsubscribe.
  onTokenRefresh(onToken) {
    return messaging().onTokenRefresh(async token => {
      await AsyncStorage.setItem(FCM_TOKEN_KEY, token).catch(() => {});
      onToken(token);
    });
  }

  // onMessage: push received while app is open. onOpen: user tapped a push.
  // Returns unsubscribe.
  setupMessageHandlers({ onMessage, onOpen }) {
    const unsubMessage = messaging().onMessage(remoteMessage => onMessage?.(remoteMessage));
    const unsubOpened = messaging().onNotificationOpenedApp(remoteMessage => onOpen?.(remoteMessage));

    messaging()
      .getInitialNotification()
      .then(remoteMessage => {
        if (remoteMessage) onOpen?.(remoteMessage);
      })
      .catch(() => {});

    return () => {
      unsubMessage();
      unsubOpened();
    };
  }
}

const firebaseMessagingService = new FirebaseMessagingService();

export default firebaseMessagingService;
