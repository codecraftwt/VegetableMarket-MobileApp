import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useSelector, useDispatch } from 'react-redux';
import { fetchMyOrders, clearOrdersError, cancelOrder, clearCancelOrderError, submitReview, clearSubmitReviewError } from '../../../redux/slices/ordersSlice';
import { ReviewModal, ConfirmationModal } from '../../../components';
import SkeletonLoader from '../../../components/SkeletonLoader';
import { createBackPressHandler } from '../../../utils/navigationUtils';

const MyOrdersScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { orders, loading, error } = useSelector(state => state.orders);
  const { cancelOrderError, submitReviewLoading, submitReviewError } = useSelector(state => state.orders);
  const [refreshing, setRefreshing] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [cancellingOrders, setCancellingOrders] = useState(new Set());

  useEffect(() => {
    dispatch(fetchMyOrders());
  }, [dispatch]);

  // Cleanup cancelling orders when component unmounts
  useEffect(() => {
    return () => {
      setCancellingOrders(new Set());
    };
  }, []);

  useEffect(() => {
    if (error) {
      Alert.alert('Error', error);
      dispatch(clearOrdersError());
    }
  }, [error, dispatch]);

  useEffect(() => {
    if (cancelOrderError) {
      Alert.alert('Error', cancelOrderError);
      dispatch(clearCancelOrderError());
    }
  }, [cancelOrderError, dispatch]);

  useEffect(() => {
    if (submitReviewError) {
      Alert.alert('Error', submitReviewError);
      dispatch(clearSubmitReviewError());
    }
  }, [submitReviewError, dispatch]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await dispatch(fetchMyOrders()).unwrap();
    } catch (error) {
      // Error is already handled by the slice
    } finally {
      setRefreshing(false);
    }
  };

  const handleBackPress = createBackPressHandler(navigation, 'MyOrders');

  const handleCancelOrder = (order) => {
    setSelectedOrder(order);
    setShowCancelModal(true);
  };

  const handleConfirmCancelOrder = async () => {
    if (!selectedOrder) return;
    
    const orderId = selectedOrder.order_id;
    
    try {
      // Add this order to cancelling set
      setCancellingOrders(prev => new Set(prev).add(orderId));
      
      await dispatch(cancelOrder(orderId)).unwrap();
      setSuccessMessage('Order cancelled successfully!');
      setShowSuccessModal(true);
      setShowCancelModal(false);
      setSelectedOrder(null);
      
      // Remove from cancelling set
      setCancellingOrders(prev => {
        const newSet = new Set(prev);
        newSet.delete(orderId);
        return newSet;
      });
      
      // Refresh orders to get updated status
      dispatch(fetchMyOrders());
    } catch (error) {
      // Remove from cancelling set on error
      setCancellingOrders(prev => {
        const newSet = new Set(prev);
        newSet.delete(orderId);
        return newSet;
      });
    }
  };

  const handleReviewOrder = (order) => {
    setSelectedOrder(order);
    setShowReviewModal(true);
  };

  const handleSubmitReview = async (reviewData) => {
    try {
      await dispatch(submitReview({ orderId: selectedOrder.order_id, reviewData })).unwrap();
      Alert.alert('Success', 'Review submitted successfully!');
      setShowReviewModal(false);
      setSelectedOrder(null);
      // Refresh orders to get updated review status
      dispatch(fetchMyOrders());
    } catch (error) {
      // Error is already handled by the slice
    }
  };

  const normalizeStatus = (status = '') => {
    return status
      ?.toString()
      .replace(/_/g, ' ')
      .toLowerCase()
      .trim();
  };

  const getFriendlyStatus = (status, context = 'generic') => {
    const normalized = normalizeStatus(status);

    switch (normalized) {
      case 'ready for delivery':
        return 'Ready for delivery';
      case 'out for delivery':
        return 'Out for delivery';
      case 'pending':
        return 'Pending';
      case 'processing':
        return 'Processing';
      case 'delivered':
        return 'Delivered';
      case 'cancelled':
        return 'Cancelled';
      case 'partial':
        return context === 'item' ? 'Partially delivered' : 'Partial';
      default: {
        if (!status) return 'Unknown';
        const label = status.toString().replace(/_/g, ' ');
        return label.charAt(0).toUpperCase() + label.slice(1);
      }
    }
  };

  const getStatusVisual = (status = '', isCanceled = false) => {
    if (isCanceled) return { icon: 'close-circle-outline', color: COLORS.red, bg: '#FDECEE' };
    switch (normalizeStatus(status)) {
      case 'pending':
        return { icon: 'time-outline', color: '#D9822B', bg: '#FFF4E5' };
      case 'processing':
        return { icon: 'sync-outline', color: COLORS.blue, bg: '#EAF1FE' };
      case 'ready for delivery':
        return { icon: 'cube-outline', color: COLORS.blue, bg: '#EAF1FE' };
      case 'out for delivery':
        return { icon: 'bicycle-outline', color: '#D9822B', bg: '#FFF4E5' };
      case 'delivered':
        return { icon: 'checkmark-circle-outline', color: COLORS.green, bg: COLORS.greenLight };
      case 'cancelled':
        return { icon: 'close-circle-outline', color: COLORS.red, bg: '#FDECEE' };
      case 'partial':
        return { icon: 'pie-chart-outline', color: '#D9822B', bg: '#FFF4E5' };
      default:
        return { icon: 'ellipse-outline', color: COLORS.textMuted, bg: COLORS.bg };
    }
  };

  const getItemsPreview = (items = []) => {
    const names = items.map(i => i.vegetable_name || i.name).filter(Boolean);
    if (names.length === 0) return `${items.length} item${items.length !== 1 ? 's' : ''}`;
    const shown = names.slice(0, 2).join(', ');
    return names.length > 2 ? `${shown} +${names.length - 2} more` : shown;
  };

  // Plain render function (avoids remounting cards on every render)
  const renderOrderCard = (order) => {
    const isThisOrderCancelling = cancellingOrders.has(order.order_id);
    const status = normalizeStatus(order.delivery_status);
    const visual = getStatusVisual(order.delivery_status, order.is_canceled);
    const items = order.items || [];
    const canCancel =
      !order.is_canceled &&
      !['out for delivery', 'in transit', 'picked up', 'on route', 'delivered', 'cancelled', 'canceled'].includes(status);
    const canReview = status === 'delivered' && !order.is_reviewed;

    return (
      <TouchableOpacity
        key={order.order_id}
        style={styles.orderCard}
        onPress={() => navigation.navigate('OrderDetails', { order })}
        activeOpacity={0.85}
      >
        {/* Header */}
        <View style={styles.orderHeader}>
          <View style={[styles.statusIcon, { backgroundColor: visual.bg }]}>
            <Ionicons name={visual.icon} size={p(20)} color={visual.color} />
          </View>
          <View style={styles.orderInfo}>
            <Text style={styles.orderNumber}>Order #ORD-{order.order_id}</Text>
            <Text style={styles.orderDate}>{order.created_at}</Text>
          </View>
          <View style={styles.orderTotal}>
            <Text style={styles.totalAmount}>₹{order.final_amount}</Text>
            <Ionicons name="chevron-forward" size={p(16)} color={COLORS.textLight} />
          </View>
        </View>

        {/* Items */}
        <View style={styles.itemsPreview}>
          <Ionicons name="basket-outline" size={p(15)} color={COLORS.textMuted} />
          <Text style={styles.itemsPreviewText} numberOfLines={1}>{getItemsPreview(items)}</Text>
          <Text style={styles.itemsCount}>
            {items.length} item{items.length !== 1 ? 's' : ''}
          </Text>
        </View>

        {/* Status pills */}
        <View style={styles.statusSection}>
          <View style={[styles.statusPill, { backgroundColor: visual.bg }]}>
            <View style={[styles.statusDot, { backgroundColor: visual.color }]} />
            <Text style={[styles.statusText, { color: visual.color }]}>
              {order.is_canceled ? 'Cancelled' : getFriendlyStatus(order.delivery_status, 'delivery')}
            </Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: order.is_paid ? COLORS.greenLight : '#FFF4E5' }]}>
            <Ionicons name="card-outline" size={p(12)} color={order.is_paid ? COLORS.green : '#D9822B'} />
            <Text style={[styles.statusText, { color: order.is_paid ? COLORS.green : '#D9822B' }]}>
              {getFriendlyStatus(order.payment_status, 'payment')}
            </Text>
          </View>
        </View>

        {/* Actions */}
        {(canCancel || canReview || order.is_reviewed) && (
          <View style={styles.actionsRow}>
            {canCancel && (
              <TouchableOpacity
                style={[styles.cancelButton, isThisOrderCancelling && styles.buttonDisabled]}
                onPress={() => handleCancelOrder(order)}
                activeOpacity={0.8}
                disabled={isThisOrderCancelling}
              >
                {isThisOrderCancelling ? (
                  <ActivityIndicator size="small" color={COLORS.red} />
                ) : (
                  <Ionicons name="close-circle-outline" size={p(15)} color={COLORS.red} />
                )}
                <Text style={styles.cancelButtonText}>
                  {isThisOrderCancelling ? 'Cancelling...' : 'Cancel order'}
                </Text>
              </TouchableOpacity>
            )}

            {canReview && (
              <TouchableOpacity
                style={styles.reviewButton}
                onPress={() => handleReviewOrder(order)}
                activeOpacity={0.8}
              >
                <Ionicons name="star" size={p(14)} color="#F5A623" />
                <Text style={styles.reviewButtonText}>Rate this order</Text>
              </TouchableOpacity>
            )}

            {order.is_reviewed && (
              <View style={styles.reviewedSection}>
                <Ionicons name="checkmark-circle" size={p(15)} color={COLORS.green} />
                <Text style={styles.reviewedText}>Review submitted</Text>
              </View>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <CustomerHeader
          title="My Orders"
          showBackButton={true}
          onBackPress={handleBackPress}
          showNotification={true}
          navigation={navigation}
          backgroundColor={COLORS.customerHeader}
        />
        <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.headerSection}>
            <SkeletonLoader type="text" width="40%" height={p(20)} style={styles.skeletonLine} />
            <SkeletonLoader type="text" width="65%" height={p(14)} />
          </View>
          {[1, 2, 3].map(item => (
            <View key={item} style={styles.orderCard}>
              <View style={styles.orderHeader}>
                <SkeletonLoader type="category" width={p(42)} height={p(42)} borderRadius={p(12)} />
                <View style={styles.orderInfo}>
                  <SkeletonLoader type="text" width="70%" height={p(16)} style={styles.skeletonLine} />
                  <SkeletonLoader type="text" width="45%" height={p(12)} />
                </View>
                <SkeletonLoader type="text" width={p(60)} height={p(18)} />
              </View>
              <SkeletonLoader type="text" width="85%" height={p(14)} style={styles.skeletonGap} />
              <View style={styles.statusSection}>
                <SkeletonLoader type="category" width={p(90)} height={p(24)} borderRadius={p(12)} />
                <SkeletonLoader type="category" width={p(80)} height={p(24)} borderRadius={p(12)} />
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="My Orders"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={true}
        navigation={navigation}
        backgroundColor={COLORS.customerHeader}
      />

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, orders.length === 0 && styles.scrollEmpty]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.green]} tintColor={COLORS.green} />
        }
      >
        {orders.length > 0 ? (
          <>
            <View style={styles.headerSection}>
              <Text style={styles.sectionTitle}>Order history</Text>
              <Text style={styles.sectionSubtitle}>
                {orders.length} order{orders.length !== 1 ? 's' : ''} · Tap an order to track it
              </Text>
            </View>

            {orders.map(renderOrderCard)}
          </>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="bag-handle-outline" size={p(44)} color={COLORS.green} />
            </View>
            <Text style={styles.emptyStateTitle}>No orders yet</Text>
            <Text style={styles.emptyStateSubtitle}>
              Your orders will show up here once you shop for fresh vegetables.
            </Text>
            <TouchableOpacity
              style={styles.shopNowButton}
              onPress={() => navigation.navigate('App', { screen: 'BucketTab' })}
              activeOpacity={0.85}
            >
              <Text style={styles.shopNowText}>Start shopping</Text>
              <Ionicons name="arrow-forward" size={p(16)} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Review Modal */}
      <ReviewModal
        visible={showReviewModal}
        onClose={() => {
          setShowReviewModal(false);
          setSelectedOrder(null);
        }}
        onSubmit={handleSubmitReview}
        order={selectedOrder}
        loading={submitReviewLoading}
      />

      {/* Cancel Order Confirmation Modal */}
      <ConfirmationModal
        visible={showCancelModal}
        onClose={() => {
          setShowCancelModal(false);
          setSelectedOrder(null);
        }}
        onConfirm={handleConfirmCancelOrder}
        title="Cancel order"
        message={`Cancel order #ORD-${selectedOrder?.order_id}? This cannot be undone.`}
        confirmText="Yes, cancel"
        cancelText="No"
        type="warning"
        loading={selectedOrder ? cancellingOrders.has(selectedOrder.order_id) : false}
      />

      {/* Success Modal */}
      <ConfirmationModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        onConfirm={() => setShowSuccessModal(false)}
        title="Success!"
        message={successMessage}
        confirmText="OK"
        type="success"
        showCancel={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { flex: 1, paddingHorizontal: p(14) },
  scrollContent: { paddingBottom: p(20) },
  scrollEmpty: { flexGrow: 1 },

  // Header Section
  headerSection: { marginTop: p(14), marginBottom: p(12), marginLeft: p(2) },
  sectionTitle: { fontSize: p(17), color: COLORS.text, fontFamily: 'Poppins-Bold' },
  sectionSubtitle: { fontSize: p(12), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },

  // Order Card
  orderCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  orderHeader: { flexDirection: 'row', alignItems: 'center', gap: p(12) },
  statusIcon: {
    width: p(42),
    height: p(42),
    borderRadius: p(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderInfo: { flex: 1 },
  orderNumber: { fontSize: p(14), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  orderDate: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular', marginTop: p(1) },
  orderTotal: { flexDirection: 'row', alignItems: 'center', gap: p(2) },
  totalAmount: { fontSize: p(15), color: COLORS.text, fontFamily: 'Poppins-Bold' },

  // Items preview
  itemsPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
    marginTop: p(12),
    paddingVertical: p(9),
    paddingHorizontal: p(10),
    backgroundColor: '#FAFAFA',
    borderRadius: p(10),
  },
  itemsPreviewText: { flex: 1, fontSize: p(12), color: COLORS.text, fontFamily: 'Poppins-Regular' },
  itemsCount: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-SemiBold' },

  // Status pills
  statusSection: { flexDirection: 'row', flexWrap: 'wrap', gap: p(8), marginTop: p(10) },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(5),
    paddingHorizontal: p(10),
    paddingVertical: p(4),
    borderRadius: p(20),
  },
  statusDot: { width: p(6), height: p(6), borderRadius: p(3) },
  statusText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold' },

  // Actions
  actionsRow: {
    flexDirection: 'row',
    gap: p(8),
    marginTop: p(12),
    paddingTop: p(12),
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  cancelButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(38),
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: '#F8D3D7',
    backgroundColor: COLORS.white,
  },
  cancelButtonText: { fontSize: p(12), color: COLORS.red, fontFamily: 'Poppins-SemiBold' },
  buttonDisabled: { opacity: 0.7 },
  reviewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(38),
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: '#F7DFA0',
    backgroundColor: '#FFFBEB',
  },
  reviewButtonText: { fontSize: p(12), color: '#9A6B00', fontFamily: 'Poppins-SemiBold' },
  reviewedSection: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: p(6), height: p(38) },
  reviewedText: { fontSize: p(12), color: COLORS.green, fontFamily: 'Poppins-SemiBold' },

  // Empty State
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: p(24), paddingVertical: p(40) },
  emptyIconCircle: {
    width: p(92),
    height: p(92),
    borderRadius: p(46),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateTitle: { fontSize: p(17), color: COLORS.text, fontFamily: 'Poppins-SemiBold', marginTop: p(16), marginBottom: p(6) },
  emptyStateSubtitle: {
    fontSize: p(13),
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: p(19),
    fontFamily: 'Poppins-Regular',
    marginBottom: p(22),
  },
  shopNowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.green,
    paddingHorizontal: p(26),
    paddingVertical: p(12),
    borderRadius: p(14),
  },
  shopNowText: { color: COLORS.white, fontSize: p(14), fontFamily: 'Poppins-SemiBold' },

  // Skeleton
  skeletonLine: { marginBottom: p(6) },
  skeletonGap: { marginTop: p(12) },
});

export default MyOrdersScreen;
