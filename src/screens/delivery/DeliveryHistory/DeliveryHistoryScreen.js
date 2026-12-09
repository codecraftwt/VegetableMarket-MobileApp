import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import CustomerHeader from '../../../components/CustomerHeader';
import { SkeletonLoader } from '../../../components';
import Icon from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { fetchDeliveryHistory } from '../../../redux/slices/deliveryHistorySlice';

const DeliveryHistoryScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { deliveries, loading } = useSelector(state => state.deliveryHistory);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredDeliveries, setFilteredDeliveries] = useState([]);
  const [selectedFilter, setSelectedFilter] = useState('all');

  useFocusEffect(
    React.useCallback(() => {
      loadDeliveryHistory();
    }, [])
  );

  useEffect(() => {
    filterDeliveries();
  }, [searchQuery, selectedFilter, deliveries]);

  const loadDeliveryHistory = async () => {
    try {
      await dispatch(fetchDeliveryHistory());
    } catch (error) {
      console.log('Error loading delivery history:', error);
    }
  };

  const filterDeliveries = () => {
    let filtered = deliveries || [];

    // Filter by status
    if (selectedFilter !== 'all') {
      filtered = filtered.filter(delivery => {
        const status = delivery?.delivery_status?.toLowerCase();

        return status === selectedFilter || (selectedFilter === 'delivered' && status === 'completed');
      });
    }

    // Filter by search query
    if (searchQuery.trim()) {
      filtered = filtered.filter(delivery =>
        delivery.id.toString().toLowerCase().includes(searchQuery.toLowerCase()) ||
        (delivery.customer && delivery.customer.name.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }

    setFilteredDeliveries(filtered);
  };

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleDeliveryPress = (delivery) => {
    // Navigate to delivery details
    console.log('Delivery pressed:', delivery);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'delivered':
      case 'completed':
        return COLORS.green;
      case 'cancelled':
        return COLORS.red;
      case 'failed':
        return COLORS.textMuted;
      default:
        return COLORS.textMuted;
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'delivered':
      case 'completed':
        return 'Delivered';
      case 'cancelled':
        return 'Cancelled';
      case 'failed':
        return 'Failed';
      default:
        return 'Unknown';
    }
  };

  const renderStars = (rating) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Icon
          key={i}
          name="star"
          size={p(12)}
          color={i <= rating ? '#D9822B' : '#e9ecef'}
        />
      );
    }
    return stars;
  };

  const softBg = (color) =>
    ({ [COLORS.green]: COLORS.greenLight, [COLORS.red]: '#FDECEE' }[color] || COLORS.bg);

  const prettyText = (value = '') =>
    String(value || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  const renderSearchBar = () => (
    <View style={styles.searchInputContainer}>
      <Icon name="search-outline" size={p(18)} color={COLORS.textMuted} />
      <TextInput
        style={styles.searchInput}
        placeholder="Search by order ID or customer"
        placeholderTextColor={COLORS.textLight}
        value={searchQuery}
        onChangeText={setSearchQuery}
      />
      {searchQuery.length > 0 && (
        <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
          <Icon name="close-circle" size={p(18)} color={COLORS.textLight} />
        </TouchableOpacity>
      )}
    </View>
  );

  const renderFilterButtons = () => (
    <View style={styles.filterContainer}>
      {['all', 'delivered', 'cancelled'].map((filter) => {
        const active = selectedFilter === filter;
        return (
          <TouchableOpacity
            key={filter}
            style={[styles.filterButton, active && styles.activeFilterButton]}
            onPress={() => setSelectedFilter(filter)}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterButtonText, active && styles.activeFilterButtonText]}>
              {filter === 'all' ? 'All' : getStatusText(filter)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderDeliveryCard = (delivery) => {
    const customerName = delivery.customer ? delivery.customer.name : 'Customer';
    const customerPhone = delivery.customer ? delivery.customer.phone : 'N/A';
    const quantities = (delivery.order_items || []).map(item => `${item.quantity_kg} kg`);

    const deliveryAssignment = delivery.delivery_assignments && delivery.delivery_assignments.length > 0
      ? delivery.delivery_assignments[0]
      : null;

    const dateSource = deliveryAssignment && deliveryAssignment.delivered_time
      ? deliveryAssignment.delivered_time
      : delivery.created_at;
    const deliveryDate = new Date(dateSource).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const deliveryTime = deliveryAssignment && deliveryAssignment.delivered_time
      ? new Date(deliveryAssignment.delivered_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : null;

    const color = getStatusColor(delivery.delivery_status);

    return (
      <TouchableOpacity
        key={delivery.id}
        style={styles.deliveryCard}
        onPress={() => handleDeliveryPress(delivery)}
        activeOpacity={0.85}
      >
        <View style={styles.cardTop}>
          <View style={styles.orderIcon}>
            <Icon name="receipt-outline" size={p(18)} color={COLORS.green} />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.orderId}>Order #{delivery.id}</Text>
            <View style={styles.metaRow}>
              <Icon name="calendar-outline" size={p(12)} color={COLORS.textMuted} />
              <Text style={styles.metaText}>{deliveryDate}{deliveryTime ? ` • ${deliveryTime}` : ''}</Text>
            </View>
          </View>
          <Text style={styles.totalAmount}>₹{delivery.total_amount}</Text>
        </View>

        <View style={styles.infoBox}>
          <View style={styles.customerRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(customerName || '?').charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.flex1}>
              <Text style={styles.customerName} numberOfLines={1}>{customerName}</Text>
              <View style={styles.metaRow}>
                <Icon name="call-outline" size={p(12)} color={COLORS.textMuted} />
                <Text style={styles.metaText}>{customerPhone}</Text>
              </View>
            </View>
          </View>
          <View style={styles.metaRow}>
            <Icon name="card-outline" size={p(13)} color={COLORS.textMuted} />
            <Text style={styles.metaText}>
              {prettyText(delivery.payment_method)} • {prettyText(delivery.payment_status)}
            </Text>
          </View>
        </View>

        {quantities.length > 0 && (
          <View style={styles.itemsWrap}>
            {quantities.map((q, i) => (
              <View key={i} style={styles.itemChip}>
                <Icon name="cube-outline" size={p(11)} color={COLORS.textMuted} />
                <Text style={styles.itemChipText}>{q}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.pillsRow}>
          <View style={[styles.statusPill, { backgroundColor: softBg(color) }]}>
            <View style={[styles.statusDot, { backgroundColor: color }]} />
            <Text style={[styles.statusText, { color }]}>{getStatusText(delivery.delivery_status)}</Text>
          </View>
        </View>

        {delivery.delivery_status === 'delivered' && (
          <View style={styles.deliveredBar}>
            <Icon name="checkmark-circle" size={p(16)} color={COLORS.green} />
            <Text style={styles.deliveredText} numberOfLines={1}>
              Successfully delivered
              {deliveryAssignment && deliveryAssignment.delivered_time
                ? ` • ${new Date(deliveryAssignment.delivered_time).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
                : ''}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderStatsSummary = () => {
    const totalDeliveries = deliveries ? deliveries.length : 0;
    const completedDeliveries = deliveries
      ? deliveries.filter(d => ['delivered', 'completed'].includes(d?.delivery_status?.toLowerCase())).length
      : 0;
    const cancelledDeliveries = deliveries ? deliveries.filter(d => d.delivery_status === 'cancelled').length : 0;
    const totalRevenue = deliveries ? deliveries.reduce((sum, d) => sum + parseFloat(d.total_amount || 0), 0) : 0;

    const stats = [
      { label: 'Total', value: totalDeliveries, color: COLORS.text },
      { label: 'Delivered', value: completedDeliveries, color: COLORS.green },
      { label: 'Cancelled', value: cancelledDeliveries, color: COLORS.red },
      { label: 'Revenue', value: `₹${totalRevenue.toFixed(0)}`, color: COLORS.text },
    ];

    return (
      <View style={styles.statsContainer}>
        {stats.map(stat => (
          <View key={stat.label} style={styles.statItem}>
            <Text style={[styles.statValue, { color: stat.color }]} numberOfLines={1} adjustsFontSizeToFit>
              {stat.value}
            </Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Delivery History"
        showBackButton={true}
        showNotification={true}
        onBackPress={handleBackPress}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      {loading ? (
        <View style={styles.content}>
          <SkeletonLoader height={p(72)} width="100%" borderRadius={p(16)} />
          {[1, 2, 3].map((index) => (
            <View key={index} style={styles.deliveryCard}>
              <SkeletonLoader height={p(18)} width="45%" borderRadius={p(4)} />
              <SkeletonLoader height={p(60)} width="100%" borderRadius={p(12)} />
              <SkeletonLoader height={p(14)} width="35%" borderRadius={p(4)} />
            </View>
          ))}
        </View>
      ) : (
        <ScrollView style={styles.flex1} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {renderStatsSummary()}
          {renderSearchBar()}
          {renderFilterButtons()}

          {filteredDeliveries.length > 0 ? (
            filteredDeliveries.map(renderDeliveryCard)
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconContainer}>
                <Icon name="time-outline" size={p(36)} color={COLORS.green} />
              </View>
              <Text style={styles.emptyText}>No delivery history found</Text>
              <Text style={styles.emptySubtext}>
                {searchQuery ? 'Try adjusting your search' : 'No deliveries completed yet'}
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(28), gap: p(12) },

  // Stats
  statsContainer: {
    flexDirection: 'row',
    gap: p(8),
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(10),
  },
  statItem: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, borderRadius: p(12), paddingVertical: p(10), paddingHorizontal: p(4) },
  statValue: { fontSize: p(16), fontFamily: 'Poppins-Bold' },
  statLabel: { fontSize: p(10), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Search + filters
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: p(12),
    height: p(46),
  },
  searchInput: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-Regular', color: COLORS.text, paddingVertical: 0 },
  filterContainer: { flexDirection: 'row', gap: p(8) },
  filterButton: {
    paddingHorizontal: p(16),
    paddingVertical: p(7),
    borderRadius: p(20),
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  activeFilterButton: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  filterButtonText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  activeFilterButtonText: { color: COLORS.white },

  // Card
  deliveryCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(14),
    gap: p(12),
  },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  orderIcon: {
    width: p(40),
    height: p(40),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(12),
  },
  orderId: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: p(5) },
  metaText: { flexShrink: 1, fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  totalAmount: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.green, marginLeft: p(8) },
  infoBox: { backgroundColor: COLORS.bg, borderRadius: p(12), padding: p(10), gap: p(8) },
  customerRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: p(34),
    height: p(34),
    borderRadius: p(17),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  avatarText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.green },
  customerName: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  itemsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: p(6) },
  itemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(20),
    paddingHorizontal: p(9),
    paddingVertical: p(3),
  },
  itemChipText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  pillsRow: { flexDirection: 'row', alignItems: 'center' },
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
  deliveredBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.greenLight,
    borderRadius: p(10),
    paddingHorizontal: p(10),
    paddingVertical: p(8),
  },
  deliveredText: { flex: 1, fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },

  // Empty
  emptyContainer: { alignItems: 'center', paddingVertical: p(40) },
  emptyIconContainer: {
    width: p(80),
    height: p(80),
    borderRadius: p(40),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(14) },
  emptySubtext: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(2) },
});

export default DeliveryHistoryScreen;
