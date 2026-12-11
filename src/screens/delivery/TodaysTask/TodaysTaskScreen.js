import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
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
import { fetchTodaysTasks, fetchTodaysTaskSummary, updateOrderStatus, updatePaymentStatus } from '../../../redux/slices/todaysTaskSlice';

const TodaysTaskScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { tasks, summary, loading, summaryLoading, loading: updatePaymentStatusLoading } = useSelector(state => state.todaysTask);
  const [refreshing, setRefreshing] = useState(false);
  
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

  const handleStatusChange = (taskId, newStatus) => {
    Alert.alert(
      'Confirm Action',
      `Are you sure you want to mark this delivery as ${newStatus}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            // Map status to API format
            let apiStatus = newStatus;
            if (newStatus === 'in_progress') {
              apiStatus = 'out_for_delivery';
            }

            try {
              await dispatch(updateOrderStatus({ orderId: taskId, status: apiStatus })).unwrap();
              await loadTodaysTasks();
            } catch (error) {
              Alert.alert('Error', typeof error === 'string' ? error : error?.message || 'Failed to update status');
            }
          },
        },
      ]
    );
  };

  const handlePaymentStatusChange = (orderId, paymentStatus) => {
    Alert.alert(
      'Confirm Payment',
      `Are you sure you want to mark payment as ${paymentStatus}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: () => {
            dispatch(updatePaymentStatus({ orderId, paymentStatus }));
          },
        },
      ]
    );
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high':
        return COLORS.red;
      case 'medium':
        return '#D9822B';
      case 'low':
        return COLORS.green;
      default:
        return COLORS.textMuted;
    }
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

  const softBg = (color) =>
    ({ '#D9822B': '#FFF6E5', [COLORS.green]: COLORS.greenLight, [COLORS.red]: '#FDECEE' }[color] || COLORS.bg);

  const ActionButton = ({ onPress, disabled, loading, icon, label, loadingLabel, outline }) => (
    <TouchableOpacity
      style={[styles.actionButton, outline && styles.actionButtonOutline, disabled && styles.disabledButton]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
    >
      {loading ? (
        <ActivityIndicator size="small" color={outline ? COLORS.green : COLORS.white} />
      ) : (
        <Icon name={icon} size={p(16)} color={outline ? COLORS.green : COLORS.white} />
      )}
      <Text style={[styles.actionButtonText, outline && styles.actionButtonTextOutline]}>
        {loading ? loadingLabel : label}
      </Text>
    </TouchableOpacity>
  );

  const renderTaskCard = (task) => {
    const normalizedTaskStatus = normalizeDeliveryStatus(task.delivery_status);
    const color = getStatusColor(task.delivery_status);
    const address = task.delivery_address
      ? [task.delivery_address.address_line, task.delivery_address.city].filter(Boolean).join(', ')
      : 'Address not available';
    const items = (task.order_items || []).map(item => ({
      name: item.vegetable?.name || 'Item',
      qty: item.quantity_kg,
    }));
    const name = task.uniqueFarmers && task.uniqueFarmers.length > 0 ? task.uniqueFarmers[0].name : 'Customer';

    return (
      <TouchableOpacity key={task.id} style={styles.taskCard} onPress={() => handleTaskPress(task)} activeOpacity={0.85}>
        <View style={styles.cardTop}>
          <View style={styles.orderIcon}>
            <Icon name={normalizedTaskStatus === 'delivered' ? 'checkmark' : 'bicycle-outline'} size={p(18)} color={COLORS.green} />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.orderId}>Order #{task.id}</Text>
            <View style={styles.metaRow}>
              <Icon name="calendar-outline" size={p(12)} color={COLORS.textMuted} />
              <Text style={styles.metaText}>{new Date(task.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
            </View>
          </View>
          <Text style={styles.totalAmount}>₹{task.total_amount}</Text>
        </View>

        <View style={styles.infoBox}>
          <View style={styles.infoRow}>
            <Icon name="person-outline" size={p(14)} color={COLORS.textMuted} />
            <Text style={styles.infoStrong} numberOfLines={1}>{name}</Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="location-outline" size={p(14)} color={COLORS.textMuted} />
            <Text style={styles.infoText} numberOfLines={2}>{address}</Text>
          </View>
          <View style={styles.infoRow}>
            <Icon name="card-outline" size={p(14)} color={COLORS.textMuted} />
            <Text style={styles.infoText}>{prettyText(task.payment_method)} • {prettyText(task.payment_status)}</Text>
          </View>
        </View>

        {items.length > 0 && (
          <View style={styles.itemsWrap}>
            {items.map((item, i) => (
              <View key={i} style={styles.itemChip}>
                <Icon name="leaf-outline" size={p(11)} color={COLORS.green} />
                <Text style={styles.itemChipText}>
                  {item.name}{item.qty ? ` · ${item.qty} kg` : ''}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.pillsRow}>
          <View style={[styles.statusPill, { backgroundColor: softBg(color) }]}>
            <View style={[styles.statusDot, { backgroundColor: color }]} />
            <Text style={[styles.statusText, { color }]}>{getStatusText(task.delivery_status)}</Text>
          </View>
          <View style={styles.flex1} />
          <Icon name="chevron-forward" size={p(16)} color={COLORS.textLight} />
        </View>

        {normalizedTaskStatus === 'ready_for_delivery' && (
          <ActionButton onPress={() => handleStatusChange(task.id, 'in_progress')} icon="play-circle-outline" label="Start delivery" />
        )}

        {normalizedTaskStatus === 'out_for_delivery' && (
          <ActionButton onPress={() => handleStatusChange(task.id, 'delivered')} icon="checkmark-circle-outline" label="Mark complete" />
        )}

        {normalizedTaskStatus === 'delivered' && (
          <View style={styles.completedIndicator}>
            <Icon name="checkmark-circle" size={p(18)} color={COLORS.green} />
            <Text style={styles.completedText}>Delivery completed</Text>
          </View>
        )}

        {task.payment_status === 'pending' && (
          <ActionButton
            outline
            onPress={() => handlePaymentStatusChange(task.id, 'paid')}
            disabled={updatePaymentStatusLoading}
            loading={updatePaymentStatusLoading}
            icon="cash-outline"
            label="Mark payment paid"
            loadingLabel="Updating…"
          />
        )}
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
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: p(4) },
  metaText: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  totalAmount: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.green, marginLeft: p(8) },
  infoBox: { backgroundColor: COLORS.bg, borderRadius: p(12), padding: p(10), gap: p(6) },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: p(8) },
  infoStrong: { flex: 1, fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  infoText: { flex: 1, fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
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

  // Actions
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(44),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
  },
  actionButtonOutline: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: '#CDEBD2' },
  disabledButton: { opacity: 0.6 },
  actionButtonText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },
  actionButtonTextOutline: { color: COLORS.green },
  completedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(40),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
  },
  completedText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.green },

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
