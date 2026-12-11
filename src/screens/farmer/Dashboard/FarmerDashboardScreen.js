import React, { useEffect, useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  RefreshControl,
  Image,
  StatusBar,
  Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { setStatusBarSpacerColor, clearStatusBarSpacerColor } from '../../../components/StatusBarSpacer';
import { fontSizes } from '../../../utils/fonts';
import { SkeletonLoader } from '../../../components';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';
import GradientBox from '../../../components/GradientBox';
import { useDispatch, useSelector } from 'react-redux';
import { fetchFarmerDashboard } from '../../../redux/slices/salesReportSlice';
import { fetchProfile } from '../../../redux/slices/profileSlice';
import { fetchFarmerOrders } from '../../../redux/slices/farmerOrdersSlice';

const HEADER_TOP_COLOR = '#D7F3E0';
const HEADER_BOTTOM_COLOR = '#EAF8EE';
// Earnings card background image
const EARNINGS_BG_IMAGE = require('../../../assets/vegebg.png');


const FarmerDashboardScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { dashboardData, dashboardLoading } = useSelector(state => state.salesReport);
  const { user } = useSelector(state => state.auth);
  const { profile } = useSelector(state => state.profile);
  const { orders } = useSelector(state => state.farmerOrders);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadDashboardData();
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadDashboardData();
    });
    return unsubscribe;
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      const applyHeader = () => {
        setStatusBarSpacerColor(HEADER_TOP_COLOR);
        StatusBar.setBarStyle('dark-content');
        if (Platform.OS === 'android') {
          StatusBar.setBackgroundColor(HEADER_TOP_COLOR);
        }
      };

      applyHeader();
      const rafId = requestAnimationFrame(applyHeader);
      const timerId = setTimeout(applyHeader, 50);

      return () => {
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
        clearStatusBarSpacerColor(HEADER_TOP_COLOR);
      };
    }, []),
  );

  const loadDashboardData = async () => {
    try {
      await Promise.all([
        dispatch(fetchFarmerDashboard()),
        dispatch(fetchProfile()),
        dispatch(fetchFarmerOrders()),
      ]);
    } catch (error) {
      console.log('Error loading dashboard data:', error);
    }
  };

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleQuickAction = (action) => {
    switch (action) {
      case 'addFarm':
        navigation.navigate('AddFarm');
        break;
      case 'addVegetable':
        navigation.navigate('AddVegetable');
        break;
      case 'viewOrders':
        navigation.navigate('Orders');
        break;
      case 'salesReport':
        navigation.navigate('SalesReport');
        break;
      case 'myFarms':
        navigation.navigate('MyFarms');
        break;
      case 'myVegetables':
        navigation.navigate('Vegetables');
        break;
      case 'withdrawalRequest':
        navigation.navigate('WithdrawalRequest');
        break;
      case 'advertisementManagement':
        navigation.navigate('AdvertisementManagement');
        break;
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const formatAmount = (value) => {
    const num = parseFloat(value) || 0;
    return num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const renderGreetingHeader = () => (
    <GradientBox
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
          <Text style={styles.brandName}>Kisan Grower</Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.bellButton} onPress={handleNotificationPress} activeOpacity={0.75}>
            <Ionicons name="notifications-outline" size={p(20)} color={COLORS.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerAvatar} onPress={() => navigation.navigate('Profile')} activeOpacity={0.75}>
            {profile?.profile_picture ? (
              <Image
                source={{ uri: `https://kisancart.in/storage/${profile.profile_picture}` }}
                style={styles.headerAvatarImage}
              />
            ) : (
              <Ionicons name="person-outline" size={p(19)} color={COLORS.text} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.greetingTextBlock}>
        <Text style={styles.greetingSmall}>{getGreeting()},</Text>
        <Text style={styles.greetingTitle} numberOfLines={1}>
          {user?.name || 'Farmer'}
        </Text>
      </View>
    </GradientBox>
  );

  const renderEarningsCard = () => {
    const data = dashboardData?.data || {};
    return (
      <View style={styles.earningsCard}>
        <Image
          source={EARNINGS_BG_IMAGE}
          style={styles.earningsBgImage}
          resizeMode="cover"
        />
        <LinearGradient
          colors={['#0B4A16', '#0B4A16', 'rgba(11, 74, 22, 0.75)', 'rgba(11, 74, 22, 0.25)']}
          locations={[0, 0.3, 0.5, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.earningsContent}>
          <Text style={styles.earningsLabel}>Total earnings</Text>
          <Text style={styles.earningsValue} numberOfLines={1} adjustsFontSizeToFit>
            ₹{formatAmount(data.total_earnings)}
          </Text>
          <View style={styles.earningsActions}>
            <TouchableOpacity
              style={styles.earningsButtonLight}
              onPress={() => handleQuickAction('withdrawalRequest')}
              activeOpacity={0.85}
            >
              <Ionicons name="wallet-outline" size={p(15)} color={COLORS.green} />
              <Text style={styles.earningsButtonLightText}>Withdraw</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const renderStatsCards = () => {
    const data = dashboardData?.data || {};
    const stats = [
      { label: 'Produce', value: data.total_vegetables || 0, icon: 'leaf-outline', color: COLORS.green, bg: COLORS.greenLight, action: 'myVegetables' },
      { label: 'Active', value: data.active_vegetables || 0, icon: 'checkmark', color: '#1565C0', bg: '#E3F2FD', action: 'myVegetables' },
      { label: 'Orders', value: data.orders_received || 0, icon: 'bag-outline', color: '#D97706', bg: '#FEF3C7', action: 'viewOrders' },
    ];
    return (
      <View style={styles.statsRow}>
        {stats.map(stat => (
          <TouchableOpacity
            key={stat.label}
            style={styles.statCard}
            onPress={() => handleQuickAction(stat.action)}
            activeOpacity={0.8}
          >
            <View style={[styles.statIcon, { backgroundColor: stat.bg }]}>
              <Ionicons name={stat.icon} size={p(16)} color={stat.color} />
            </View>
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  // Same actions as the previous dashboard
  const QUICK_ACTIONS = [
    { key: 'addFarm', label: 'Add farm', icon: 'location-outline', color: COLORS.green, bg: COLORS.greenLight },
    { key: 'addVegetable', label: 'Add Produce', icon: 'leaf-outline', color: COLORS.green, bg: COLORS.greenLight },
    { key: 'salesReport', label: 'Sales report', icon: 'bar-chart-outline', color: '#256FEF', bg: '#E8F0FE' },
    { key: 'withdrawalRequest', label: 'Withdraw', icon: 'wallet-outline', color: '#7C3AED', bg: '#F3E8FF' },
    { key: 'advertisementManagement', label: 'Advertisement', icon: 'megaphone-outline', color: '#D97706', bg: '#FEF3C7' },
  ];

  const renderQuickActions = () => (
    <View style={styles.sectionWrap}>
      <Text style={styles.sectionTitle}>Quick actions</Text>
      <View style={styles.sectionCard}>
        <View style={styles.actionsGrid}>
          {QUICK_ACTIONS.map(action => (
            <TouchableOpacity
              key={action.key}
              style={styles.actionTile}
              onPress={() => handleQuickAction(action.key)}
              activeOpacity={0.75}
            >
              <View style={[styles.actionIcon, { backgroundColor: action.bg }]}>
                <Ionicons name={action.icon} size={p(20)} color={action.color} />
              </View>
              <Text style={styles.actionText} numberOfLines={2}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderRecentOrders = () => {
    const recentOrder = orders?.[0];
    if (!recentOrder) return null;
    const orderDate = recentOrder.created_at
      ? new Date(recentOrder.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
      : '';
    const prettyStatus = (s = '') => s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

    return (
      <View style={styles.sectionWrap}>
        <View style={styles.recentHeader}>
          <Text style={styles.sectionTitleNoMargin}>Recent orders</Text>
          <TouchableOpacity onPress={() => handleQuickAction('viewOrders')} activeOpacity={0.7}>
            <Text style={styles.viewAllText}>View all</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.recentOrderCard}
          onPress={() => navigation.navigate('FarmerOrderDetails', { orderId: recentOrder.id })}
          activeOpacity={0.85}
        >
          <View style={styles.recentOrderTop}>
            <View style={styles.recentOrderIcon}>
              <Ionicons name="bag-outline" size={p(18)} color={COLORS.green} />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.recentOrderId}>Order #{recentOrder.id}</Text>
              <Text style={styles.recentOrderDate}>{orderDate}</Text>
            </View>
            <Text style={styles.recentOrderAmount}>₹{parseFloat(recentOrder.total_amount) || 0}</Text>
          </View>
          <View style={styles.recentOrderFooter}>
            <View style={styles.recentPills}>
              {recentOrder.delivery_status ? (
                <View style={styles.recentPill}>
                  <Text style={styles.recentPillText}>{prettyStatus(recentOrder.delivery_status)}</Text>
                </View>
              ) : null}
              {recentOrder.payment_status ? (
                <View style={[styles.recentPill, styles.recentPillAmber]}>
                  <Text style={[styles.recentPillText, styles.recentPillAmberText]}>
                    {prettyStatus(recentOrder.payment_status)}
                  </Text>
                </View>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={p(16)} color={COLORS.textLight} />
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  const renderTipCard = () => (
    <TouchableOpacity style={styles.tipCard} onPress={() => handleQuickAction('addVegetable')} activeOpacity={0.85}>
      <View style={styles.tipIcon}>
        <Ionicons name="camera-outline" size={p(22)} color="#8A5A00" />
      </View>
      <View style={styles.flex1}>
        <Text style={styles.tipTitle}>Sell faster with great photos</Text>
        <Text style={styles.tipText}>Fresh, clear photos help customers choose your produce.</Text>
      </View>
      <Ionicons name="chevron-forward" size={p(18)} color="#8A5A00" />
    </TouchableOpacity>
  );

  const renderSkeletonLoader = () => (
    <View style={styles.content}>
      <SkeletonLoader height={p(150)} width="100%" borderRadius={p(18)} />
      <View style={styles.skeletonStats}>
        {[1, 2, 3].map((index) => (
          <View key={index} style={styles.skeletonStatCard}>
            <SkeletonLoader height={p(30)} width={p(30)} borderRadius={p(15)} />
            <SkeletonLoader height={p(18)} width="60%" borderRadius={p(4)} />
            <SkeletonLoader height={p(12)} width="80%" borderRadius={p(4)} />
          </View>
        ))}
      </View>
      <SkeletonLoader height={p(18)} width="35%" borderRadius={p(4)} />
      <View style={styles.skeletonActions}>
        {[1, 2, 3, 4, 5].map((index) => (
          <SkeletonLoader key={index} height={p(78)} width="30%" borderRadius={p(14)} />
        ))}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {renderGreetingHeader()}

      {dashboardLoading && !dashboardData ? (
        renderSkeletonLoader()
      ) : (
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.green]} />}
        >
          {renderEarningsCard()}
          {renderStatsCards()}
          {renderQuickActions()}
          {renderTipCard()}
          {renderRecentOrders()}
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
  greetingTextBlock: { marginTop: p(18) },
  greetingSmall: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  greetingTitle: { fontSize: p(22), lineHeight: p(30), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(2) },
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

  // Earnings
  earningsCard: {
    borderRadius: p(16),
    overflow: 'hidden',
    minHeight: p(150),
    backgroundColor: '#0B4A16',
  },
  earningsBgImage: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '75%',
    height: '100%',
  },
  earningsContent: { padding: p(18), justifyContent: 'space-between' },
  earningsLabel: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: '#D4F5DA' },
  earningsValue: { fontSize: p(28), fontFamily: 'Poppins-Bold', color: COLORS.white, lineHeight: p(36), marginTop: p(2) },
  earningsActions: { flexDirection: 'row', marginTop: p(18) },
  earningsButtonLight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(38),
    paddingHorizontal: p(18),
    borderRadius: p(10),
    backgroundColor: COLORS.white,
  },
  earningsButtonLightText: { fontSize: p(12), fontFamily: 'Poppins-Bold', color: COLORS.green },

  // Stats
  statsRow: { flexDirection: 'row', gap: p(10) },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(12),
  },
  statIcon: {
    width: p(32),
    height: p(32),
    borderRadius: p(10),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(10),
  },
  statValue: { fontSize: p(20), fontFamily: 'Poppins-Bold', color: COLORS.text, lineHeight: p(26) },
  statLabel: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Quick actions
  sectionWrap: { gap: p(10) },
  sectionCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: p(14),
    paddingHorizontal: p(8),
  },
  sectionTitle: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text },
  sectionTitleNoMargin: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text },
  // 3 per row; the last row (2 tiles) is centered
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: p(14) },
  actionTile: { width: '33.333%', alignItems: 'center', paddingHorizontal: p(4) },
  actionIcon: {
    width: p(46),
    height: p(46),
    borderRadius: p(13),
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    marginTop: p(6),
    fontSize: p(11),
    lineHeight: p(14),
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    textAlign: 'center',
  },

  // Tip
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(12),
    backgroundColor: '#FFF9EE',
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: '#F3E3C3',
    padding: p(14),
  },
  tipIcon: {
    width: p(42),
    height: p(42),
    borderRadius: p(12),
    backgroundColor: '#FCE9C2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTitle: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: '#5A3A00' },
  tipText: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: '#8A5A00' },

  // Recent orders
  recentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  viewAllText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  recentOrderCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(14),
  },
  recentOrderTop: { flexDirection: 'row', alignItems: 'center' },
  recentOrderIcon: {
    width: p(40),
    height: p(40),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(12),
  },
  recentOrderId: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.text },
  recentOrderDate: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  recentOrderAmount: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.green },
  recentOrderFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: p(12),
    paddingTop: p(10),
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  recentPills: { flexDirection: 'row', flexWrap: 'wrap', gap: p(6) },
  recentPill: {
    backgroundColor: COLORS.bg,
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(4),
  },
  recentPillText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  recentPillAmber: { backgroundColor: '#FFF6E5' },
  recentPillAmberText: { color: '#B7791F' },

  // Skeleton
  skeletonStats: { flexDirection: 'row', gap: p(10) },
  skeletonStatCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(12),
    gap: p(8),
  },
  skeletonActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: p(12) },
});

export default FarmerDashboardScreen;
