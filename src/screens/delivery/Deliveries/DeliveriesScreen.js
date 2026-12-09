import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import CustomerHeader from '../../../components/CustomerHeader';
import { SkeletonLoader } from '../../../components';
import Icon from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import {
  fetchAvailableDeliveries,
  fetchAssignedDeliveries,
  assignDeliveryToSelf,
  fetchDeliveryDetails,
  fetchAssignedDeliveryDetails,
  clearDeliveryError,
  clearDeliverySuccess,
  clearAssigningState
} from '../../../redux/slices/deliverySlice';
import { updateOrderStatus, updateAssignmentStatus, updatePaymentStatus } from '../../../redux/slices/todaysTaskSlice';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';

const DeliveriesScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const {
    availableDeliveries,
    assignedDeliveries,
    loadingAvailable,
    loadingAssigned,
    assigningDelivery, // Now this is an object: { orderId1: true, orderId2: false }
    error,
    success,
    message
  } = useSelector(state => state.delivery);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredDeliveries, setFilteredDeliveries] = useState([]);
  const [activeTab, setActiveTab] = useState('available');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tabChanging, setTabChanging] = useState(false);
  const [startingDeliveries, setStartingDeliveries] = useState({});

  useFocusEffect(
    React.useCallback(() => {
      loadDeliveriesData();
    }, [])
  );

  useEffect(() => {
    filterDeliveries();
  }, [searchQuery, activeTab, availableDeliveries, assignedDeliveries]);

  useEffect(() => {
    if (success && message) {
      setShowSuccessModal(true);
      dispatch(clearDeliverySuccess());
      // Refresh data after successful assignment
      loadDeliveriesData();
    }
  }, [success, message]);

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
      dispatch(clearDeliveryError());
    }
  }, [error]);

  const loadDeliveriesData = async () => {
    try {
      await Promise.all([
        dispatch(fetchAssignedDeliveries()),
        dispatch(fetchAvailableDeliveries())
      ]);
    } catch (error) {
      console.log('Error loading deliveries data:', error);
    }
  };

  // NEW: Helper function to check if a specific delivery is being assigned
  const isDeliveryAssigning = (deliveryId) => {
    return assigningDelivery[deliveryId] || false;
  };

  const handleTabChange = async (tab) => {
    if (tabChanging) return;

    setTabChanging(true);
    setActiveTab(tab);

    try {
      if (tab === 'available') {
        await dispatch(fetchAvailableDeliveries());
      } else {
        await dispatch(fetchAssignedDeliveries());
      }
    } catch (error) {
      console.log('Error loading tab data:', error);
    } finally {
      setTabChanging(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDeliveriesData();
    setRefreshing(false);
  };

  const filterDeliveries = () => {
    const currentDeliveries = activeTab === 'available' ? availableDeliveries : assignedDeliveries;
    let filtered = currentDeliveries || [];

    // Filter by search query
    if (searchQuery.trim()) {
      filtered = filtered.filter(delivery =>
        delivery.id.toString().toLowerCase().includes(searchQuery.toLowerCase()) ||
        (delivery.customer_name || '').toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    setFilteredDeliveries(filtered);
  };

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleDeliveryPress = (delivery) => {
    // Navigate to appropriate details screen based on active tab
    if (activeTab === 'available') {
      navigation.navigate('DeliveryDetails', { orderId: delivery.id });
    } else {
      navigation.navigate('AssignedDeliveryDetails', { orderId: delivery.id });
    }
  };

  const handleStatusChange = (deliveryId, newStatus) => {
    if (newStatus === 'assign') {
      dispatch(assignDeliveryToSelf(deliveryId));
    } else if (newStatus === 'in_progress') {
      // Set loading state for this specific delivery
      setStartingDeliveries(prev => ({ ...prev, [deliveryId]: true }));

      dispatch(updateOrderStatus({ orderId: deliveryId, status: 'out_for_delivery' }));

      // Navigate to the AssignedDeliveryDetails screen after status update
      setTimeout(() => {
        navigation.navigate('AssignedDeliveryDetails', {
          orderId: deliveryId,
          autoScrollToBottom: true // Add this flag
        });
        // Clear the loading state after navigation
        setStartingDeliveries(prev => {
          const newState = { ...prev };
          delete newState[deliveryId];
          return newState;
        });
      }, 2200); // 2 seconds delay
    } else if (newStatus === 'delivered') {
      dispatch(updateOrderStatus({ orderId: deliveryId, status: 'delivered' }));
    } else {
      // Handle other status changes
      console.log('Status change:', deliveryId, newStatus);
    }
  };

  const handleUpdateAssignmentStatus = (assignmentId, status) => {
    dispatch(updateAssignmentStatus({ assignmentId, status }));
  };

  const handleUpdatePaymentStatus = (orderId, paymentStatus) => {
    dispatch(updatePaymentStatus({ orderId, paymentStatus }));
  };

  const getDeliveryStatus = (delivery) => {
    if (activeTab === 'available') {
      return 'available';
    } else {
      switch (delivery.delivery_status) {
        case 'ready_for_delivery':
          return 'pending';
        case 'out_for_delivery':
          return 'in_progress';
        case 'delivered':
          return 'completed';
        default:
          return 'pending';
      }
    }
  };

  const getStatusColor = (delivery) => {
    const status = getDeliveryStatus(delivery);
    switch (status) {
      case 'pending':
        return '#D9822B';
      case 'in_progress':
        return COLORS.green;
      case 'completed':
        return COLORS.green;
      case 'available':
        return '#1565C0';
      case 'cancelled':
        return COLORS.red;
      default:
        return COLORS.textMuted;
    }
  };

  const getStatusText = (delivery) => {
    const status = getDeliveryStatus(delivery);
    switch (status) {
      case 'pending':
        return 'Ready for Delivery';
      case 'in_progress':
        return 'Out for Delivery';
      case 'completed':
        return 'Delivered';
      case 'available':
        return 'Available';
      case 'cancelled':
        return 'Cancelled';
      default:
        return 'Unknown';
    }
  };

  const prettyText = (value = '') =>
    String(value).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  // Soft pill background for each status color
  const softBg = (color) =>
    ({ '#D9822B': '#FFF6E5', [COLORS.green]: COLORS.greenLight, '#1565C0': '#E3F2FD', [COLORS.red]: '#FDECEE' }[color] || COLORS.bg);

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

  const renderTabs = () => (
    <View style={styles.tabContainer}>
      {[
        { key: 'available', label: 'Available', count: availableDeliveries.length },
        { key: 'assigned', label: 'Assigned', count: assignedDeliveries.length },
      ].map(tab => {
        const active = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tabButton, active && styles.activeTabButton]}
            onPress={() => handleTabChange(tab.key)}
            disabled={tabChanging}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabButtonText, active && styles.activeTabButtonText]}>{tab.label}</Text>
            <View style={[styles.tabCount, active && styles.tabCountActive]}>
              <Text style={[styles.tabCountText, active && styles.tabCountTextActive]}>{tab.count}</Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const isLoading = () => {
    if (tabChanging) return true;
    if (activeTab === 'available' && loadingAvailable) return true;
    if (activeTab === 'assigned' && loadingAssigned) return true;
    return false;
  };

  const ActionButton = ({ onPress, disabled, loading, icon, label, loadingLabel }) => (
    <TouchableOpacity
      style={[styles.actionButton, disabled && styles.disabledButton]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
    >
      {loading ? <ActivityIndicator size="small" color={COLORS.white} /> : <Icon name={icon} size={p(16)} color={COLORS.white} />}
      <Text style={styles.actionButtonText}>{loading ? loadingLabel : label}</Text>
    </TouchableOpacity>
  );

  const renderDeliveryCard = (delivery) => {
    const isThisDeliveryAssigning = isDeliveryAssigning(delivery.id);
    const status = getDeliveryStatus(delivery);
    const color = getStatusColor(delivery);
    const starting = !!startingDeliveries[delivery.id];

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
              <Text style={styles.metaText}>{delivery.ordered_date}</Text>
            </View>
          </View>
          <Text style={styles.totalAmount}>{delivery.total_amount}</Text>
        </View>

        <View style={styles.customerRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(delivery.customer_name || '?').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.flex1}>
            <Text style={styles.customerName} numberOfLines={1}>{delivery.customer_name || 'Customer'}</Text>
            {delivery.payment_method ? (
              <View style={styles.metaRow}>
                <Icon name="card-outline" size={p(12)} color={COLORS.textMuted} />
                <Text style={styles.metaText} numberOfLines={1}>
                  {prettyText(delivery.payment_method)} • {prettyText(delivery.payment_status)}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.pillsRow}>
          <View style={[styles.statusPill, { backgroundColor: softBg(color) }]}>
            <View style={[styles.statusDot, { backgroundColor: color }]} />
            <Text style={[styles.statusText, { color }]}>{getStatusText(delivery)}</Text>
          </View>
          {delivery.assignment_status ? (
            <View style={styles.neutralPill}>
              <Icon name="people-outline" size={p(11)} color={COLORS.textMuted} />
              <Text style={styles.neutralPillText}>{prettyText(delivery.assignment_status)}</Text>
            </View>
          ) : null}
          <View style={styles.flex1} />
          <Icon name="chevron-forward" size={p(16)} color={COLORS.textLight} />
        </View>

        {activeTab === 'available' && (
          <ActionButton
            onPress={() => handleStatusChange(delivery.id, 'assign')}
            disabled={isThisDeliveryAssigning}
            loading={isThisDeliveryAssigning}
            icon="add-circle-outline"
            label="Assign to me"
            loadingLabel="Assigning…"
          />
        )}

        {activeTab === 'assigned' && status === 'pending' && (
          <ActionButton
            onPress={() => handleStatusChange(delivery.id, 'in_progress')}
            disabled={starting}
            loading={starting}
            icon="play-circle-outline"
            label="Start delivery"
            loadingLabel="Starting…"
          />
        )}

        {activeTab === 'assigned' && status === 'in_progress' && delivery.payment_status === 'pending' && (
          <ActionButton
            onPress={() => handleUpdatePaymentStatus(delivery.id, 'paid')}
            icon="cash-outline"
            label="Mark payment paid"
          />
        )}

        {activeTab === 'assigned' && status === 'in_progress' && delivery.payment_status === 'paid' && (
          <ActionButton
            onPress={() => handleStatusChange(delivery.id, 'delivered')}
            icon="checkmark-circle-outline"
            label="Mark complete"
          />
        )}
      </TouchableOpacity>
    );
  };

  const renderDeliveriesList = () => (
    <ScrollView
      style={styles.flex1}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.green]} tintColor={COLORS.green} />
      }
    >
      {filteredDeliveries.length > 0 ? (
        filteredDeliveries.map(renderDeliveryCard)
      ) : (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconContainer}>
            <Icon name={searchQuery ? 'search-outline' : 'bicycle-outline'} size={p(38)} color={COLORS.green} />
          </View>
          <Text style={styles.emptyText}>
            {searchQuery ? 'No deliveries found' : activeTab === 'available' ? 'No available deliveries' : 'No assigned deliveries'}
          </Text>
          <Text style={styles.emptySubtext}>
            {searchQuery
              ? 'Try adjusting your search terms'
              : activeTab === 'available'
                ? 'Check back later for new delivery opportunities'
                : "You haven't been assigned any deliveries yet"}
          </Text>
        </View>
      )}
    </ScrollView>
  );

  const renderLoadingState = () => (
    <View style={styles.listContent}>
      {[1, 2, 3].map(i => (
        <View key={i} style={styles.deliveryCard}>
          <View style={styles.skeletonRow}>
            <SkeletonLoader width={p(40)} height={p(40)} borderRadius={p(12)} />
            <View style={styles.skeletonLines}>
              <SkeletonLoader width="50%" height={p(14)} borderRadius={p(4)} />
              <SkeletonLoader width="35%" height={p(11)} borderRadius={p(4)} />
            </View>
          </View>
          <SkeletonLoader width="100%" height={p(52)} borderRadius={p(12)} />
          <SkeletonLoader width="100%" height={p(42)} borderRadius={p(12)} />
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Deliveries"
        showBackButton={false}
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      <View style={styles.topArea}>
        {renderTabs()}
        {renderSearchBar()}
      </View>

      {isLoading() && !refreshing ? renderLoadingState() : renderDeliveriesList()}

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Assignment Successful!"
        message={message || "Delivery assigned to you successfully."}
        buttonText="OK"
        onButtonPress={() => setShowSuccessModal(false)}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Assignment Failed"
        message={error || "Failed to assign delivery. Please try again."}
        buttonText="OK"
        onButtonPress={() => setShowErrorModal(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  topArea: { paddingHorizontal: p(14), paddingTop: p(14), gap: p(10) },
  listContent: { padding: p(14), paddingBottom: p(28), gap: p(12) },

  // Tabs
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(4),
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    paddingVertical: p(9),
    borderRadius: p(9),
  },
  activeTabButton: { backgroundColor: COLORS.green },
  tabButtonText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  activeTabButtonText: { color: COLORS.white },
  tabCount: {
    minWidth: p(22),
    height: p(20),
    borderRadius: p(10),
    paddingHorizontal: p(6),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCountActive: { backgroundColor: 'rgba(255,255,255,0.25)' },
  tabCountText: { fontSize: p(11), fontFamily: 'Poppins-Bold', color: COLORS.textMuted },
  tabCountTextActive: { color: COLORS.white },

  // Search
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
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: p(4) },
  metaText: { flexShrink: 1, fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  totalAmount: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.green, marginLeft: p(8) },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    padding: p(10),
  },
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
  pillsRow: { flexDirection: 'row', alignItems: 'center', gap: p(6) },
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
  neutralPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    borderRadius: p(20),
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: p(8),
    paddingVertical: p(2),
  },
  neutralPillText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },

  // Action
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(44),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
  },
  disabledButton: { backgroundColor: '#8BC49A' },
  actionButtonText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },

  // Empty
  emptyContainer: { alignItems: 'center', paddingVertical: p(48), paddingHorizontal: p(24) },
  emptyIconContainer: {
    width: p(84),
    height: p(84),
    borderRadius: p(42),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(14) },
  emptySubtext: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, textAlign: 'center', marginTop: p(4) },

  // Skeleton
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: p(12) },
  skeletonLines: { flex: 1, gap: p(6) },
});

export default DeliveriesScreen;
