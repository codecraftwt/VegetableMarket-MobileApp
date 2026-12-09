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
import { setStatusBarSpacerColor, DEFAULT_STATUS_BAR_COLOR } from '../../../components/StatusBarSpacer';
import { fontSizes } from '../../../utils/fonts';
import { SkeletonLoader } from '../../../components';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';
import { useDispatch, useSelector } from 'react-redux';
import { fetchFarmerDashboard } from '../../../redux/slices/salesReportSlice';
import { fetchProfile } from '../../../redux/slices/profileSlice';


const FarmerDashboardScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { dashboardData, dashboardLoading } = useSelector(state => state.salesReport);
  const { user } = useSelector(state => state.auth);
  const { profile } = useSelector(state => state.profile);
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
      const applyYellow = () => {
        setStatusBarSpacerColor(COLORS.yellow);
        StatusBar.setBarStyle('dark-content');
        if (Platform.OS === 'android') {
          StatusBar.setBackgroundColor(COLORS.yellow);
        }
      };

      applyYellow();
      const rafId = requestAnimationFrame(applyYellow);
      const timerId = setTimeout(applyYellow, 50);

      return () => {
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
        setStatusBarSpacerColor(null);
        StatusBar.setBarStyle('light-content');
        if (Platform.OS === 'android') {
          StatusBar.setBackgroundColor(DEFAULT_STATUS_BAR_COLOR);
        }
      };
    }, []),
  );

  const loadDashboardData = async () => {
    try {
      await Promise.all([
        dispatch(fetchFarmerDashboard()),
        dispatch(fetchProfile())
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
    <View style={styles.greetingHeader}>
      <View style={styles.greetingLeft}>
        <View style={styles.brandRow}>
          <View style={styles.brandBadge}>
            <Text style={styles.brandBadgeText}>K</Text>
          </View>
          <Text style={styles.greetingSmall}>{getGreeting()}</Text>
        </View>
        <Text style={styles.greetingTitle} numberOfLines={1}>
          {user?.name || 'Farmer'}
        </Text>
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
            <Ionicons name="person-outline" size={p(20)} color={COLORS.white} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderEarningsCard = () => {
    const data = dashboardData?.data || {};
    return (
      <View style={styles.earningsCard}>
        <LinearGradient
          colors={['#10A32D', COLORS.greenDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.earningsTop}>
          <View style={styles.flex1}>
            <Text style={styles.earningsLabel}>Total earnings</Text>
            <Text style={styles.earningsValue} numberOfLines={1} adjustsFontSizeToFit>
              ₹{formatAmount(data.total_earnings)}
            </Text>
          </View>
          <View style={styles.earningsIcon}>
            <Ionicons name="wallet-outline" size={p(22)} color={COLORS.white} />
          </View>
        </View>
        <View style={styles.earningsActions}>
          <TouchableOpacity
            style={styles.earningsButtonLight}
            onPress={() => handleQuickAction('withdrawalRequest')}
            activeOpacity={0.85}
          >
            <Ionicons name="arrow-down-circle-outline" size={p(16)} color={COLORS.green} />
            <Text style={styles.earningsButtonLightText}>Withdraw</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.earningsButtonGhost}
            onPress={() => handleQuickAction('salesReport')}
            activeOpacity={0.85}
          >
            <Ionicons name="bar-chart-outline" size={p(16)} color={COLORS.white} />
            <Text style={styles.earningsButtonGhostText}>Sales report</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderStatsCards = () => {
    const data = dashboardData?.data || {};
    const stats = [
      { label: 'Vegetables', value: data.total_vegetables || 0, icon: 'leaf-outline', color: COLORS.green, bg: COLORS.greenLight, action: 'myVegetables' },
      { label: 'Active', value: data.active_vegetables || 0, icon: 'flash-outline', color: '#1565C0', bg: '#E3F2FD', action: 'myVegetables' },
      { label: 'Orders', value: data.orders_received || 0, icon: 'receipt-outline', color: '#B7791F', bg: '#FFF6E5', action: 'viewOrders' },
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
    { key: 'addFarm', label: 'Add farm', icon: 'location-outline', color: '#BF360C', bg: '#FBE9E7' },
    { key: 'addVegetable', label: 'Add vegetable', icon: 'leaf-outline', color: COLORS.green, bg: COLORS.greenLight },
    { key: 'salesReport', label: 'Sales report', icon: 'bar-chart-outline', color: '#1565C0', bg: '#E3F2FD' },
    { key: 'withdrawalRequest', label: 'Request withdrawal', icon: 'cash-outline', color: '#00838F', bg: '#E0F7FA' },
    { key: 'advertisementManagement', label: 'Advertisement', icon: 'megaphone-outline', color: '#6A1B9A', bg: '#F3E5F5' },
  ];

  const renderQuickActions = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Quick actions</Text>
      <View style={styles.actionsGrid}>
        {QUICK_ACTIONS.map(action => (
          <TouchableOpacity
            key={action.key}
            style={styles.actionTile}
            onPress={() => handleQuickAction(action.key)}
            activeOpacity={0.75}
          >
            <View style={[styles.actionIcon, { backgroundColor: action.bg }]}>
              <Ionicons name={action.icon} size={p(22)} color={action.color} />
            </View>
            <Text style={styles.actionText} numberOfLines={2}>{action.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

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
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(28), gap: p(14) },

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

  // Earnings
  earningsCard: { borderRadius: p(18), padding: p(18), overflow: 'hidden' },
  earningsTop: { flexDirection: 'row', alignItems: 'center' },
  earningsLabel: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: '#CFF5D6' },
  earningsValue: { fontSize: p(30), fontFamily: 'Poppins-Bold', color: COLORS.white, lineHeight: p(38) },
  earningsIcon: {
    width: p(46),
    height: p(46),
    borderRadius: p(23),
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  earningsActions: { flexDirection: 'row', gap: p(10), marginTop: p(16) },
  earningsButtonLight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(42),
    borderRadius: p(10),
    backgroundColor: COLORS.white,
  },
  earningsButtonLightText: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.green },
  earningsButtonGhost: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(42),
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  earningsButtonGhostText: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.white },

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
    width: p(30),
    height: p(30),
    borderRadius: p(15),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(8),
  },
  statValue: { fontSize: p(20), fontFamily: 'Poppins-Bold', color: COLORS.text, lineHeight: p(26) },
  statLabel: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Quick actions
  section: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(14),
  },
  sectionTitle: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text, marginBottom: p(12) },
  // 3 per row; the last row (2 tiles) is centered
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: p(16) },
  actionTile: { width: '33.333%', alignItems: 'center', paddingHorizontal: p(4) },
  actionIcon: {
    width: p(50),
    height: p(50),
    borderRadius: p(14),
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
    backgroundColor: '#FFF6E5',
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: '#F7DFAE',
    padding: p(14),
  },
  tipIcon: {
    width: p(44),
    height: p(44),
    borderRadius: p(22),
    backgroundColor: '#FCE9C2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTitle: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: '#5A3A00' },
  tipText: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: '#8A5A00' },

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
