import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Modal,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { SkeletonLoader } from '../../../components';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useDispatch, useSelector } from 'react-redux';
import { fetchOrderById, updateOrderItemStatus, clearFarmerOrdersError, clearFarmerOrdersSuccess, clearSelectedOrder } from '../../../redux/slices/farmerOrdersSlice';
import ErrorModal from '../../../components/ErrorModal';
import SuccessModal from '../../../components/SuccessModal';

const OrderDetailsScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { selectedOrder, loadingOrder, updatingItemStatus, error, success, message } = useSelector(state => state.farmerOrders);
  
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showRejectionInput, setShowRejectionInput] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isUpdatingItemStatus, setIsUpdatingItemStatus] = useState(false);

  const { orderId } = route.params;

  useEffect(() => {
    // Clear any existing selected order data and success state when navigating to a new order
    dispatch(clearSelectedOrder());
    dispatch(clearFarmerOrdersSuccess());
    
    // Always fetch the specific order when component mounts or orderId changes
    if (orderId) {
      dispatch(fetchOrderById(orderId));
    }
  }, [dispatch, orderId]);

  // Handle navigation focus to refresh data
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      // Refresh order data when screen comes into focus
      if (orderId) {
        dispatch(fetchOrderById(orderId));
      }
    });

    return unsubscribe;
  }, [navigation, dispatch, orderId]);

  // Handle error states
  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
    }
  }, [error]);

  // Handle success states - only show modal for item status updates, not for fetching order details
  useEffect(() => {
    if (success && message && isUpdatingItemStatus) {
      // Only show success modal if we're updating item status
      setShowSuccessModal(true);
      setShowStatusModal(false);
      setRejectionReason('');
      setSelectedItem(null);
      setIsUpdatingItemStatus(false);
      // Refresh order data after successful update
      if (orderId) {
        dispatch(fetchOrderById(orderId));
      }
    }
  }, [success, message, isUpdatingItemStatus, orderId, dispatch]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleItemStatusPress = (item) => {
    if (item.status === 'pending') {
      setSelectedItem(item);
      setShowStatusModal(true);
    }
  };

  const handleAcceptItem = () => {
    if (selectedItem) {
      setIsUpdatingItemStatus(true);
      const itemData = {
        item_id: selectedItem.item_id,
        status: 'accepted'
      };
      dispatch(updateOrderItemStatus(itemData));
    }
  };

  const handleRejectItem = () => {
    if (selectedItem && rejectionReason.trim()) {
      setIsUpdatingItemStatus(true);
      const itemData = {
        item_id: selectedItem.item_id,
        status: 'rejected',
        rejection_reason: rejectionReason.trim()
      };
      dispatch(updateOrderItemStatus(itemData));
    }
  };

  const closeStatusModal = () => {
    setShowStatusModal(false);
    setShowRejectionInput(false);
    setSelectedItem(null);
    setRejectionReason('');
    setIsUpdatingItemStatus(false);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatStatusText = (status) => {
    if (!status) {
      return 'N/A';
    }

    const lowercaseWords = ['and', 'for', 'in', 'of', 'on', 'to'];

    return status
      .toString()
      .replace(/[_-]+/g, ' ')
      .split(' ')
      .filter(Boolean)
      .map((word, index) => {
        const normalizedWord = word.toLowerCase();

        if (normalizedWord === 'cod') {
          return 'COD';
        }

        if (index > 0 && lowercaseWords.includes(normalizedWord)) {
          return normalizedWord;
        }

        return normalizedWord.charAt(0).toUpperCase() + normalizedWord.slice(1);
      })
      .join(' ');
  };

  // Soft pill colors: [text, background]
  const STATUS_TONES = {
    pending: ['#B7791F', '#FFF6E5'],
    in_transit: ['#1565C0', '#E3F2FD'],
    ready_for_delivery: ['#1565C0', '#E3F2FD'],
    out_for_delivery: ['#6A1B9A', '#F3E5F5'],
    delivered: [COLORS.green, COLORS.greenLight],
    accepted: [COLORS.green, COLORS.greenLight],
    paid: [COLORS.green, COLORS.greenLight],
    canceled: [COLORS.red, '#FDECEE'],
    cancelled: [COLORS.red, '#FDECEE'],
    rejected: [COLORS.red, '#FDECEE'],
    failed: [COLORS.red, '#FDECEE'],
  };
  const getTone = (status) => STATUS_TONES[(status || '').toLowerCase()] || [COLORS.textMuted, COLORS.bg];

  const StatusPill = ({ status, icon }) => {
    const [color, bg] = getTone(status);
    return (
      <View style={[styles.pill, { backgroundColor: bg }]}>
        {icon ? <Ionicons name={icon} size={p(12)} color={color} /> : <View style={[styles.pillDot, { backgroundColor: color }]} />}
        <Text style={[styles.pillText, { color }]}>{formatStatusText(status)}</Text>
      </View>
    );
  };

  const CardTitle = ({ icon, title, right }) => (
    <View style={styles.cardTitleRow}>
      <View style={styles.cardIcon}>
        <Ionicons name={icon} size={p(16)} color={COLORS.green} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
      {right}
    </View>
  );

  // Accept directly from the item row
  const handleQuickAccept = (item) => {
    setSelectedItem(item);
    setIsUpdatingItemStatus(true);
    dispatch(updateOrderItemStatus({ item_id: item.item_id, status: 'accepted' }));
  };

  // Reject needs a reason: open the sheet with the reason box already shown
  const handleQuickReject = (item) => {
    setSelectedItem(item);
    setShowRejectionInput(true);
    setShowStatusModal(true);
  };

  const pendingItems = (selectedOrder?.items || []).filter(item => item.status === 'pending');

  const renderOrderHeader = () => (
    <View style={styles.heroCard}>
      <View style={styles.heroTop}>
        <View style={styles.flex1}>
          <Text style={styles.orderId}>Order #{selectedOrder.id}</Text>
          <View style={styles.metaRow}>
            <Ionicons name="time-outline" size={p(12)} color={COLORS.textMuted} />
            <Text style={styles.orderDate}>{formatDate(selectedOrder.created_at)}</Text>
          </View>
        </View>
        <View style={styles.earnBox}>
          <Text style={styles.earnLabel}>You earn</Text>
          <Text style={styles.amountText}>₹{parseFloat(selectedOrder.total_earn || 0)}</Text>
        </View>
      </View>

      <View style={styles.heroDivider} />

      <View style={styles.heroStats}>
        <View style={styles.heroStat}>
          <Text style={styles.heroStatLabel}>Delivery</Text>
          <StatusPill status={selectedOrder.delivery_status} icon="cube-outline" />
        </View>
        <View style={styles.heroStat}>
          <Text style={styles.heroStatLabel}>Payment</Text>
          <StatusPill status={selectedOrder.payment_status} icon="card-outline" />
        </View>
        <View style={styles.heroStat}>
          <Text style={styles.heroStatLabel}>Method</Text>
          <Text style={styles.heroStatValue}>{formatStatusText(selectedOrder.payment_method)}</Text>
        </View>
      </View>
    </View>
  );

  const renderActionBanner = () =>
    pendingItems.length > 0 ? (
      <View style={styles.actionBanner}>
        <Ionicons name="alert-circle" size={p(20)} color="#B7791F" />
        <View style={styles.flex1}>
          <Text style={styles.actionBannerTitle}>Action needed</Text>
          <Text style={styles.actionBannerText}>
            {pendingItems.length} item{pendingItems.length === 1 ? '' : 's'} waiting for you to accept or reject
          </Text>
        </View>
      </View>
    ) : null;

  const renderOrderItems = () => (
    <View style={styles.card}>
      <CardTitle
        icon="basket-outline"
        title="Items"
        right={<Text style={styles.cardTitleMeta}>{selectedOrder.items?.length || 0}</Text>}
      />
      {selectedOrder.items && selectedOrder.items.length > 0 ? (
        selectedOrder.items.map((item, index) => {
          const isPending = item.status === 'pending';
          const isBusy = updatingItemStatus && selectedItem?.item_id === item.item_id;
          return (
            <View key={index} style={[styles.itemRow, index > 0 && styles.itemRowBorder]}>
              <View style={styles.itemTop}>
                <View style={styles.itemThumb}>
                  <Ionicons name="leaf" size={p(18)} color={COLORS.green} />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.itemName} numberOfLines={1}>{item.vegetable_name || 'Unknown item'}</Text>
                  <Text style={styles.itemMeta}>
                    {item.quantity || 'N/A'} {item.unit_type || ''} × ₹{item.price_per_kg || '0'}
                  </Text>
                </View>
                <View style={styles.itemRight}>
                  <Text style={styles.itemSubtotal}>₹{item.subtotal || '0'}</Text>
                  <StatusPill status={item.status} />
                </View>
              </View>

              {item.rejection_reason ? (
                <View style={styles.rejectionReason}>
                  <Ionicons name="information-circle-outline" size={p(14)} color={COLORS.red} />
                  <Text style={styles.rejectionText}>
                    <Text style={styles.rejectionLabel}>Reason: </Text>
                    {item.rejection_reason}
                  </Text>
                </View>
              ) : null}

              {isPending && (
                <View style={styles.itemActions}>
                  <TouchableOpacity
                    style={[styles.itemActionButton, styles.rejectOutline]}
                    onPress={() => handleQuickReject(item)}
                    disabled={updatingItemStatus}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="close" size={p(16)} color={COLORS.red} />
                    <Text style={[styles.itemActionText, { color: COLORS.red }]}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.itemActionButton, styles.acceptFilled, updatingItemStatus && styles.disabled]}
                    onPress={() => handleQuickAccept(item)}
                    disabled={updatingItemStatus}
                    activeOpacity={0.85}
                  >
                    {isBusy ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <Ionicons name="checkmark" size={p(16)} color={COLORS.white} />
                    )}
                    <Text style={[styles.itemActionText, { color: COLORS.white }]}>Accept</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })
      ) : (
        <Text style={styles.emptyText}>No items found for this order</Text>
      )}
    </View>
  );

  const renderCustomerInfo = () => (
    <View style={styles.card}>
      <CardTitle icon="person-outline" title="Customer" />
      <View style={styles.customerRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(selectedOrder.customer?.name || '?').charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.flex1}>
          <Text style={styles.customerName}>{selectedOrder.customer?.name || 'Customer name not available'}</Text>
          <View style={styles.metaRow}>
            <Ionicons name="mail-outline" size={p(12)} color={COLORS.textMuted} />
            <Text style={styles.metaText} numberOfLines={1}>{selectedOrder.customer?.email || 'Email not available'}</Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderDeliveryAddress = () => {
    const a = selectedOrder.delivery_address;
    const lines = a
      ? [
          a.address_line,
          [a.city, a.taluka].filter(Boolean).join(', '),
          [a.district, a.state].filter(Boolean).join(', '),
          [a.country, a.pincode].filter(Boolean).join(' - '),
        ].filter(Boolean)
      : [];
    return (
      <View style={styles.card}>
        <CardTitle icon="location-outline" title="Delivery address" />
        {lines.length ? (
          <View style={styles.addressBox}>
            {a.address_label ? <Text style={styles.addressLabel}>{a.address_label}</Text> : null}
            {lines.map((line, i) => (
              <Text key={i} style={styles.addressText}>{line}</Text>
            ))}
          </View>
        ) : (
          <Text style={styles.emptyText}>Delivery address not available</Text>
        )}
      </View>
    );
  };

  const renderStatusModal = () => (
    <Modal visible={showStatusModal} transparent={true} animationType="slide" onRequestClose={closeStatusModal}>
      <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={styles.flex1} activeOpacity={1} onPress={closeStatusModal} />
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{showRejectionInput ? 'Reject item' : 'Respond to item'}</Text>
            <TouchableOpacity onPress={closeStatusModal} hitSlop={8}>
              <Ionicons name="close" size={p(22)} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={styles.sheetItem}>
            <View style={styles.itemThumb}>
              <Ionicons name="leaf" size={p(18)} color={COLORS.green} />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.itemName}>{selectedItem?.vegetable_name}</Text>
              <Text style={styles.itemMeta}>Quantity: {selectedItem?.quantity} {selectedItem?.unit_type}</Text>
            </View>
          </View>

          {showRejectionInput ? (
            <>
              <Text style={styles.inputLabel}>Reason for rejection</Text>
              <TextInput
                style={styles.rejectionInput}
                placeholder="e.g. Out of stock, quality not good today…"
                placeholderTextColor={COLORS.textLight}
                value={rejectionReason}
                onChangeText={setRejectionReason}
                multiline={true}
                numberOfLines={3}
                textAlignVertical="top"
              />
              <View style={styles.sheetButtons}>
                <TouchableOpacity
                  style={[styles.sheetButton, styles.sheetButtonGhost]}
                  onPress={() => {
                    setShowRejectionInput(false);
                    setRejectionReason('');
                  }}
                >
                  <Text style={styles.sheetButtonGhostText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.sheetButton, styles.sheetButtonDanger, (updatingItemStatus || !rejectionReason.trim()) && styles.disabled]}
                  onPress={handleRejectItem}
                  disabled={updatingItemStatus || !rejectionReason.trim()}
                >
                  {updatingItemStatus ? <ActivityIndicator size="small" color={COLORS.white} /> : null}
                  <Text style={styles.sheetButtonText}>Reject item</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={styles.sheetButtons}>
              <TouchableOpacity
                style={[styles.sheetButton, styles.sheetButtonDangerOutline]}
                onPress={() => setShowRejectionInput(true)}
                disabled={updatingItemStatus}
              >
                <Ionicons name="close" size={p(16)} color={COLORS.red} />
                <Text style={[styles.sheetButtonText, { color: COLORS.red }]}>Reject</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sheetButton, styles.sheetButtonPrimary, updatingItemStatus && styles.disabled]}
                onPress={handleAcceptItem}
                disabled={updatingItemStatus}
              >
                {updatingItemStatus ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Ionicons name="checkmark" size={p(16)} color={COLORS.white} />
                )}
                <Text style={styles.sheetButtonText}>Accept</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  const renderSkeletonLoader = () => (
    <View style={styles.skeletonContainer}>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(20)} width="40%" borderRadius={p(4)} />
        <SkeletonLoader height={p(14)} width="60%" borderRadius={p(4)} />
        <SkeletonLoader height={p(40)} width="100%" borderRadius={p(8)} />
      </View>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(18)} width="30%" borderRadius={p(4)} />
        <SkeletonLoader height={p(110)} width="100%" borderRadius={p(8)} />
      </View>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(18)} width="35%" borderRadius={p(4)} />
        <SkeletonLoader height={p(60)} width="100%" borderRadius={p(8)} />
      </View>
    </View>
  );

  const header = (
    <CustomerHeader
      title="Order Details"
      showBackButton={true}
      showNotification={true}
      onBackPress={() => navigation.goBack()}
      onNotificationPress={handleNotificationPress}
      navigation={navigation}
    />
  );

  // Show skeleton loader when loading specific order data
  if (loadingOrder || !selectedOrder) {
    return (
      <View style={styles.container}>
        {header}
        {renderSkeletonLoader()}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {header}

      <ScrollView style={styles.flex1} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {renderOrderHeader()}
        {renderActionBanner()}
        {renderOrderItems()}
        {renderCustomerInfo()}
        {renderDeliveryAddress()}
      </ScrollView>

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        message={error}
        onClose={() => {
          setShowErrorModal(false);
          dispatch(clearFarmerOrdersError());
        }}
      />

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        message={message}
        onClose={() => {
          setShowSuccessModal(false);
          dispatch(clearFarmerOrdersSuccess());
        }}
      />

      {/* Status Update Modal */}
      {renderStatusModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(28), gap: p(12) },
  disabled: { opacity: 0.6 },

  // Pills
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: p(4),
    borderRadius: p(20),
    paddingHorizontal: p(9),
    paddingVertical: p(3),
  },
  pillDot: { width: p(6), height: p(6), borderRadius: p(3) },
  pillText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold' },

  // Hero
  heroCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
  },
  heroTop: { flexDirection: 'row', alignItems: 'center' },
  orderId: { fontSize: p(20), fontFamily: 'Poppins-Bold', color: COLORS.text },
  orderDate: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: p(4) },
  metaText: { flexShrink: 1, fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  earnBox: {
    backgroundColor: COLORS.greenLight,
    borderRadius: p(12),
    paddingHorizontal: p(12),
    paddingVertical: p(6),
    alignItems: 'flex-end',
  },
  earnLabel: { fontSize: p(10), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  amountText: { fontSize: p(20), fontFamily: 'Poppins-Bold', color: COLORS.green, lineHeight: p(26) },
  heroDivider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: p(14) },
  heroStats: { flexDirection: 'row', justifyContent: 'space-between', gap: p(8) },
  heroStat: { flex: 1, gap: p(4) },
  heroStatLabel: { fontSize: p(10), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  heroStatValue: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },

  // Action banner
  actionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    backgroundColor: '#FFF6E5',
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: '#F7DFAE',
    padding: p(12),
  },
  actionBannerTitle: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: '#8A5A00' },
  actionBannerText: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: '#8A5A00' },

  // Cards
  card: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: p(12) },
  cardIcon: {
    width: p(30),
    height: p(30),
    borderRadius: p(9),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  cardTitle: { flex: 1, fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  cardTitleMeta: {
    fontSize: p(11),
    fontFamily: 'Poppins-Bold',
    color: COLORS.textMuted,
    backgroundColor: COLORS.bg,
    borderRadius: p(10),
    paddingHorizontal: p(8),
    paddingVertical: p(2),
  },
  emptyText: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Items
  itemRow: { paddingVertical: p(12) },
  itemRowBorder: { borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  itemTop: { flexDirection: 'row', alignItems: 'center' },
  itemThumb: {
    width: p(40),
    height: p(40),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  itemName: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  itemMeta: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  itemRight: { alignItems: 'flex-end', gap: p(4), marginLeft: p(8) },
  itemSubtotal: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.text },
  rejectionReason: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: p(6),
    backgroundColor: '#FDECEE',
    borderRadius: p(10),
    padding: p(10),
    marginTop: p(10),
  },
  rejectionLabel: { fontFamily: 'Poppins-SemiBold', color: COLORS.red },
  rejectionText: { flex: 1, fontSize: p(12), fontFamily: 'Poppins-Regular', color: '#8E1C24' },
  itemActions: { flexDirection: 'row', gap: p(10), marginTop: p(12) },
  itemActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(40),
    borderRadius: p(10),
  },
  rejectOutline: { borderWidth: 1, borderColor: '#F3B8BE', backgroundColor: '#FFF7F8' },
  acceptFilled: { backgroundColor: COLORS.green },
  itemActionText: { fontSize: p(13), fontFamily: 'Poppins-Bold' },

  // Customer / address
  customerRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: p(42),
    height: p(42),
    borderRadius: p(21),
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(12),
  },
  avatarText: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text },
  customerName: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  addressBox: { backgroundColor: COLORS.bg, borderRadius: p(12), padding: p(12) },
  addressLabel: { fontSize: p(12), fontFamily: 'Poppins-Bold', color: COLORS.text, marginBottom: p(2) },
  addressText: { fontSize: p(13), lineHeight: p(19), fontFamily: 'Poppins-Regular', color: '#4A4A4A' },

  // Bottom sheet
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: p(22),
    borderTopRightRadius: p(22),
    paddingHorizontal: p(18),
    paddingTop: p(10),
    paddingBottom: p(24),
  },
  sheetHandle: {
    alignSelf: 'center',
    width: p(40),
    height: p(4),
    borderRadius: p(2),
    backgroundColor: '#DDD',
    marginBottom: p(12),
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: p(14) },
  sheetTitle: { fontSize: p(17), fontFamily: 'Poppins-Bold', color: COLORS.text },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    padding: p(10),
    marginBottom: p(16),
  },
  inputLabel: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginBottom: p(6) },
  rejectionInput: {
    minHeight: p(90),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    backgroundColor: '#FAFAFA',
    padding: p(12),
    fontSize: p(14),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    marginBottom: p(16),
  },
  sheetButtons: { flexDirection: 'row', gap: p(10) },
  sheetButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(48),
    borderRadius: p(12),
  },
  sheetButtonPrimary: { backgroundColor: COLORS.green },
  sheetButtonDanger: { backgroundColor: COLORS.red },
  sheetButtonDangerOutline: { borderWidth: 1, borderColor: '#F3B8BE', backgroundColor: '#FFF7F8' },
  sheetButtonGhost: { backgroundColor: COLORS.bg },
  sheetButtonText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },
  sheetButtonGhostText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.text },

  // Skeleton
  skeletonContainer: { padding: p(14), gap: p(12) },
  skeletonSection: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
    gap: p(10),
  },
});

export default OrderDetailsScreen;
