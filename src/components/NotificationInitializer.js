import { useEffect, useRef, useCallback } from 'react';
import { AppState } from 'react-native';
import { useDispatch, useSelector, useStore } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  registerDeviceToken,
  updateDeviceToken,
  fetchUnreadCount,
  fetchNotifications,
  markNotificationAsRead,
} from '../redux/slices/notificationSlice';
import firebaseMessagingService from '../services/firebaseMessaging';
import notifee, {
  displayRemoteMessage,
  ensureChannel,
  isPressEvent,
  PENDING_PRESS_KEY,
} from '../services/localNotifications';
import { openNotificationTarget } from '../utils/notificationNavigation';
import { navigate } from '../utils/navigationRef';

// Registers this phone for pushes whenever a user session exists (also unverified accounts),
// shows pushes as real notifications while the app is open, keeps the bell badge fresh
// and opens the right screen when a notification is tapped (foreground, background or quit).
const NotificationInitializer = () => {
  const dispatch = useDispatch();
  const store = useStore();
  const token = useSelector(state => state.auth.token);
  const roleId = useSelector(state => state.auth.user?.role_id);
  const tokenRef = useRef(token);
  const roleRef = useRef(roleId);
  const pendingTapRef = useRef(null);
  const handledIdsRef = useRef(new Set());
  tokenRef.current = token;
  roleRef.current = roleId;

  const handleTap = useCallback(
    (data = {}, key, delay) => {
      // FCM and notifee can both report the same tap
      if (key) {
        if (handledIdsRef.current.has(key)) return;
        handledIdsRef.current.add(key);
      }
      if (!tokenRef.current) {
        // Cold start: session not restored yet, handle once it is
        pendingTapRef.current = data;
        return;
      }
      const notificationId = data.notification_id || data.id;
      if (notificationId) dispatch(markNotificationAsRead(notificationId));
      dispatch(fetchUnreadCount());
      // Let Splash / the home tabs mount before opening the target screen
      setTimeout(() => {
        if (!openNotificationTarget(data, roleRef.current)) navigate('Notification');
      }, delay);
    },
    [dispatch],
  );

  // Tap saved by notifee.onBackgroundEvent (index.js)
  const consumePendingPress = useCallback(async () => {
    try {
      const saved = await AsyncStorage.getItem(PENDING_PRESS_KEY);
      if (!saved) return;
      await AsyncStorage.removeItem(PENDING_PRESS_KEY);
      const { id, data } = JSON.parse(saved);
      handleTap(data, id, 400);
    } catch (error) {
      // ignore
    }
  }, [handleTap]);

  // After every login / session restore
  useEffect(() => {
    if (!token) return undefined;
    dispatch(registerDeviceToken());
    dispatch(fetchUnreadCount());

    if (pendingTapRef.current) {
      const data = pendingTapRef.current;
      pendingTapRef.current = null;
      handleTap(data, null, 2500);
    }

    return firebaseMessagingService.onTokenRefresh(newToken => {
      if (tokenRef.current) dispatch(updateDeviceToken(newToken));
    });
  }, [token, dispatch, handleTap]);

  // Listeners (once)
  useEffect(() => {
    ensureChannel();

    const unsubFcm = firebaseMessagingService.setupMessageHandlers({
      // App open: FCM shows nothing itself, so show a heads-up notification
      onMessage: async remoteMessage => {
        await displayRemoteMessage(remoteMessage);
        if (!tokenRef.current) return;
        dispatch(fetchUnreadCount());
        // Keep the list fresh if it was loaded
        const { notifications, category } = store.getState().notification;
        if (notifications.length) dispatch(fetchNotifications({ category, page: 1 }));
      },
      // Tap on a system-shown push (background / quit)
      onOpen: remoteMessage => {
        handleTap(remoteMessage?.data || {}, remoteMessage?.messageId, 600);
      },
    });

    // Tap on a notification we displayed while the app was open
    const unsubNotifee = notifee.onForegroundEvent(({ type, detail }) => {
      if (isPressEvent(type) && detail?.notification) {
        handleTap(detail.notification.data || {}, detail.notification.id, 300);
      }
    });

    // App launched from quit by tapping a notification we displayed
    notifee
      .getInitialNotification()
      .then(initial => {
        if (initial?.notification) {
          handleTap(initial.notification.data || {}, initial.notification.id, 600);
        }
      })
      .catch(() => {});

    consumePendingPress();

    // Back to foreground: pushes may have arrived while away
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        if (tokenRef.current) dispatch(fetchUnreadCount());
        consumePendingPress();
      }
    });

    return () => {
      unsubFcm();
      unsubNotifee();
      appStateSub.remove();
    };
  }, [dispatch, store, handleTap, consumePendingPress]);

  return null;
};

export default NotificationInitializer;
