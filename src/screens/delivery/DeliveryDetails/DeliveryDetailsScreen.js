import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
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
  fetchDeliveryDetails,
  clearDeliveryError
} from '../../../redux/slices/deliverySlice';
import { updateOrderStatus, updateAssignmentStatus, updatePaymentStatus } from '../../../redux/slices/todaysTaskSlice';
import ErrorModal from '../../../components/ErrorModal';
import SuccessModal from '../../../components/SuccessModal';

const DeliveryDetailsScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { deliveryDetails, loadingDetails, error } = useSelector(state => state.delivery);
  const { 
    loading: updateOrderStatusLoading, 
    error: updateOrderStatusError, 
    success: updateOrderStatusSuccess, 
    message: updateOrderStatusMessage,
    loading: updatePaymentStatusLoading,
    error: updatePaymentStatusError,
    success: updatePaymentStatusSuccess,
    message: updatePaymentStatusMessage
  } = useSelector(state => state.todaysTask);
  const { orderId } = route.params;
  
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      if (orderId) {
        dispatch(fetchDeliveryDetails(orderId));
      }
    }, [orderId])
  );

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
      dispatch(clearDeliveryError());
    }
  }, [error]);

  useEffect(() => {
    if (updateOrderStatusSuccess && updateOrderStatusMessage) {
      setShowSuccessModal(true);
    }
  }, [updateOrderStatusSuccess, updateOrderStatusMessage]);

  useEffect(() => {
    if (updateOrderStatusError || updatePaymentStatusError) {
      setShowErrorModal(true);
    }
  }, [updateOrderStatusError, updatePaymentStatusError]);

  useEffect(() => {
    if (updatePaymentStatusSuccess && updatePaymentStatusMessage) {
      setShowSuccessModal(true);
    }
  }, [updatePaymentStatusSuccess, updatePaymentStatusMessage]);

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleCallCustomer = (phone) => {
    Linking.openURL(`tel:${phone}`);
  };

  const handleCallFarmer = (phone) => {
    Linking.openURL(`tel:${phone}`);
  };

  const handleStartDelivery = () => {
    if (deliveryDetails?.order?.id) {
      dispatch(updateOrderStatus({ orderId: deliveryDetails.order.id, status: 'out_for_delivery' }));
    }
  };

  const handleMarkComplete = () => {
    if (deliveryDetails?.order?.id) {
      dispatch(updateOrderStatus({ orderId: deliveryDetails.order.id, status: 'delivered' }));
    }
  };

  const handleUpdateAssignmentStatus = (assignmentId, status) => {
    dispatch(updateAssignmentStatus({ assignmentId, status }));
  };

  const handleUpdatePaymentStatus = (orderId, paymentStatus) => {
    dispatch(updatePaymentStatus({ orderId, paymentStatus }));
  };

  const handleMarkPaymentPaid = () => {
    if (deliveryDetails?.order?.id) {
      dispatch(updatePaymentStatus({ orderId: deliveryDetails.order.id, paymentStatus: 'paid' }));
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'ready_for_delivery':
        return '#D9822B';
      case 'in_progress':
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
    switch (status) {
      case 'ready_for_delivery':
        return 'Ready for Delivery';
      case 'in_progress':
        return 'In Progress';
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

  const CardTitle = ({ icon, title, right }) => (
    <View style={styles.cardTitleRow}>
      <View style={styles.cardIcon}>
        <Icon name={icon} size={p(16)} color={COLORS.green} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
      {right}
    </View>
  );

  const ItemStatus = ({ status }) => {
    const ok = status === 'accepted';
    return (
      <View style={[styles.itemStatus, { backgroundColor: ok ? COLORS.greenLight : '#FDECEE' }]}>
        <Text style={[styles.itemStatusText, { color: ok ? COLORS.green : COLORS.red }]}>{prettyText(status)}</Text>
      </View>
    );
  };

  const renderCustomerInfo = () => {
    if (!deliveryDetails?.order?.customer) return null;
    const { customer } = deliveryDetails.order;

    return (
      <View style={styles.card}>
        <CardTitle icon="person-outline" title="Customer" />
        <View style={styles.personRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(customer.name || '?').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.flex1}>
            <Text style={styles.personName} numberOfLines={1}>{customer.name}</Text>
            <View style={styles.metaRow}>
              <Icon name="mail-outline" size={p(12)} color={COLORS.textMuted} />
              <Text style={styles.metaText} numberOfLines={1}>{customer.email}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.callButton} onPress={() => handleCallCustomer(customer.phone)} activeOpacity={0.8}>
            <Icon name="call-outline" size={p(15)} color={COLORS.green} />
            <Text style={styles.callButtonText}>{customer.phone}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderDeliveryAddress = () => {
    if (!deliveryDetails?.customerAddress) return null;

    return (
      <View style={styles.card}>
        <CardTitle icon="location-outline" title="Delivery address" />
        <View style={styles.addressBox}>
          <Text style={styles.addressText}>{deliveryDetails.customerAddress}</Text>
        </View>
      </View>
    );
  };

  const renderOrderInfo = () => {
    if (!deliveryDetails?.order) return null;
    const { order } = deliveryDetails;
    const color = getStatusColor(order.delivery_status);
    const paid = order.payment_status === 'paid';

    return (
      <View style={styles.card}>
        <View style={styles.summaryTop}>
          <View style={styles.flex1}>
            <Text style={styles.orderTitle}>Order #{order.id}</Text>
            <View style={[styles.statusPill, { backgroundColor: softBg(color) }]}>
              <View style={[styles.statusDot, { backgroundColor: color }]} />
              <Text style={[styles.statusText, { color }]}>{getStatusText(order.delivery_status)}</Text>
            </View>
          </View>
          <View style={styles.amountBox}>
            <Text style={styles.amountLabel}>Total</Text>
            <Text style={styles.amountValue}>₹{deliveryDetails.final_total}</Text>
          </View>
        </View>

        <View style={styles.summaryGrid}>
          <View style={styles.summaryTile}>
            <Text style={styles.tileLabel}>Payment</Text>
            <Text style={styles.tileValue} numberOfLines={1}>{prettyText(order.payment_method)}</Text>
            <Text style={[styles.tileSub, { color: paid ? COLORS.green : '#D9822B' }]}>{prettyText(order.payment_status)}</Text>
          </View>
          <View style={styles.summaryTile}>
            <Text style={styles.tileLabel}>Ordered on</Text>
            <Text style={styles.tileValue}>
              {new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderOrderItems = () => {
    if (!deliveryDetails?.order?.order_items) return null;
    const items = deliveryDetails.order.order_items;

    return (
      <View style={styles.card}>
        <CardTitle icon="basket-outline" title="Items" right={<Text style={styles.countBadge}>{items.length}</Text>} />
        {items.map((item, index) => (
          <View key={index} style={[styles.itemRow, index > 0 && styles.rowBorder]}>
            <View style={styles.itemThumb}>
              <Icon name="leaf-outline" size={p(17)} color={COLORS.green} />
            </View>
            <View style={styles.flex1}>
              <View style={styles.itemTop}>
                <Text style={styles.itemName} numberOfLines={1}>{item.vegetable?.name}</Text>
                <Text style={styles.itemSubtotal}>₹{item.subtotal}</Text>
              </View>
              <Text style={styles.itemDetails}>{item.quantity_kg} kg × ₹{item.price_per_kg}</Text>
              <View style={styles.itemMeta}>
                <View style={styles.metaChip}>
                  <Icon name="storefront-outline" size={p(10)} color={COLORS.textMuted} />
                  <Text style={styles.metaChipText} numberOfLines={1}>{item.farmer?.name || 'Farmer'}</Text>
                </View>
                <ItemStatus status={item.delivery_item_status} />
              </View>
            </View>
          </View>
        ))}
      </View>
    );
  };

  const renderFarmerAddresses = () => {
    if (!deliveryDetails?.farmerAddresses) return null;
    const farmers = deliveryDetails.farmerAddresses;

    return (
      <View style={styles.card}>
        <CardTitle icon="storefront-outline" title="Pickup points" right={<Text style={styles.countBadge}>{farmers.length}</Text>} />
        {farmers.map((farmer, index) => (
          <View key={index} style={[styles.farmerBlock, index > 0 && styles.rowBorder]}>
            <View style={styles.personRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(farmer.name || '?').charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.flex1}>
                <Text style={styles.personName} numberOfLines={1}>{farmer.name}</Text>
                <Text style={styles.metaText}>{farmer.itemCount} item(s)</Text>
              </View>
              <TouchableOpacity style={styles.callButton} onPress={() => handleCallFarmer(farmer.phone)} activeOpacity={0.8}>
                <Icon name="call-outline" size={p(15)} color={COLORS.green} />
                <Text style={styles.callButtonText}>{farmer.phone}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.addressBox}>
              <Text style={styles.addressText}>
                <Icon name="location-outline" size={p(13)} color={COLORS.green} />  {farmer.address}
              </Text>
            </View>

            {farmer.items.map((item, itemIndex) => (
              <View key={itemIndex} style={styles.farmerItemRow}>
                <Icon name="leaf-outline" size={p(14)} color={COLORS.green} />
                <Text style={styles.farmerItemName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.farmerItemQty}>{item.quantity} {item.unit}</Text>
                <ItemStatus status={item.status} />
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  };

  const renderActionButtons = () => {
    if (!deliveryDetails?.order) return null;
    const { order } = deliveryDetails;
    if (order.delivery_status !== 'out_for_delivery') return null;

    return (
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.actionButton, updateOrderStatusLoading && styles.disabledButton]}
          onPress={handleMarkComplete}
          disabled={updateOrderStatusLoading}
          activeOpacity={0.85}
        >
          {updateOrderStatusLoading ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Icon name="checkmark-circle-outline" size={p(18)} color={COLORS.white} />
          )}
          <Text style={styles.actionButtonText}>{updateOrderStatusLoading ? 'Completing…' : 'Mark complete'}</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderSkeletonLoader = () => (
    <View style={styles.scrollContent}>
      {[1, 2, 3].map((index) => (
        <View key={index} style={styles.card}>
          <SkeletonLoader height={p(18)} width="50%" borderRadius={p(4)} />
          <SkeletonLoader height={p(14)} width="80%" borderRadius={p(4)} style={styles.skelGap} />
          <SkeletonLoader height={p(50)} width="100%" borderRadius={p(12)} style={styles.skelGap} />
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.container}>
      <CustomerHeader title="Delivery Details" showBackButton={true} onBackPress={handleBackPress} navigation={navigation} />

      {loadingDetails ? (
        renderSkeletonLoader()
      ) : deliveryDetails ? (
        <>
          <ScrollView style={styles.flex1} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {renderOrderInfo()}
            {renderCustomerInfo()}
            {renderDeliveryAddress()}
            {renderOrderItems()}
            {renderFarmerAddresses()}
          </ScrollView>
          {renderActionButtons()}
        </>
      ) : (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIcon}>
            <Icon name="alert-circle-outline" size={p(36)} color={COLORS.textMuted} />
          </View>
          <Text style={styles.emptyText}>No delivery details found</Text>
          <Text style={styles.emptySubtext}>Unable to load delivery information</Text>
        </View>
      )}

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Success"
        message={updateOrderStatusMessage || "Order status updated successfully!"}
        buttonText="OK"
        onButtonPress={() => setShowSuccessModal(false)}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error"
        message={error || updateOrderStatusError || updatePaymentStatusError || "Failed to load delivery details. Please try again."}
        buttonText="OK"
        onButtonPress={() => setShowErrorModal(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  scrollContent: { padding: p(14), paddingBottom: p(24), gap: p(12) },
  skelGap: { marginTop: p(10) },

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
  rowBorder: { borderTopWidth: 1, borderTopColor: '#F0F0F0' },

  // Summary
  summaryTop: { flexDirection: 'row', alignItems: 'flex-start' },
  orderTitle: { fontSize: p(20), fontFamily: 'Poppins-Bold', color: COLORS.text },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: p(5),
    borderRadius: p(20),
    paddingHorizontal: p(9),
    paddingVertical: p(3),
    marginTop: p(4),
  },
  statusDot: { width: p(6), height: p(6), borderRadius: p(3) },
  statusText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold' },
  amountBox: { alignItems: 'flex-end' },
  amountLabel: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  amountValue: { fontSize: p(22), fontFamily: 'Poppins-Bold', color: COLORS.green, lineHeight: p(28) },
  summaryGrid: { flexDirection: 'row', gap: p(10), marginTop: p(14) },
  summaryTile: { flex: 1, backgroundColor: COLORS.bg, borderRadius: p(12), padding: p(10) },
  tileLabel: { fontSize: p(10), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  tileValue: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.text },
  tileSub: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },

  // Address
  addressBox: { backgroundColor: COLORS.bg, borderRadius: p(12), padding: p(12), marginTop: p(10) },
  addressText: { fontSize: p(13), lineHeight: p(19), fontFamily: 'Poppins-Regular', color: COLORS.text },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: p(14), marginTop: p(10) },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: p(5) },
  metaText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // QR
  qrContainer: {
    alignItems: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.green,
    backgroundColor: '#F7FFF8',
    borderRadius: p(12),
    padding: p(14),
  },
  qrImage: { width: p(180), height: p(180), backgroundColor: COLORS.white, borderRadius: p(8) },
  qrText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green, marginTop: p(10), textAlign: 'center' },

  // Items
  itemRow: { flexDirection: 'row', paddingVertical: p(12), gap: p(10) },
  itemThumb: {
    width: p(38),
    height: p(38),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  itemName: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginRight: p(8) },
  itemSubtotal: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.text },
  itemDetails: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  itemDescription: { fontSize: p(11), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: COLORS.textLight, marginTop: p(2) },
  itemMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: p(6), marginTop: p(6) },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(3),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(20),
    paddingHorizontal: p(8),
    paddingVertical: p(2),
  },
  metaChipText: { fontSize: p(10), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  itemStatus: { borderRadius: p(20), paddingHorizontal: p(8), paddingVertical: p(2) },
  itemStatusText: { fontSize: p(10), fontFamily: 'Poppins-SemiBold' },

  // Farmers
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: p(4) },
  farmerItemRow: { flexDirection: 'row', alignItems: 'center', gap: p(8), marginTop: p(10) },
  farmerItemName: { flex: 1, fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  farmerItemQty: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  farmerBlock: { paddingVertical: p(10) },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: p(10) },
  avatar: {
    width: p(38),
    height: p(38),
    borderRadius: p(19),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.green },
  personName: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  personMeta: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    borderWidth: 1,
    borderColor: '#CDEBD2',
    borderRadius: p(20),
    paddingHorizontal: p(12),
    paddingVertical: p(5),
  },
  callButtonText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },

  // Bottom actions
  bottomBar: {
    backgroundColor: COLORS.white,
    paddingHorizontal: p(14),
    paddingTop: p(10),
    paddingBottom: p(14),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: p(10),
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(48),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
  },
  actionButtonOutline: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: '#CDEBD2' },
  disabledButton: { opacity: 0.6 },
  actionButtonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },
  actionButtonTextOutline: { color: COLORS.green },
  completedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(46),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
  },
  completedText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.green },

  // Empty
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: p(32) },
  emptyIcon: {
    width: p(80),
    height: p(80),
    borderRadius: p(40),
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(14) },
  emptySubtext: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(2) },
});

export default DeliveryDetailsScreen;
