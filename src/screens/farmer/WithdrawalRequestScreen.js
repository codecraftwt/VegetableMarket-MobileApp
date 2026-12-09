import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import CustomerHeader from '../../components/CustomerHeader';
import SkeletonLoader from '../../components/SkeletonLoader';
import { p } from '../../utils/Responsive';
import { COLORS } from '../../utils/theme';
import { useSelector, useDispatch } from 'react-redux';
import { fetchWalletDetails, selectWalletData, selectWalletLoading } from '../../redux/slices/walletSlice';

// Soft pill colors: [text, background]
const STATUS_TONES = {
  pending: ['#B7791F', '#FFF6E5'],
  processing: ['#1565C0', '#E3F2FD'],
  approved: [COLORS.green, COLORS.greenLight],
  completed: [COLORS.green, COLORS.greenLight],
  paid: [COLORS.green, COLORS.greenLight],
  rejected: [COLORS.red, '#FDECEE'],
  failed: [COLORS.red, '#FDECEE'],
};
const getTone = (status) => STATUS_TONES[(status || '').toLowerCase()] || [COLORS.textMuted, COLORS.bg];

const formatAmount = (value) =>
  (parseFloat(value) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value); // API may already send a formatted date
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const prettyStatus = (status = '') => status.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());

const WithdrawalRequestScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const walletData = useSelector(selectWalletData);
  const loading = useSelector(selectWalletLoading);

  useEffect(() => {
    dispatch(fetchWalletDetails());
  }, [dispatch]);

  // Initial state is zeros/[], so treat "loading with nothing yet" as the first load
  const isFirstLoad =
    loading && !Number(walletData?.totalEarnings) && !Number(walletData?.availableBalance) && !walletData?.withdrawals?.length;

  const handleRefresh = () => {
    dispatch(fetchWalletDetails());
  };

  const handleRequestWithdrawal = () => {
    navigation.navigate('WithdrawalForm');
  };

  const renderWalletSummary = () => {
    if (isFirstLoad) {
      return <SkeletonLoader width="100%" height={p(210)} borderRadius={p(16)} />;
    }

    return (
      <View style={styles.card}>
        <View style={styles.balanceTop}>
          <View style={styles.balanceIcon}>
            <Ionicons name="wallet-outline" size={p(18)} color={COLORS.green} />
          </View>
          <Text style={styles.balanceLabel}>Available balance</Text>
        </View>
        <Text style={styles.balanceValue} numberOfLines={1} adjustsFontSizeToFit>
          ₹{formatAmount(walletData.availableBalance)}
        </Text>

        <View style={styles.statsRow}>
          <View style={styles.statTile}>
            <View style={[styles.statIcon, { backgroundColor: COLORS.greenLight }]}>
              <Ionicons name="trending-up-outline" size={p(15)} color={COLORS.green} />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.statValue} numberOfLines={1}>₹{formatAmount(walletData.totalEarnings)}</Text>
              <Text style={styles.statLabel}>Total earnings</Text>
            </View>
          </View>
          <View style={styles.statTile}>
            <View style={[styles.statIcon, { backgroundColor: '#FFF6E5' }]}>
              <Ionicons name="arrow-up-outline" size={p(15)} color="#D9822B" />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.statValue} numberOfLines={1}>₹{formatAmount(walletData.totalWithdraw)}</Text>
              <Text style={styles.statLabel}>Withdrawn</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.requestButton} onPress={handleRequestWithdrawal} activeOpacity={0.85}>
          <Ionicons name="arrow-down-circle-outline" size={p(18)} color={COLORS.white} />
          <Text style={styles.requestButtonText}>Request withdrawal</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderWithdrawalHistory = () => {
    if (isFirstLoad) {
      return <SkeletonLoader width="100%" height={p(220)} borderRadius={p(16)} />;
    }

    const withdrawals = walletData.withdrawals || [];

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardIcon}>
            <Ionicons name="time-outline" size={p(16)} color={COLORS.green} />
          </View>
          <Text style={styles.cardTitle}>Withdrawal history</Text>
          {withdrawals.length > 0 && <Text style={styles.countBadge}>{withdrawals.length}</Text>}
        </View>

        {withdrawals.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="receipt-outline" size={p(28)} color={COLORS.textLight} />
            </View>
            <Text style={styles.emptyText}>No withdrawals yet</Text>
            <Text style={styles.emptySubtext}>Your withdrawal requests will appear here</Text>
          </View>
        ) : (
          withdrawals.map((withdrawal, index) => {
            const [color, bg] = getTone(withdrawal.status);
            const isUpi = withdrawal.account_type === 'vpa';
            return (
              <View key={withdrawal.id || index} style={[styles.historyItem, index > 0 && styles.historyBorder]}>
                <View style={styles.historyIcon}>
                  <Ionicons name={isUpi ? 'phone-portrait-outline' : 'business-outline'} size={p(17)} color={COLORS.text} />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.historyAmount}>₹{formatAmount(withdrawal.amount)}</Text>
                  <Text style={styles.historyMeta} numberOfLines={1}>
                    {isUpi ? 'UPI' : 'Bank account'} • {formatDate(withdrawal.created_at)}
                  </Text>
                </View>
                <View style={styles.historyRight}>
                  <View style={[styles.statusPill, { backgroundColor: bg }]}>
                    <View style={[styles.statusDot, { backgroundColor: color }]} />
                    <Text style={[styles.statusText, { color }]}>{prettyStatus(withdrawal.status)}</Text>
                  </View>
                  {withdrawal.total_amount ? (
                    <Text style={styles.finalAmount}>Final ₹{formatAmount(withdrawal.total_amount)}</Text>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <CustomerHeader title="Wallet" onBackPress={() => navigation.goBack()} showBackButton={true} />

      <ScrollView
        style={styles.flex1}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading && !isFirstLoad} onRefresh={handleRefresh} colors={[COLORS.green]} />}
        showsVerticalScrollIndicator={false}
      >
        {renderWalletSummary()}
        {renderWithdrawalHistory()}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(28), gap: p(14) },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
  },

  // Balance
  balanceTop: { flexDirection: 'row', alignItems: 'center' },
  balanceIcon: {
    width: p(32),
    height: p(32),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  balanceLabel: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  balanceValue: { fontSize: p(32), lineHeight: p(40), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(10) },
  statsRow: { flexDirection: 'row', gap: p(10), marginTop: p(14) },
  statTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    padding: p(10),
  },
  statIcon: { width: p(32), height: p(32), borderRadius: p(16), alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.text },
  statLabel: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  requestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(48),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
    marginTop: p(16),
  },
  requestButtonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },

  // History
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: p(6) },
  cardIcon: {
    width: p(32),
    height: p(32),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  cardTitle: { flex: 1, fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  countBadge: {
    fontSize: p(11),
    fontFamily: 'Poppins-Bold',
    color: COLORS.textMuted,
    backgroundColor: COLORS.bg,
    borderRadius: p(10),
    paddingHorizontal: p(8),
    paddingVertical: p(2),
    overflow: 'hidden',
  },
  historyItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: p(12) },
  historyBorder: { borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  historyIcon: {
    width: p(38),
    height: p(38),
    borderRadius: p(12),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(12),
  },
  historyAmount: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  historyMeta: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  historyRight: { alignItems: 'flex-end', gap: p(4), marginLeft: p(8) },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(5),
    borderRadius: p(20),
    paddingHorizontal: p(9),
    paddingVertical: p(3),
  },
  statusDot: { width: p(6), height: p(6), borderRadius: p(3) },
  statusText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold' },
  finalAmount: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },

  emptyState: { alignItems: 'center', paddingVertical: p(24) },
  emptyIcon: {
    width: p(60),
    height: p(60),
    borderRadius: p(30),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginTop: p(10) },
  emptySubtext: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
});

export default WithdrawalRequestScreen;
