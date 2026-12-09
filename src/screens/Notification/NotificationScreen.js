import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import CustomerHeader from '../../components/CustomerHeader';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../utils/theme';
import { p } from '../../utils/Responsive';
import { fontSizes } from '../../utils/fonts';
import useNotification from '../../hooks/useNotification';
import { useSelector, useDispatch } from 'react-redux';
import {
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearNotificationsError,
  addNotification,
  sendTestNotification
} from '../../redux/slices/notificationSlice';

const NotificationScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const [refreshing, setRefreshing] = useState(false);

  const {
    notifications,
    notificationsLoading,
    notificationsError,
    markAsReadLoading,
    markAllAsReadLoading
  } = useSelector(state => state.notification);

  const {
    fcmToken,
    isInitialized,
    isLoading,
    error,
    permissionGranted,
    getToken,
    refreshToken,
    requestPermission,
  } = useNotification();

  // Initialize FCM on component mount
  useEffect(() => {
    if (!isInitialized) {
      initializeFCM();
    }
  }, [isInitialized]);

  // Fetch notifications on component mount
  useEffect(() => {
    // Try to fetch from API, but don't show error if route doesn't exist
    dispatch(fetchNotifications()).catch(error => {
    });
  }, [dispatch]);

  // Handle notifications error
  useEffect(() => {
    if (notificationsError && !notificationsError.includes('could not be found')) {
      Alert.alert('Error', notificationsError);
      dispatch(clearNotificationsError());
    } else if (notificationsError && notificationsError.includes('could not be found')) {
      // Don't show error for missing API route, just log it
      dispatch(clearNotificationsError());
    }
  }, [notificationsError, dispatch]);

  const initializeFCM = async () => {
    try {
      if (!permissionGranted) {
        const granted = await requestPermission();
        if (!granted) {
          Alert.alert(
            'Permission Required',
            'Please enable notifications in your device settings to receive updates about your orders.',
            [{ text: 'OK' }]
          );
          return;
        }
      }

      const token = await getToken();
      if (token) {
        console.log('FCM Token generated:', token);
      }
    } catch (error) {
      console.error('Error initializing FCM:', error);
      // Don't show error alert for FCM, just log it
    }
  };

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await dispatch(fetchNotifications()).unwrap();
    } catch (error) {
      console.log('Failed to refresh notifications:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleNotificationPress = (notification) => {
    // Mark as read when pressed if not already read
    if (!notification.is_read) {
      dispatch(markNotificationAsRead(notification.id));
    }
  };

  const handleMarkAllAsRead = () => {
    dispatch(markAllNotificationsAsRead());
  };

  const handleSendTestNotification = () => {
    const testNotification = {
      title: 'OTP Generated',
      message: 'Your OTP for order #44 is : 123456',
      type: 'otp',
      order_id: 44
    };
    dispatch(sendTestNotification(testNotification));
  };

  const getUnreadCount = () => {
    return notifications.filter(notification => !notification.is_read).length;
  };

  // Format notification time
  const formatNotificationTime = (createdAt) => {
    if (!createdAt) return 'Just now';

    const now = new Date();
    const notificationTime = new Date(createdAt);
    const diffInMinutes = Math.floor((now - notificationTime) / (1000 * 60));

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;

    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;

    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  };

  // Get notification icon and color based on type (Ionicons + soft background)
  const getNotificationIcon = (notification) => {
    if (notification.message && notification.message.includes('OTP')) {
      return { icon: 'key-outline', color: '#6A1B9A', bg: '#F3E5F5' };
    }

    const type = notification.type || '';
    const title = notification.title || '';

    if (type.includes('order') || title.includes('Order')) {
      return { icon: 'bag-handle-outline', color: COLORS.green, bg: COLORS.greenLight };
    }
    if (type.includes('delivery') || title.includes('Delivery') || title.includes('delivery')) {
      return { icon: 'bicycle-outline', color: '#1565C0', bg: '#E3F2FD' };
    }
    if (type.includes('payment') || title.includes('Payment')) {
      return { icon: 'card-outline', color: COLORS.green, bg: COLORS.greenLight };
    }
    if (type.includes('promo') || title.includes('Offer') || title.includes('Discount')) {
      return { icon: 'gift-outline', color: '#D9822B', bg: '#FFF6E5' };
    }
    return { icon: 'notifications-outline', color: COLORS.textMuted, bg: COLORS.bg };
  };

  const renderNotificationItem = (notification) => {
    const iconInfo = getNotificationIcon(notification);
    const unread = !notification.is_read;

    return (
      <TouchableOpacity
        key={notification.id}
        style={[styles.notificationItem, unread && styles.unreadNotification]}
        onPress={() => handleNotificationPress(notification)}
        activeOpacity={0.8}
      >
        <View style={[styles.iconContainer, { backgroundColor: iconInfo.bg }]}>
          <Ionicons name={iconInfo.icon} size={p(19)} color={iconInfo.color} />
        </View>
        <View style={styles.notificationContent}>
          <View style={styles.titleRow}>
            <Text style={[styles.notificationTitle, unread && styles.unreadTitle]} numberOfLines={1}>
              {notification.title}
            </Text>
            {unread && <View style={styles.unreadDot} />}
          </View>
          <Text style={styles.notificationMessage}>{notification.message}</Text>
          <View style={styles.timeRow}>
            <Ionicons name="time-outline" size={p(12)} color={COLORS.textLight} />
            <Text style={styles.notificationTime}>{formatNotificationTime(notification.created_at)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const unreadCount = getUnreadCount();

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Notifications"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={false}
        navigation={navigation}
      />

      <ScrollView
        style={styles.flex1}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.green]}
            tintColor={COLORS.green}
          />
        }
      >
        {notificationsLoading && !refreshing ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={COLORS.green} />
            <Text style={styles.loadingText}>Loading notifications…</Text>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.centerState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="notifications-off-outline" size={p(38)} color={COLORS.green} />
            </View>
            <Text style={styles.emptyTitle}>No notifications</Text>
            <Text style={styles.emptySubtitle}>You're all caught up! Check back later for new updates.</Text>
          </View>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryTitle}>Recent</Text>
              <View style={[styles.summaryChip, unreadCount === 0 && styles.summaryChipMuted]}>
                <Text style={[styles.summaryChipText, unreadCount === 0 && styles.summaryChipTextMuted]}>
                  {unreadCount > 0 ? `${unreadCount} unread` : 'All read'}
                </Text>
              </View>
            </View>
            {notifications.map(renderNotificationItem)}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(28), gap: p(10), flexGrow: 1 },

  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: p(2) },
  summaryTitle: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text },
  summaryChip: { backgroundColor: COLORS.greenLight, borderRadius: p(20), paddingHorizontal: p(10), paddingVertical: p(3) },
  summaryChipMuted: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  summaryChipText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  summaryChipTextMuted: { color: COLORS.textMuted },

  notificationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: p(12),
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(12),
  },
  unreadNotification: { backgroundColor: '#F7FFF8', borderColor: '#CDEBD2' },
  iconContainer: {
    width: p(42),
    height: p(42),
    borderRadius: p(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationContent: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: p(6) },
  notificationTitle: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  unreadTitle: { fontFamily: 'Poppins-Bold' },
  unreadDot: { width: p(8), height: p(8), borderRadius: p(4), backgroundColor: COLORS.green },
  notificationMessage: { fontSize: p(12), lineHeight: p(18), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(2) },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: p(4), marginTop: p(6) },
  notificationTime: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textLight },

  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: p(60), paddingHorizontal: p(24) },
  loadingText: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(12) },
  emptyIcon: {
    width: p(84),
    height: p(84),
    borderRadius: p(42),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: p(17), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(14) },
  emptySubtitle: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, textAlign: 'center', marginTop: p(4) },
});

export default NotificationScreen;
