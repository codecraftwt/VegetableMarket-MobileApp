import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
  Platform,
  RefreshControl,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { SkeletonLoader } from '../../../components';
import { setStatusBarSpacerColor, DEFAULT_STATUS_BAR_COLOR } from '../../../components/StatusBarSpacer';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fetchDeliveryDashboard } from '../../../redux/slices/deliveryDashboardSlice';

// Soft status tones: [text, background]
const STATUS_TONES = {
  pending: ['#B7791F', '#FFF6E5'],
  assigned: ['#B7791F', '#FFF6E5'],
  processing: ['#1565C0', '#E3F2FD'],
  'ready for delivery': ['#1565C0', '#E3F2FD'],
  'out for delivery': ['#1565C0', '#E3F2FD'],
  'in transit': ['#1565C0', '#E3F2FD'],
  'picked up': ['#1565C0', '#E3F2FD'],
  'on route': ['#1565C0', '#E3F2FD'],
  delivered: [COLORS.green, COLORS.greenLight],
  accepted: [COLORS.green, COLORS.greenLight],
  canceled: [COLORS.red, '#FDECEE'],
  cancelled: [COLORS.red, '#FDECEE'],
  rejected: [COLORS.red, '#FDECEE'],
};

const DeliveryDashboardScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { user } = useSelector(state => state.auth);
  const { dashboardData, loading } = useSelector(state => state.deliveryDashboard);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      await dispatch(fetchDeliveryDashboard());
    } catch (error) {
      console.log('Error loading dashboard data:', error);
    }
  }, [dispatch]);

  // Refresh on focus + yellow status bar behind the yellow header
  useFocusEffect(
    useCallback(() => {
      loadDashboardData();

      const applyYellow = () => {
        setStatusBarSpacerColor(COLORS.yellow);
        StatusBar.setBarStyle('dark-content');
        if (Platform.OS === 'android') {
          StatusBar.setBackgroundColor(COLORS.yellow);
        }
      };
      applyYellow();
      const timerId = setTimeout(applyYellow, 50);

      return () => {
        clearTimeout(timerId);
        setStatusBarSpacerColor(null);
        StatusBar.setBarStyle('light-content');
        if (Platform.OS === 'android') {
          StatusBar.setBackgroundColor(DEFAULT_STATUS_BAR_COLOR);
        }
      };
    }, [loadDashboardData]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleQuickAction = (action) => {
    switch (action) {
      case 'deliveries':
        navigation.navigate('Deliveries');
        break;
      case 'todaysTask':
        navigation.navigate('TodaysTask');
        break;
      case 'profile':
        navigation.navigate('Profile');
        break;
      default:
        break;
    }
  };

  // Helper function to normalize status strings
  const normalizeStatus = (status) => status?.toString().toLowerCase().replace(/_/g, ' ') || '';

  const getFriendlyStatus = (status) => {
    if (!status) return 'Pending';
    const normalizedStatus = normalizeStatus(status);
    switch (normalizedStatus) {
      case 'pending':
        return 'Pending';
      case 'processing':
        return 'Processing';
      case 'ready for delivery':
        return 'Ready for Delivery';
      case 'out for delivery':
        return 'Out for Delivery';
      case 'delivered':
        return 'Delivered';
      case 'canceled':
      case 'cancelled':
        return 'Cancelled';
      case 'in transit':
        return 'In Transit';
      case 'accepted':
        return 'Accepted';
      case 'rejected':
        return 'Rejected';
      case 'partial':
        return 'Partial';
      case 'assigned':
        return 'Assigned';
      case 'picked up':
        return 'Picked Up';
      case 'on route':
        return 'On Route';
      default:
        return normalizedStatus
          .split(' ')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const renderHeader = () => (
    <View style={styles.greetingHeader}>
      <View style={styles.greetingLeft}>
        <View style={styles.brandRow}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandBadgeText}>K</Text>
          </View>
          <Text style={styles.greetingSmall}>{getGreeting()}</Text>
        </View>
        <Text style={styles.greetingTitle} numberOfLines={1}>
          {user?.name || 'Delivery Partner'}
        </Text>
      </View>
      <View style={styles.headerActions}>
        <TouchableOpacity style={styles.bellButton} onPress={handleNotificationPress} activeOpacity={0.75}>
          <Ionicons name="notifications-outline" size={p(20)} color={COLORS.text} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.headerAvatar} onPress={() => handleQuickAction('profile')} activeOpacity={0.75}>
          {user?.profile_image ? (
            <Image source={{ uri: `https://kisancart.in/storage/${user.profile_image}` }} style={styles.headerAvatarImage} />
          ) : (
            <Ionicons name="person-outline" size={p(20)} color={COLORS.white} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderStatsCard = (title, value, icon, color, bg, onPress) => (
    <TouchableOpacity style={styles.statCard} onPress={onPress} activeOpacity={0.8}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={p(17)} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>{title}</Text>
    </TouchableOpacity>
  );

  const renderQuickAction = (title, subtitle, icon, onPress) => (
    <TouchableOpacity style={styles.quickActionCard} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.quickActionIcon}>
        <Ionicons name={icon} size={p(20)} color={COLORS.green} />
      </View>
      <View style={styles.flex1}>
        <Text style={styles.quickActionText}>{title}</Text>
        <Text style={styles.quickActionSub} numberOfLines={1}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={p(16)} color={COLORS.textLight} />
    </TouchableOpacity>
  );

  const renderSkeletonLoader = () => (
    <View style={styles.content}>
      <View style={styles.statsGrid}>
        {[1, 2, 3, 4].map((index) => (
          <View key={index} style={styles.statCard}>
            <SkeletonLoader height={p(32)} width={p(32)} borderRadius={p(16)} />
            <SkeletonLoader height={p(20)} width="45%" borderRadius={p(4)} />
            <SkeletonLoader height={p(12)} width="80%" borderRadius={p(4)} />
          </View>
        ))}
      </View>
      <SkeletonLoader height={p(64)} width="100%" borderRadius={p(14)} />
      <SkeletonLoader height={p(64)} width="100%" borderRadius={p(14)} />
      <SkeletonLoader height={p(180)} width="100%" borderRadius={p(16)} />
    </View>
  );

  const assigned = dashboardData?.assigned_deliveries || [];

  return (
    <View style={styles.container}>
      {renderHeader()}

      {loading && !dashboardData ? (
        renderSkeletonLoader()
      ) : (
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.green]} />}
        >
          {/* Overview */}
          <Text style={styles.sectionTitle}>Overview</Text>
          <View style={styles.statsGrid}>
            {renderStatsCard('Total deliveries', dashboardData?.total_deliveries || '0', 'cube-outline',
              COLORS.green, COLORS.greenLight, () => handleQuickAction('deliveries'))}
            {renderStatsCard('Pending', dashboardData?.pending_deliveries || '0', 'time-outline',
              '#B7791F', '#FFF6E5', () => handleQuickAction('deliveries'))}
            {renderStatsCard('Completed', dashboardData?.completed_deliveries || '0', 'checkmark-circle-outline',
              COLORS.green, COLORS.greenLight, () => handleQuickAction('todaysTask'))}
            {renderStatsCard('Today', dashboardData?.todays_deliveries_count || '0', 'calendar-outline',
              '#1565C0', '#E3F2FD', () => handleQuickAction('todaysTask'))}
          </View>

          {/* Quick actions */}
          <Text style={styles.sectionTitle}>Quick actions</Text>
          {renderQuickAction("Today's tasks", 'Deliveries planned for today', 'today-outline',
            () => handleQuickAction('todaysTask'))}
          {renderQuickAction('Delivery history', 'All your completed deliveries', 'time-outline',
            () => navigation.navigate('DeliveryHistory'))}

          {/* Assigned deliveries */}
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Assigned deliveries</Text>
            {assigned.length > 0 && <Text style={styles.countBadge}>{assigned.length}</Text>}
          </View>
          <View style={styles.deliveriesCard}>
            {assigned.length > 0 ? (
              assigned.map((delivery, index) => {
                const [color, bg] = STATUS_TONES[normalizeStatus(delivery.delivery_status) || 'pending'] || [COLORS.textMuted, COLORS.bg];
                const id = delivery.order_id || delivery.id;
                return (
                  <TouchableOpacity
                    key={index}
                    style={[styles.deliveryItem, index > 0 && styles.deliveryBorder]}
                    activeOpacity={0.8}
                    onPress={() => navigation.navigate('AssignedDeliveryDetails', { orderId: id, deliveryId: id })}
                  >
                    <View style={styles.deliveryIcon}>
                      <Ionicons name="bicycle-outline" size={p(19)} color={COLORS.green} />
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.deliveryTitle}>Order #{id}</Text>
                      <View style={styles.metaRow}>
                        <Ionicons name="location-outline" size={p(12)} color={COLORS.textMuted} />
                        <Text style={styles.deliverySubtitle} numberOfLines={1}>
                          {delivery.customer_name || 'Customer'} • {delivery.delivery_address?.city || 'Location'}
                        </Text>
                      </View>
                      <View style={[styles.statusPill, { backgroundColor: bg }]}>
                        <View style={[styles.statusDot, { backgroundColor: color }]} />
                        <Text style={[styles.statusText, { color }]}>{getFriendlyStatus(delivery.delivery_status)}</Text>
                      </View>
                    </View>
                    <View style={styles.viewButton}>
                      <Text style={styles.viewButtonText}>View</Text>
                      <Ionicons name="chevron-forward" size={p(13)} color={COLORS.green} />
                    </View>
                  </TouchableOpacity>
                );
              })
            ) : (
              <View style={styles.emptyDeliveries}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="bicycle-outline" size={p(28)} color={COLORS.textLight} />
                </View>
                <Text style={styles.emptyDeliveriesText}>No assigned deliveries</Text>
                <Text style={styles.emptyDeliveriesSubtext}>Check back later for new assignments</Text>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(28), gap: p(12) },

  // Header
  greetingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.yellow,
    paddingHorizontal: p(14),
    paddingTop: p(8),
    paddingBottom: p(14),
  },
  greetingLeft: { flex: 1, marginRight: p(12) },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  brandBadge: {
    width: p(20),
    height: p(20),
    borderRadius: p(5),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(6),
  },
  brandBadgeText: { color: COLORS.white, fontSize: p(12), lineHeight: p(16), fontFamily: 'Poppins-Bold' },
  greetingSmall: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: '#5A4A10' },
  greetingTitle: { fontSize: p(20), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(2) },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  bellButton: {
    width: p(38),
    height: p(38),
    borderRadius: p(19),
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatar: {
    width: p(38),
    height: p(38),
    borderRadius: p(19),
    backgroundColor: COLORS.text,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerAvatarImage: { width: '100%', height: '100%' },

  // Sections
  sectionTitle: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(4) },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: p(8), marginTop: p(4) },
  countBadge: {
    fontSize: p(11),
    fontFamily: 'Poppins-Bold',
    color: COLORS.textMuted,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(10),
    paddingHorizontal: p(8),
    paddingVertical: p(1),
    overflow: 'hidden',
    marginTop: p(4),
  },

  // Stats
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: p(10) },
  statCard: {
    width: '48.5%',
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(12),
    gap: p(4),
  },
  statIcon: {
    width: p(34),
    height: p(34),
    borderRadius: p(17),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(4),
  },
  statValue: { fontSize: p(22), fontFamily: 'Poppins-Bold', color: COLORS.text, lineHeight: p(28) },
  statLabel: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Quick actions
  quickActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(12),
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(12),
  },
  quickActionIcon: {
    width: p(40),
    height: p(40),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  quickActionSub: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Assigned deliveries
  deliveriesCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: p(14),
  },
  deliveryItem: { flexDirection: 'row', alignItems: 'center', gap: p(12), paddingVertical: p(12) },
  deliveryBorder: { borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  deliveryIcon: {
    width: p(40),
    height: p(40),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveryTitle: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: p(4) },
  deliverySubtitle: { flex: 1, fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: p(5),
    borderRadius: p(20),
    paddingHorizontal: p(8),
    paddingVertical: p(2),
    marginTop: p(4),
  },
  statusDot: { width: p(6), height: p(6), borderRadius: p(3) },
  statusText: { fontSize: p(10), fontFamily: 'Poppins-SemiBold' },
  viewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(2),
    borderWidth: 1,
    borderColor: '#CDEBD2',
    borderRadius: p(8),
    paddingHorizontal: p(10),
    paddingVertical: p(5),
  },
  viewButtonText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  emptyDeliveries: { alignItems: 'center', paddingVertical: p(26) },
  emptyIcon: {
    width: p(56),
    height: p(56),
    borderRadius: p(28),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyDeliveriesText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginTop: p(10) },
  emptyDeliveriesSubtext: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
});

export default DeliveryDashboardScreen;
