import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import CustomerHeader from '../../../components/CustomerHeader';
import Icon from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { updateTaskStatus, updatePaymentStatus } from '../../../redux/slices/todaysTaskSlice';
import { showAlert } from '../../../components/AppAlert';

const TodaysTaskDetailsScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { taskData } = route.params;
  const { loading: updatePaymentStatusLoading } = useSelector(state => state.todaysTask);
  
  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleCallFarmer = (phone) => {
    Linking.openURL(`tel:${phone}`);
  };

  const handleStatusChange = (taskId, newStatus) => {
    showAlert(
      'Confirm Action',
      `Are you sure you want to mark this delivery as ${newStatus}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: () => {
            dispatch(updateTaskStatus({ taskId, status: newStatus }));
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handlePaymentStatusChange = (orderId, paymentStatus) => {
    showAlert(
      'Confirm Payment',
      `Are you sure you want to mark payment as ${paymentStatus}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: () => {
            dispatch(updatePaymentStatus({ orderId, paymentStatus }));
            // Navigate back after payment status update
            navigation.goBack();
          },
        },
      ]
    );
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

  const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

  const CardTitle = ({ icon, title, right }) => (
    <View style={styles.cardTitleRow}>
      <View style={styles.cardIcon}>
        <Icon name={icon} size={p(16)} color={COLORS.green} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
      {right}
    </View>
  );

  const renderOrderInfo = () => {
    if (!taskData) return null;
    const normalizedTaskStatus = normalizeDeliveryStatus(taskData.delivery_status);
    const color = getStatusColor(normalizedTaskStatus);
    const paid = taskData.payment_status === 'paid';

    return (
      <View style={styles.card}>
        <View style={styles.summaryTop}>
          <View style={styles.flex1}>
            <Text style={styles.orderTitle}>Order #{taskData.id}</Text>
            <View style={[styles.statusPill, { backgroundColor: softBg(color) }]}>
              <View style={[styles.statusDot, { backgroundColor: color }]} />
              <Text style={[styles.statusText, { color }]}>{getStatusText(normalizedTaskStatus)}</Text>
            </View>
          </View>
          <View style={styles.amountBox}>
            <Text style={styles.amountLabel}>{paid ? 'Paid' : 'To collect'}</Text>
            <Text style={styles.amountValue}>₹{taskData.final_amount ?? taskData.total_amount}</Text>
          </View>
        </View>

        <View style={styles.summaryGrid}>
          <View style={styles.summaryTile}>
            <Text style={styles.tileLabel}>Payment</Text>
            <Text style={styles.tileValue} numberOfLines={1}>{prettyText(taskData.payment_method)}</Text>
            <Text style={[styles.tileSub, { color: paid ? COLORS.green : '#D9822B' }]}>{prettyText(taskData.payment_status)}</Text>
          </View>
          <View style={styles.summaryTile}>
            <Text style={styles.tileLabel}>Ordered on</Text>
            <Text style={styles.tileValue}>{formatDate(taskData.created_at)}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderCustomerInfo = () => {
    if (!taskData?.delivery_address) return null;
    const a = taskData.delivery_address;
    const address = `${a.address_line}, ${a.city}, ${a.state} - ${a.pincode}`;

    return (
      <View style={styles.card}>
        <CardTitle icon="location-outline" title="Delivery address" />
        <View style={styles.addressBox}>
          <Text style={styles.addressText}>{address}</Text>
        </View>
        <View style={styles.metaGrid}>
          <View style={styles.metaItem}>
            <Icon name="business-outline" size={p(14)} color={COLORS.textMuted} />
            <Text style={styles.metaText}>{a.district || '—'}</Text>
          </View>
          <View style={styles.metaItem}>
            <Icon name="globe-outline" size={p(14)} color={COLORS.textMuted} />
            <Text style={styles.metaText}>{a.country || '—'}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderUPIQR = () => {
    if (!taskData?.upi_qr_url) return null;

    return (
      <View style={styles.card}>
        <CardTitle icon="qr-code-outline" title="Payment QR code" />
        <View style={styles.qrContainer}>
          <Image source={{ uri: taskData.upi_qr_url }} style={styles.qrImage} resizeMode="contain" />
          <Text style={styles.qrText}>Ask the customer to scan this QR code to pay</Text>
        </View>
      </View>
    );
  };

  const renderOrderItems = () => {
    if (!taskData?.order_items) return null;

    return (
      <View style={styles.card}>
        <CardTitle
          icon="basket-outline"
          title="Items"
          right={<Text style={styles.countBadge}>{taskData.order_items.length}</Text>}
        />
        {taskData.order_items.map((item, index) => {
          const ok = item.delivery_item_status === 'accepted';
          return (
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
                {item.vegetable?.description ? (
                  <Text style={styles.itemDescription} numberOfLines={2}>{item.vegetable.description}</Text>
                ) : null}
                <View style={styles.itemMeta}>
                  <View style={styles.metaChip}>
                    <Icon name="star" size={p(10)} color="#D9A100" />
                    <Text style={styles.metaChipText}>Grade {item.vegetable?.grade || '—'}</Text>
                  </View>
                  {item.vegetable?.is_organic ? (
                    <View style={styles.metaChip}>
                      <Icon name="leaf" size={p(10)} color={COLORS.green} />
                      <Text style={styles.metaChipText}>Organic</Text>
                    </View>
                  ) : null}
                  <View style={[styles.itemStatus, { backgroundColor: ok ? COLORS.greenLight : '#FDECEE' }]}>
                    <Text style={[styles.itemStatusText, { color: ok ? COLORS.green : COLORS.red }]}>
                      {prettyText(item.delivery_item_status)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  const renderFarmerInfo = () => {
    if (!taskData?.uniqueFarmers || taskData.uniqueFarmers.length === 0) return null;

    return (
      <View style={styles.card}>
        <CardTitle icon="storefront-outline" title="Farmers" />
        {taskData.uniqueFarmers.map((farmer, index) => (
          <View key={index} style={[styles.farmerBlock, index > 0 && styles.rowBorder]}>
            <View style={styles.personRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(farmer.name || '?').charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.flex1}>
                <Text style={styles.personName} numberOfLines={1}>{farmer.name}</Text>
                <Text style={styles.personMeta} numberOfLines={1}>{farmer.email}</Text>
              </View>
              <TouchableOpacity style={styles.callButton} onPress={() => handleCallFarmer(farmer.phone)} activeOpacity={0.8}>
                <Icon name="call-outline" size={p(15)} color={COLORS.green} />
                <Text style={styles.callButtonText}>Call</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.metaGrid}>
              <View style={styles.metaItem}>
                <Icon name="call-outline" size={p(13)} color={COLORS.textMuted} />
                <Text style={styles.metaText}>{farmer.phone}</Text>
              </View>
              <View style={styles.metaItem}>
                <Icon name="calendar-outline" size={p(13)} color={COLORS.textMuted} />
                <Text style={styles.metaText}>Joined {formatDate(farmer.created_at)}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    );
  };

  const renderActionButtons = () => {
    if (!taskData) return null;
    const normalizedTaskStatus = normalizeDeliveryStatus(taskData.delivery_status);

    const showStart = normalizedTaskStatus === 'ready_for_delivery';
    const showComplete = normalizedTaskStatus === 'out_for_delivery';
    const showDone = normalizedTaskStatus === 'delivered';
    const showPayment = taskData.payment_status === 'pending';
    if (!showStart && !showComplete && !showDone && !showPayment) return null;

    return (
      <View style={styles.bottomBar}>
        {showStart && (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleStatusChange(taskData.id, 'in_progress')}
            activeOpacity={0.85}
          >
            <Icon name="play-circle-outline" size={p(18)} color={COLORS.white} />
            <Text style={styles.actionButtonText}>Start delivery</Text>
          </TouchableOpacity>
        )}

        {showComplete && (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleStatusChange(taskData.id, 'delivered')}
            activeOpacity={0.85}
          >
            <Icon name="checkmark-circle-outline" size={p(18)} color={COLORS.white} />
            <Text style={styles.actionButtonText}>Mark complete</Text>
          </TouchableOpacity>
        )}

        {showDone && (
          <View style={styles.completedIndicator}>
            <Icon name="checkmark-circle" size={p(20)} color={COLORS.green} />
            <Text style={styles.completedText}>Delivery completed</Text>
          </View>
        )}

        {showPayment && (
          <TouchableOpacity
            style={[styles.actionButton, styles.actionButtonOutline, updatePaymentStatusLoading && styles.disabledButton]}
            onPress={() => handlePaymentStatusChange(taskData.id, 'paid')}
            disabled={updatePaymentStatusLoading}
            activeOpacity={0.85}
          >
            {updatePaymentStatusLoading ? (
              <ActivityIndicator size="small" color={COLORS.green} />
            ) : (
              <Icon name="cash-outline" size={p(18)} color={COLORS.green} />
            )}
            <Text style={[styles.actionButtonText, styles.actionButtonTextOutline]}>
              {updatePaymentStatusLoading ? 'Updating…' : 'Mark payment paid'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (!taskData) {
    return (
      <View style={styles.container}>
        <CustomerHeader title="Task Details" showBackButton={true} onBackPress={handleBackPress} navigation={navigation} />
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIcon}>
            <Icon name="alert-circle-outline" size={p(36)} color={COLORS.textMuted} />
          </View>
          <Text style={styles.emptyText}>No task data found</Text>
          <Text style={styles.emptySubtext}>Unable to load task information</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CustomerHeader title="Task Details" showBackButton={true} onBackPress={handleBackPress} navigation={navigation} />

      <ScrollView style={styles.flex1} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {renderOrderInfo()}
        {renderCustomerInfo()}
        {renderUPIQR()}
        {renderOrderItems()}
        {renderFarmerInfo()}
      </ScrollView>

      {renderActionButtons()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  scrollContent: { padding: p(14), paddingBottom: p(24), gap: p(12) },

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
  addressBox: { backgroundColor: COLORS.bg, borderRadius: p(12), padding: p(12) },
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

export default TodaysTaskDetailsScreen;
