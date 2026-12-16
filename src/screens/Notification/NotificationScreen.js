import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import Ionicons from 'react-native-vector-icons/Ionicons';
import CustomerHeader from '../../components/CustomerHeader';
import { COLORS } from '../../utils/theme';
import { p } from '../../utils/Responsive';
import {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearNotificationsError,
} from '../../redux/slices/notificationSlice';
import { openNotificationTarget } from '../../utils/notificationNavigation';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'updates', label: 'Updates' },
  { key: 'news', label: 'News' },
];

const formatTime = createdAt => {
  if (!createdAt) return 'Just now';
  const diffMin = Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr > 1 ? 's' : ''} ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} day${diffDay > 1 ? 's' : ''} ago`;
  return new Date(createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const getIcon = ({ type = '', title = '' }) => {
  const t = `${type} ${title}`.toLowerCase();
  if (t.includes('otp')) return { icon: 'key-outline', color: '#6A1B9A', bg: '#F3E5F5' };
  if (t.includes('deliver')) return { icon: 'bicycle-outline', color: '#1565C0', bg: '#E3F2FD' };
  if (t.includes('cancel') || t.includes('reject')) return { icon: 'close-circle-outline', color: '#C62828', bg: '#FFEBEE' };
  if (t.includes('payment') || t.includes('refund') || t.includes('wallet') || t.includes('withdraw')) {
    return { icon: 'card-outline', color: COLORS.green, bg: COLORS.greenLight };
  }
  if (t.includes('ticket') || t.includes('support')) return { icon: 'chatbubbles-outline', color: '#00838F', bg: '#E0F7FA' };
  if (t.includes('order')) return { icon: 'bag-handle-outline', color: COLORS.green, bg: COLORS.greenLight };
  if (t.includes('announce') || t.includes('news') || t.includes('offer') || t.includes('promo') || t.includes('coupon')) {
    return { icon: 'megaphone-outline', color: '#D9822B', bg: '#FFF6E5' };
  }
  return { icon: 'notifications-outline', color: COLORS.textMuted, bg: COLORS.bg };
};

const NotificationScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const [category, setCategory] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const roleId = useSelector(state => state.auth.user?.role_id);
  const {
    notifications,
    pagination,
    unreadCount,
    updatesUnread,
    newsUnread,
    notificationsLoading,
    loadingMore,
    notificationsError,
    markAllAsReadLoading,
  } = useSelector(state => state.notification);

  const load = useCallback(
    (page = 1) => dispatch(fetchNotifications({ category, page })),
    [dispatch, category],
  );

  // Reload when the tab changes or the screen comes back into focus
  useFocusEffect(
    useCallback(() => {
      load(1);
      dispatch(fetchUnreadCount());
    }, [load, dispatch]),
  );

  useEffect(() => {
    if (notificationsError) dispatch(clearNotificationsError());
  }, [notificationsError, dispatch]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([load(1), dispatch(fetchUnreadCount())]);
    setRefreshing(false);
  };

  const handleEndReached = () => {
    if (!loadingMore && !notificationsLoading && pagination.current_page < pagination.last_page) {
      load(pagination.current_page + 1);
    }
  };

  const handlePress = async notification => {
    if (!notification.read) {
      await dispatch(markNotificationAsRead(notification.id));
      dispatch(fetchUnreadCount());
    }
    openNotificationTarget(notification.data || {}, roleId);
  };

  const handleMarkAll = async () => {
    await dispatch(markAllNotificationsAsRead(category));
    dispatch(fetchUnreadCount());
  };

  const tabCount = key => (key === 'all' ? unreadCount : key === 'news' ? newsUnread : updatesUnread);
  const currentUnread = tabCount(category);

  const renderItem = ({ item }) => {
    const iconInfo = getIcon(item);
    const unread = !item.read;
    return (
      <TouchableOpacity
        style={[styles.item, unread && styles.itemUnread]}
        onPress={() => handlePress(item)}
        activeOpacity={0.8}
      >
        <View style={[styles.iconBox, { backgroundColor: iconInfo.bg }]}>
          <Ionicons name={iconInfo.icon} size={p(19)} color={iconInfo.color} />
        </View>
        <View style={styles.itemContent}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, unread && styles.titleUnread]} numberOfLines={1}>
              {item.title}
            </Text>
            {unread && <View style={styles.dot} />}
          </View>
          {!!item.message && <Text style={styles.message}>{item.message}</Text>}
          {!!item.image_url && <Image source={{ uri: item.image_url }} style={styles.image} resizeMode="cover" />}
          <View style={styles.timeRow}>
            <Ionicons name="time-outline" size={p(12)} color={COLORS.textLight} />
            <Text style={styles.time}>{formatTime(item.created_at)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmpty = () =>
    notificationsLoading ? (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.green} />
        <Text style={styles.loadingText}>Loading notifications…</Text>
      </View>
    ) : (
      <View style={styles.center}>
        <View style={styles.emptyIcon}>
          <Ionicons name="notifications-off-outline" size={p(38)} color={COLORS.green} />
        </View>
        <Text style={styles.emptyTitle}>No notifications</Text>
        <Text style={styles.emptySubtitle}>You're all caught up! Check back later for new updates.</Text>
      </View>
    );

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Notifications"
        showBackButton
        onBackPress={() => navigation.goBack()}
        showNotification={false}
        navigation={navigation}
      />

      <View style={styles.tabs}>
        {TABS.map(tab => {
          const active = tab.key === category;
          const count = tabCount(tab.key);
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tab, active && styles.tabActive]}
              onPress={() => setCategory(tab.key)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
              {count > 0 && (
                <View style={[styles.tabCount, active && styles.tabCountActive]}>
                  <Text style={[styles.tabCountText, active && styles.tabCountTextActive]}>
                    {count > 99 ? '99+' : count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.summaryRow}>
        <Text style={styles.summaryText}>
          {currentUnread > 0 ? `${currentUnread} unread` : 'All read'}
        </Text>
        {currentUnread > 0 && (
          <TouchableOpacity onPress={handleMarkAll} disabled={markAllAsReadLoading}>
            {markAllAsReadLoading ? (
              <ActivityIndicator size="small" color={COLORS.green} />
            ) : (
              <Text style={styles.markAll}>Mark all as read</Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={notificationsLoading && !refreshing ? [] : notifications}
        keyExtractor={item => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={
          loadingMore ? <ActivityIndicator style={styles.footer} color={COLORS.green} /> : null
        }
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.green]}
            tintColor={COLORS.green}
          />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: p(14), paddingTop: p(4), paddingBottom: p(28), flexGrow: 1 },
  separator: { height: p(10) },
  footer: { marginVertical: p(14) },

  tabs: { flexDirection: 'row', gap: p(8), paddingHorizontal: p(14), paddingTop: p(12) },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    paddingHorizontal: p(14),
    paddingVertical: p(6),
    borderRadius: p(20),
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabActive: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  tabText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.white },
  tabCount: {
    minWidth: p(18),
    height: p(18),
    borderRadius: p(9),
    paddingHorizontal: p(5),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCountActive: { backgroundColor: COLORS.white },
  tabCountText: { fontSize: p(10), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  tabCountTextActive: { color: COLORS.green },

  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: p(14),
    paddingVertical: p(10),
  },
  summaryText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  markAll: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },

  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: p(12),
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(12),
  },
  itemUnread: { backgroundColor: '#F7FFF8', borderColor: '#CDEBD2' },
  iconBox: { width: p(42), height: p(42), borderRadius: p(12), alignItems: 'center', justifyContent: 'center' },
  itemContent: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: p(6) },
  title: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  titleUnread: { fontFamily: 'Poppins-Bold' },
  dot: { width: p(8), height: p(8), borderRadius: p(4), backgroundColor: COLORS.green },
  message: { fontSize: p(12), lineHeight: p(18), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(2) },
  image: { width: '100%', height: p(140), borderRadius: p(10), marginTop: p(8), backgroundColor: COLORS.bg },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: p(4), marginTop: p(6) },
  time: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textLight },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: p(60), paddingHorizontal: p(24) },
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
