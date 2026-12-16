import notifee, { AndroidImportance, AndroidStyle, EventType } from '@notifee/react-native';

// Must match messaging_android_notification_channel_id in firebase.json so
// background pushes shown by the system use the same heads-up channel.
export const CHANNEL_ID = 'kisancart_default';

// Tap saved by the background event handler (index.js), opened once the app is up
export const PENDING_PRESS_KEY = 'pending_notification_press';

let channelPromise = null;

export const ensureChannel = () => {
  if (!channelPromise) {
    channelPromise = notifee
      .createChannel({
        id: CHANNEL_ID,
        name: 'Orders & updates',
        importance: AndroidImportance.HIGH,
        sound: 'default',
        vibration: true,
        badge: true,
      })
      .catch(() => {
        channelPromise = null;
      });
  }
  return channelPromise;
};

// FCM data values are strings; notifee data must be strings too
const toStringData = (data = {}) =>
  Object.fromEntries(
    Object.entries(data)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]),
  );

// Show an FCM message as a real system notification (heads-up banner + tray).
export const displayRemoteMessage = async remoteMessage => {
  const data = remoteMessage?.data || {};
  const title = remoteMessage?.notification?.title || data.title;
  const body = remoteMessage?.notification?.body || data.message || data.body;
  if (!title && !body) return;

  const image =
    remoteMessage?.notification?.android?.imageUrl ||
    remoteMessage?.notification?.imageUrl ||
    data.image_url ||
    data.image;

  await ensureChannel();
  await notifee.displayNotification({
    id: data.notification_id || remoteMessage?.messageId,
    title,
    body,
    data: toStringData(data),
    android: {
      channelId: CHANNEL_ID,
      importance: AndroidImportance.HIGH,
      pressAction: { id: 'default', launchActivity: 'default' },
      smallIcon: 'ic_launcher',
      color: '#019a34',
      ...(image
        ? { largeIcon: image, style: { type: AndroidStyle.BIGPICTURE, picture: image } }
        : { style: { type: AndroidStyle.BIGTEXT, text: body || '' } }),
    },
    ios: {
      sound: 'default',
      foregroundPresentationOptions: { banner: true, list: true, sound: true, badge: true },
    },
  });
};

export const isPressEvent = type => type === EventType.PRESS;

export default notifee;
