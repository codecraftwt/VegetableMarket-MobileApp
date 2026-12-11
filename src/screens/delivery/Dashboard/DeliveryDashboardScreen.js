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
import LinearGradient from 'react-native-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { SkeletonLoader } from '../../../components';
import { setStatusBarSpacerColor, clearStatusBarSpacerColor } from '../../../components/StatusBarSpacer';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fetchDeliveryDashboard } from '../../../redux/slices/deliveryDashboardSlice';

const HEADER_TOP_COLOR = '#D7F3E0';
const HEADER_BOTTOM_COLOR = '#EAF8EE';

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

      const applyHeader = () => {
        setStatusBarSpacerColor(HEADER_TOP_COLOR);
        StatusBar.setBarStyle('dark-content');
        if (Platform.OS === 'android') {
          StatusBar.setBackgroundColor(HEADER_TOP_COLOR);
        }
      };
      applyHeader();
      const timerId = setTimeout(applyHeader, 50);

      return () => {
        clearTimeout(timerId);
        clearStatusBarSpacerColor(HEADER_TOP_COLOR);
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
    <LinearGradient
      colors={[HEADER_TOP_COLOR, HEADER_BOTTOM_COLOR]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.greetingHeader}
    >
      <View style={styles.headerTopRow}>
        <View style={styles.brandRow}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandBadgeText}>K</Text>
          </View>
          <Text style={styles.brandName}>Kisan Partner</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.bellButton} onPress={handleNotificationPress} activeOpacity={0.75}>
            <Ionicons name="notifications-outline" size={p(20)} color={COLORS.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerAvatar} onPress={() => handleQuickAction('profile')} activeOpacity={0.75}>
            {user?.profile_image ? (
              <Image source={{ uri: `https://kisancart.in/storage/${user.profile_image}` }} style={styles.headerAvatarImage} />
            ) : (
              <Ionicons name="person-outline" size={p(19)} color={COLORS.text} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.greetingBottomRow}>
        <View style={styles.flex1}>
          <Text style={styles.greetingSmall}>{getGreeting()},</Text>
          <Text style={styles.greetingTitle} numberOfLines={1}>
            {user?.name || 'Delivery Partner'}
          </Text>
        </View>
        <View style={styles.onlinePill}>
          <View style={styles.onlineDot} />
          <Text style={styles.onlineText}>You're online</Text>
        </View>
      </View>
    </LinearGradient>
  );

  const renderProgressHero = () => {
    const total = Number(dashboardData?.total_deliveries) || 0;
    const completed = Number(dashboardData?.completed_deliveries) || 0;
    const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
    const size = p(64);
    const strokeWidth = p(6);
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (pct / 100) * circumference;

    return (
      <LinearGradient
        colors={['#0A6B1B', COLORS.green]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.progressHeroCard}
      >
        <View style={styles.flex1}>
          <Text style={styles.progressHeroLabel}>Today's progress</Text>
          <View style={styles.progressHeroCountRow}>
            <Text style={styles.progressHeroValue}>{completed}</Text>
            <Text style={styles.progressHeroTotal}>/{total}</Text>
          </View>
          <Text style={styles.progressHeroSub}>deliveries completed</Text>
        </View>

        <View style={styles.progressRingWrap}>
          {/* Rotate the whole SVG via a view transform — Circle's rotation/origin props render
              differently on iOS, which misplaced the arc's start point */}
          <Svg width={size} height={size} style={styles.progressRingSvg}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={strokeWidth}
              fill="none"
            />
            {pct > 0 && (
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke="#B7F4C2"
                strokeWidth={strokeWidth}
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="none"
              />
            )}
          </Svg>
          <View style={styles.progressRingTextWrap}>
            <Text style={styles.progressRingText}>{pct}%</Text>
          </View>
        </View>
      </LinearGradient>
    );
  };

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
          {renderProgressHero()}

          {/* Overview */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Overview</Text>
            <View style={styles.todayPill}>
              <Text style={styles.todayPillText}>Today</Text>
            </View>
          </View>
          <View style={styles.statsRow}>
            {renderStatsCard('Total deliveries', dashboardData?.total_deliveries || '0', 'bicycle-outline',
              COLORS.green, COLORS.greenLight, () => handleQuickAction('deliveries'))}
            {renderStatsCard('Pending', dashboardData?.pending_deliveries || '0', 'time-outline',
              '#D97706', '#FEF3C7', () => handleQuickAction('deliveries'))}
            {renderStatsCard('Completed', dashboardData?.completed_deliveries || '0', 'checkmark',
              '#256FEF', '#E8F0FE', () => handleQuickAction('todaysTask'))}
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
  content: { padding: p(14), paddingTop: p(18), paddingBottom: p(28), gap: p(16) },

  // Header
  greetingHeader: {
    paddingHorizontal: p(16),
    paddingTop: p(14),
    paddingBottom: p(22),
    borderBottomLeftRadius: p(20),
    borderBottomRightRadius: p(20),
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(12, 131, 31, 0.08)',
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  brandBadge: {
    width: p(24),
    height: p(24),
    borderRadius: p(6),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(8),
  },
  brandBadgeText: { color: COLORS.white, fontSize: p(13), lineHeight: p(17), fontFamily: 'Poppins-Bold' },
  brandName: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text },
  greetingBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: p(18),
    gap: p(10),
  },
  greetingSmall: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  greetingTitle: { fontSize: p(22), lineHeight: p(30), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(2) },
  onlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.white,
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(5),
    borderWidth: 1,
    borderColor: 'rgba(12, 131, 31, 0.14)',
  },
  onlineDot: { width: p(7), height: p(7), borderRadius: p(4), backgroundColor: COLORS.green },
  onlineText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  bellButton: {
    width: p(38),
    height: p(38),
    borderRadius: p(19),
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatar: {
    width: p(38),
    height: p(38),
    borderRadius: p(19),
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  headerAvatarImage: { width: '100%', height: '100%' },

  // Progress hero
  progressHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: p(16),
    padding: p(18),
  },
  progressHeroLabel: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-SemiBold', color: '#CFF5D6' },
  progressHeroCountRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: p(4) },
  progressHeroValue: { fontSize: p(30), fontFamily: 'Poppins-Bold', color: COLORS.white, lineHeight: p(36) },
  progressHeroTotal: { fontSize: p(16), lineHeight: p(22), fontFamily: 'Poppins-SemiBold', color: '#B7F4C2', marginLeft: p(2), marginBottom: p(4) },
  progressHeroSub: { fontSize: p(11), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: '#CFF5D6', marginTop: p(2) },
  progressRingWrap: { position: 'relative', alignItems: 'center', justifyContent: 'center', marginLeft: p(12) },
  progressRingSvg: { transform: [{ rotate: '-90deg' }] },
  progressRingTextWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  progressRingText: { fontSize: p(13), lineHeight: p(18), fontFamily: 'Poppins-Bold', color: COLORS.white, textAlign: 'center', includeFontPadding: false },

  // Sections
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: p(4) },
  sectionTitle: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(4) },
  todayPill: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    paddingHorizontal: p(10),
    paddingVertical: p(3),
  },
  todayPillText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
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
  statsRow: { flexDirection: 'row', gap: p(10) },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: p(10) },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(12),
    gap: p(4),
  },
  statIcon: {
    width: p(32),
    height: p(32),
    borderRadius: p(10),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(4),
  },
  statValue: { fontSize: p(20), fontFamily: 'Poppins-Bold', color: COLORS.text, lineHeight: p(26) },
  statLabel: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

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
