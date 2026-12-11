import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import FarmerHeader from '../../../components/FarmerHeader';
import { SkeletonLoader } from '../../../components';
import Icon from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { fetchTodaysTasks, fetchTodaysTaskSummary } from '../../../redux/slices/todaysTaskSlice';

const TodaysTaskScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { tasks, summary, loading, summaryLoading } = useSelector(state => state.todaysTask);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedTasks, setExpandedTasks] = useState({});
  
  useFocusEffect(
    React.useCallback(() => {
      loadTodaysTasks();
    }, [])
  );

  const loadTodaysTasks = async () => {
    try {
      // Fetch both tasks and summary data
      await Promise.all([
        dispatch(fetchTodaysTasks()),
        dispatch(fetchTodaysTaskSummary())
      ]);
    } catch (error) {
      console.log('Error loading today\'s tasks:', error);
    }
  };

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleTaskPress = (task) => {
    // Navigate to task details screen
    navigation.navigate('TodaysTaskDetails', { taskData: task });
  };

  const normalizeDeliveryStatus = (status) => {
    const normalizedStatus = status?.toString().toLowerCase() || '';

    switch (normalizedStatus) {
      case 'accepted':
      case 'assigned':
      case 'ready_for_delivery':
        return 'ready_for_delivery';
      case 'out_for_delivery':
      case 'in_progress':
        return 'out_for_delivery';
      case 'delivered':
        return 'delivered';
      case 'cancelled':
      case 'canceled':
        return 'cancelled';
      default:
        return normalizedStatus;
    }
  };

  const getStatusColor = (status) => {
    switch (normalizeDeliveryStatus(status)) {
      case 'ready_for_delivery':
        return '#D9822B';
      case 'out_for_delivery':
        return COLORS.green;
      case 'delivered':
        return COLORS.green;
      case 'cancelled':
        return COLORS.red;
      default:
        return COLORS.textMuted;
    }
  };

  const getStatusText = (status) => {
    switch (normalizeDeliveryStatus(status)) {
      case 'ready_for_delivery':
        return 'Ready for Delivery';
      case 'out_for_delivery':
        return 'Out for Delivery';
      case 'delivered':
        return 'Delivered';
      case 'cancelled':
        return 'Cancelled';
      default:
        return 'Unknown';
    }
  };

  const prettyText = (value = '') =>
    String(value || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  const joinParts = (...parts) => parts.flat().filter(Boolean).join(', ');

  // Farm/pickup address — shown only if the API sends one on the farmer
  const getFarmAddress = (farmer) => {
    const src = farmer?.farm || farmer?.address;
    if (!src) return '';
    if (typeof src === 'string') return src;
    return joinParts(src.farm_name || src.name, src.address_line || src.address, src.village, src.taluka, src.district, src.state, src.pincode);
  };

  const formatDateTime = (value) =>
    value
      ? new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
      : '';

  const toggleItems = (id) => setExpandedTasks(prev => ({ ...prev, [id]: !prev[id] }));

  // Soft tint for a status color (used for pill backgrounds)
  const tint = (color) =>
    ({ '#D9822B': '#FFF4E3', [COLORS.green]: COLORS.greenLight, [COLORS.red]: '#FDECEE' }[color] || COLORS.bg);

  const initials = (name = '') =>
    name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?';

  const renderTaskCard = (task) => {
    const color = getStatusColor(task.delivery_status);
    const delivered = normalizeDeliveryStatus(task.delivery_status) === 'delivered';
    const isPaid = task.payment_status?.toLowerCase() === 'paid';
    const payColor = isPaid ? COLORS.green : '#D9822B';
    const addr = task.delivery_address;
    const address = addr
      ? `${joinParts(addr.address_line, addr.city, addr.taluka, addr.district, addr.state, addr.country)}${addr.pincode ? ` - ${addr.pincode}` : ''}`
      : 'Address not available';
    const customer = task.customer || task.user;
    const items = task.order_items || [];
    const farmers = task.uniqueFarmers || [];
    const expanded = !!expandedTasks[task.id];

    return (
      <TouchableOpacity key={task.id} style={styles.taskCard} onPress={() => handleTaskPress(task)} activeOpacity={0.9}>
        <View style={[styles.accentBar, { backgroundColor: color }]} />

        {/* Header: icon + order + date | total */}
        <View style={styles.cardTop}>
          <View style={[styles.orderIcon, { backgroundColor: tint(color) }]}>
            <Icon name={delivered ? 'checkmark-done' : 'bicycle'} size={p(15)} color={color} />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.orderId}>Order #{task.id}</Text>
            <View style={styles.metaRow}>
              <Icon name="time-outline" size={p(11)} color={COLORS.textLight} />
              <Text style={styles.metaText}>{formatDateTime(task.created_at)}</Text>
            </View>
          </View>
          <View style={styles.amountBlock}>
            <Text style={styles.amountLabel}>Total</Text>
            <Text style={styles.amountValue}>₹{task.total_amount}</Text>
          </View>
        </View>

        {/* Status pills */}
        <View style={styles.pillsRow}>
          <View style={[styles.pill, { backgroundColor: tint(color) }]}>
            <View style={[styles.pillDot, { backgroundColor: color }]} />
            <Text style={[styles.pillText, { color }]}>{getStatusText(task.delivery_status)}</Text>
          </View>
          <View style={[styles.pill, { backgroundColor: tint(payColor) }]}>
            <Icon name={isPaid ? 'checkmark-circle' : 'time'} size={p(11)} color={payColor} />
            <Text style={[styles.pillText, { color: payColor }]}>
              {String(task.payment_method || '').toUpperCase()} · {prettyText(task.payment_status)}
            </Text>
          </View>
        </View>

        {/* Customer + address */}
        <View style={styles.infoBox}>
          {customer?.name || customer?.phone ? (
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Icon name="person" size={p(11)} color={COLORS.green} />
              </View>
              <View style={styles.flex1}>
                <Text style={styles.infoTitle} numberOfLines={1}>{customer?.name || 'Customer'}</Text>
                {customer?.phone ? <Text style={styles.infoText}>{customer.phone}</Text> : null}
              </View>
            </View>
          ) : null}
          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <Icon name="location" size={p(11)} color={COLORS.green} />
            </View>
            <View style={styles.flex1}>
              {addr?.address_label ? <Text style={styles.infoTitle} numberOfLines={1}>{addr.address_label}</Text> : null}
              <Text style={styles.infoText}>{address}</Text>
            </View>
          </View>
        </View>

        {/* Items (collapsible) */}
        <View style={styles.itemsBox}>
          <TouchableOpacity style={styles.itemsHeader} onPress={() => toggleItems(task.id)} activeOpacity={0.7}>
            <Icon name="basket-outline" size={p(14)} color={COLORS.green} />
            <Text style={styles.itemsHeaderText}>Items</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{items.length}</Text>
            </View>
            <View style={styles.flex1} />
            <Text style={styles.itemsToggleText}>{expanded ? 'Hide' : 'View'}</Text>
            <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={p(14)} color={COLORS.green} />
          </TouchableOpacity>

          {expanded && (
            <View style={styles.itemsBody}>
              {items.map(item => {
                const unit = item.unit_type || item.vegetable?.unit_type || 'kg';
                return (
                  <View key={item.id} style={styles.itemRow}>
                    <View style={styles.itemIcon}>
                      <Icon name="leaf" size={p(11)} color={COLORS.green} />
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.itemName} numberOfLines={1}>{item.vegetable?.name || 'Item'}</Text>
                      <Text style={styles.itemMeta}>{item.quantity_kg} {unit} × ₹{item.price_per_kg}</Text>
                    </View>
                    <View style={styles.itemRight}>
                      <Text style={styles.itemSubtotal}>₹{item.subtotal}</Text>
                      {item.delivery_item_status ? (
                        <Text style={styles.itemStatus}>{prettyText(item.delivery_item_status)}</Text>
                      ) : null}
                    </View>
                  </View>
                );
              })}

              {farmers.length > 0 && (
                <View style={styles.pickupBlock}>
                  <Text style={styles.pickupTitle}>PICKUP POINTS</Text>
                  {farmers.map(farmer => {
                    const farmAddress = getFarmAddress(farmer);
                    return (
                      <View key={farmer.id} style={styles.pickupRow}>
                        <View style={styles.avatar}>
                          <Text style={styles.avatarText}>{initials(farmer.name)}</Text>
                        </View>
                        <View style={styles.flex1}>
                          <Text style={styles.pickupName} numberOfLines={1}>{farmer.name}</Text>
                          {farmer.phone ? (
                            <View style={styles.metaRow}>
                              <Icon name="call-outline" size={p(11)} color={COLORS.textMuted} />
                              <Text style={styles.infoText}>{farmer.phone}</Text>
                            </View>
                          ) : null}
                          {farmAddress ? <Text style={styles.infoText}>{farmAddress}</Text> : null}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // Use API data for progress calculation
  const totalTasks = summary.total || 0;
  const completedTasksFromAPI = summary.completed || 0;
  const pendingTasks = summary.pending || 0;
  const completionPercentage = Math.min(100, Math.max(0, summary.progress || 0));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTodaysTasks();
    setRefreshing(false);
  };

  const renderSkeletonLoader = () => (
    <View style={styles.content}>
      <SkeletonLoader height={p(150)} width="100%" borderRadius={p(16)} />
      {[1, 2].map((index) => (
        <View key={index} style={styles.taskCard}>
          <SkeletonLoader height={p(18)} width="45%" borderRadius={p(4)} />
          <SkeletonLoader height={p(70)} width="100%" borderRadius={p(12)} />
          <SkeletonLoader height={p(42)} width="100%" borderRadius={p(12)} />
        </View>
      ))}
    </View>
  );

  const isFirstLoad = (loading || summaryLoading) && !(tasks && tasks.length) && !refreshing;

  return (
    <View style={styles.container}>
      <FarmerHeader
        subtitle="DELIVERY PARTNER"
        title="Today's Tasks"
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      {isFirstLoad ? (
        renderSkeletonLoader()
      ) : (
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.green]} tintColor={COLORS.green} />}
        >
          {/* Progress */}
          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <View style={styles.progressIcon}>
                <Icon name="calendar-outline" size={p(17)} color={COLORS.green} />
              </View>
              <View style={styles.flex1}>
                <Text style={styles.progressTitle}>Today's progress</Text>
                <Text style={styles.progressSub}>{completedTasksFromAPI} of {totalTasks} complete</Text>
              </View>
              <Text style={styles.progressPercentage}>{Math.round(completionPercentage)}%</Text>
            </View>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${completionPercentage}%` }]} />
            </View>
            <View style={styles.progressStats}>
              {[
                { label: 'Completed', value: completedTasksFromAPI, color: COLORS.green },
                { label: 'Pending', value: pendingTasks, color: '#D9822B' },
                { label: 'Total', value: totalTasks, color: COLORS.text },
              ].map(stat => (
                <View key={stat.label} style={styles.statItem}>
                  <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Tasks */}
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Today's deliveries</Text>
            {tasks?.length > 0 && <Text style={styles.countBadge}>{tasks.length} orders</Text>}
          </View>
          {tasks && tasks.length > 0 ? (
            tasks.map(renderTaskCard)
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconContainer}>
                <Icon name="checkmark-done-outline" size={p(36)} color={COLORS.green} />
              </View>
              <Text style={styles.emptyText}>No tasks for today</Text>
              <Text style={styles.emptySubtext}>All deliveries are completed</Text>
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

  // Progress
  progressCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
  },
  progressHeader: { flexDirection: 'row', alignItems: 'center' },
  progressIcon: {
    width: p(32),
    height: p(32),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  progressTitle: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  progressSub: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  progressPercentage: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.green },
  progressBar: { height: p(7), borderRadius: p(4), backgroundColor: COLORS.bg, marginTop: p(12), overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: p(4), backgroundColor: COLORS.green },
  progressStats: { flexDirection: 'row', gap: p(8), marginTop: p(12) },
  statItem: { flex: 1, alignItems: 'center', backgroundColor: COLORS.bg, borderRadius: p(12), paddingVertical: p(10) },
  statValue: { fontSize: p(18), fontFamily: 'Poppins-Bold' },
  statLabel: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Section
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: p(4) },
  sectionTitle: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text },
  countBadge: {
    fontSize: p(11),
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.textMuted,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    paddingHorizontal: p(10),
    paddingVertical: p(2),
    overflow: 'hidden',
  },

  // Task card
  taskCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(11),
    paddingLeft: p(14),
    gap: p(8),
    overflow: 'hidden',
    shadowColor: '#0B4A16',
    shadowOpacity: 0.06,
    shadowRadius: p(8),
    shadowOffset: { width: 0, height: p(2) },
    elevation: 2,
  },
  accentBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: p(3) },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  orderIcon: {
    width: p(32),
    height: p(32),
    borderRadius: p(9),
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderId: { fontSize: p(14), lineHeight: p(19), fontFamily: 'Poppins-Bold', color: COLORS.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: p(4) },
  metaText: { fontSize: p(11), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  amountBlock: { alignItems: 'flex-end' },
  amountLabel: { fontSize: p(10), lineHeight: p(14), fontFamily: 'Poppins-Regular', color: COLORS.textLight },
  amountValue: { fontSize: p(15), lineHeight: p(20), fontFamily: 'Poppins-Bold', color: COLORS.green },

  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: p(6) },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(5),
    borderRadius: p(20),
    paddingHorizontal: p(8),
    paddingVertical: p(2),
  },
  pillDot: { width: p(6), height: p(6), borderRadius: p(3) },
  pillText: { fontSize: p(10.5), lineHeight: p(14), fontFamily: 'Poppins-SemiBold' },

  infoBox: { backgroundColor: '#F7FAF8', borderRadius: p(10), paddingHorizontal: p(9), paddingVertical: p(7), gap: p(6) },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: p(8) },
  infoIcon: {
    width: p(22),
    height: p(22),
    borderRadius: p(11),
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: '#DCEFE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTitle: { fontSize: p(12.5), lineHeight: p(17), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  infoText: { fontSize: p(11), lineHeight: p(15), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  itemsBox: { borderRadius: p(10), borderWidth: 1, borderColor: '#DCEFE0', overflow: 'hidden' },
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.greenLight,
    paddingHorizontal: p(10),
    paddingVertical: p(6),
  },
  itemsHeaderText: { fontSize: p(12), lineHeight: p(16), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  countBadge: {
    minWidth: p(18),
    height: p(18),
    borderRadius: p(9),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: p(5),
  },
  countBadgeText: { fontSize: p(10), lineHeight: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },
  itemsToggleText: { fontSize: p(12), lineHeight: p(16), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  itemsBody: { padding: p(10), gap: p(8) },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  itemIcon: {
    width: p(26),
    height: p(26),
    borderRadius: p(8),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemName: { fontSize: p(13), lineHeight: p(18), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  itemMeta: { fontSize: p(11), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  itemRight: { alignItems: 'flex-end' },
  itemSubtotal: { fontSize: p(13), lineHeight: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text },
  itemStatus: { fontSize: p(10), lineHeight: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.green },

  pickupBlock: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: p(8), gap: p(6) },
  pickupTitle: { fontSize: p(10), letterSpacing: 0.8, fontFamily: 'Poppins-Bold', color: COLORS.textLight },
  pickupRow: { flexDirection: 'row', alignItems: 'flex-start', gap: p(8) },
  avatar: {
    width: p(26),
    height: p(26),
    borderRadius: p(13),
    backgroundColor: '#FFF4E3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: p(11), lineHeight: p(15), fontFamily: 'Poppins-Bold', color: '#D9822B' },
  pickupName: { fontSize: p(13), lineHeight: p(18), fontFamily: 'Poppins-SemiBold', color: COLORS.text },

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

export default TodaysTaskScreen;
