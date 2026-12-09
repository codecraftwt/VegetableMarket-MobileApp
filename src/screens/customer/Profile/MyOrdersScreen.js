import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import Icon from 'react-native-vector-icons/FontAwesome';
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

  const getStatusIcon = (status = '') => {
    const normalized = normalizeStatus(status);
    switch (normalized) {
      case 'pending':
        return 'clock-o';
      case 'processing':
        return 'cog';
      case 'out for delivery':
        return 'truck';
      case 'delivered':
        return 'check-circle';
      case 'paid':
        return 'credit-card';
      default:
        return 'info-circle';
    }
  };

  const getStatusColor = (status = '') => {
    const normalized = normalizeStatus(status);
    switch (normalized) {
      case 'pending':
        return '#FF9800';
      case 'processing':
        return '#2196F3';
      case 'out for delivery':
        return '#FF9800';
      case 'delivered':
        return '#4CAF50';
      case 'paid':
        return '#4CAF50';
      default:
        return '#666';
    }
  };

  const OrderCard = ({ order }) => {
    const isThisOrderCancelling = cancellingOrders.has(order.order_id);
    
    return (
      <TouchableOpacity 
        style={styles.orderCard}
        onPress={() => navigation.navigate('OrderDetails', { order })}
        activeOpacity={0.8}
      >
        {/* Order Header */}
        <View style={styles.orderHeader}>
          <View style={styles.orderInfo}>
            <Text style={styles.orderNumber}>ORD-{order.order_id}</Text>
            <Text style={styles.orderDate}>{order.created_at}</Text>
          </View>
          <View style={styles.orderTotal}>
            <Text style={styles.totalAmount}>₹{order.final_amount}</Text>
          </View>
        </View>

        {/* Status Section */}
        <View style={styles.statusSection}>
          <View style={[styles.statusPill, { backgroundColor: order.is_paid ? '#EAF6EC' : '#FFF4E5' }]}>
            <Icon name="credit-card" size={12} color={order.is_paid ? COLORS.green : '#E67E22'} />
            <Text style={[styles.statusText, { color: order.is_paid ? COLORS.green : '#E67E22' }]}>
              {getFriendlyStatus(order.payment_status, 'payment')}
            </Text>
          </View>
          
          <View style={[styles.statusPill, { backgroundColor: getStatusColor(order.delivery_status) + '15' }]}>
            <Icon name={getStatusIcon(order.delivery_status)} size={12} color={getStatusColor(order.delivery_status)} />
            <Text style={[styles.statusText, { color: getStatusColor(order.delivery_status) }]}>
              {getFriendlyStatus(order.delivery_status, 'delivery')}
            </Text>
          </View>
        </View>

        {/* Items Preview */}
        <View style={styles.itemsPreview}>
          <View style={styles.itemsPreviewLeft}>
            <Icon name="shopping-bag" size={13} color={COLORS.green} />
            <Text style={styles.itemsPreviewText}>
              {order.items.length} item{order.items.length !== 1 ? 's' : ''} • Tap to view details
            </Text>
          </View>
          <Icon name="chevron-right" size={12} color={COLORS.textLight} />
        </View>

        {/* Cancel Order Button - Only show for cancellable orders */}
        {normalizeStatus(order.delivery_status) !== 'delivered' && !order.is_canceled && (
          <View style={styles.cancelSection}>
            <TouchableOpacity 
              style={[styles.cancelButton, isThisOrderCancelling && styles.buttonDisabled]}
              onPress={() => handleCancelOrder(order)}
              activeOpacity={0.8}
              disabled={isThisOrderCancelling}
            >
              {isThisOrderCancelling ? (
                <ActivityIndicator size="small" color="#dc3545" />
              ) : (
                <Icon name="times-circle" size={14} color="#dc3545" />
              )}
              <Text style={styles.cancelButtonText}>
                {isThisOrderCancelling ? 'Cancelling...' : 'Cancel Order'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Review Order Button - Only show for delivered orders that haven't been reviewed */}
        {normalizeStatus(order.delivery_status) === 'delivered' && !order.is_reviewed && (
          <View style={styles.reviewSection}>
            <TouchableOpacity 
              style={styles.reviewButton}
              onPress={() => handleReviewOrder(order)}
              activeOpacity={0.8}
            >
              <Icon name="star" size={14} color="#FFD700" />
              <Text style={styles.reviewButtonText}>Review Order</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Already Reviewed Indicator */}
        {order.is_reviewed && (
          <View style={styles.reviewedSection}>
            <Icon name="check-circle" size={14} color="#4CAF50" />
            <Text style={styles.reviewedText}>Review Submitted</Text>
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
        />
        <View style={styles.loadingContainer}>
          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* Skeleton Header Section */}
            <View style={styles.headerSection}>
              <SkeletonLoader type="text" width="60%" height={p(28)} style={styles.skeletonTitle} />
              <SkeletonLoader type="text" width="85%" height={p(16)} />
            </View>
            
            {/* Skeleton Order Cards */}
            {[1, 2, 3].map((item) => (
              <View key={item} style={styles.skeletonOrderCard}>
                {/* Order Header Skeleton */}
                <View style={styles.skeletonOrderHeader}>
                  <View style={styles.skeletonOrderInfo}>
                    <SkeletonLoader type="text" width="75%" height={p(22)} style={styles.skeletonLine} />
                    <SkeletonLoader type="text" width="55%" height={p(16)} />
                  </View>
                  <View style={styles.skeletonOrderTotal}>
                    <SkeletonLoader type="text" width="65%" height={p(22)} />
                  </View>
                </View>

                {/* Status Section Skeleton */}
                <View style={styles.skeletonStatusSection}>
                  <View style={styles.skeletonStatusItem}>
                    <SkeletonLoader type="category" width={p(16)} height={p(16)} borderRadius={p(8)} />
                    <SkeletonLoader type="text" width="60%" height={p(16)} style={styles.skeletonStatusText} />
                  </View>
                  <View style={styles.skeletonStatusItem}>
                    <SkeletonLoader type="category" width={p(16)} height={p(16)} borderRadius={p(8)} />
                    <SkeletonLoader type="text" width="70%" height={p(16)} style={styles.skeletonStatusText} />
                  </View>
                </View>

                {/* Items Preview Skeleton */}
                <View style={styles.skeletonItemsPreview}>
                  <SkeletonLoader type="category" width={p(16)} height={p(16)} borderRadius={p(8)} />
                  <SkeletonLoader type="text" width="80%" height={p(16)} style={styles.skeletonItemsText} />
                </View>

                {/* Action Button Skeleton */}
                <View style={styles.skeletonActionSection}>
                  <SkeletonLoader type="category" width="60%" height={p(40)} borderRadius={p(20)} />
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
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
      />
      
      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.green]} />
        }
      >
        {orders.length > 0 ? (
          <>
            <View style={styles.headerSection}>
              <Text style={styles.sectionTitle}>Order History</Text>
              <Text style={styles.sectionSubtitle}>
                Track your orders and delivery status
              </Text>
            </View>
            
            {orders.map((order) => (
              <OrderCard key={order.order_id} order={order} />
            ))}
          </>
        ) : (
          <View style={styles.emptyState}>
            <Icon name="shopping-bag" size={80} color="#ccc" />
            <Text style={styles.emptyStateTitle}>No Orders Yet</Text>
            <Text style={styles.emptyStateSubtitle}>
              Start shopping to see your order history here
            </Text>
            <TouchableOpacity 
              style={styles.shopNowButton}
              onPress={() => navigation.navigate('App', { screen: 'BucketTab' })}
            >
              <Text style={styles.shopNowText}>Start Shopping</Text>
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
        title="Cancel Order"
        message={`Are you sure you want to cancel order ${selectedOrder?.order_id}? This action cannot be undone.`}
        confirmText="Yes"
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
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    flex: 1,
    paddingHorizontal: p(14),
  },
  scrollContent: {
    paddingBottom: p(16),
  },

  // Header Section
  headerSection: {
    marginTop: p(14),
    marginBottom: p(12),
  },
  sectionTitle: {
    fontSize: p(18),
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    marginBottom: p(2),
  },
  sectionSubtitle: {
    fontSize: fontSizes.xs,
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
  },
  
  // Order Card
  orderCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  
  // Order Header
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: p(10),
    paddingBottom: p(10),
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  orderInfo: {
    flex: 1,
  },
  orderNumber: {
    fontSize: fontSizes.base,
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    marginBottom: p(2),
  },
  orderDate: {
    fontSize: fontSizes.xs,
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
  },
  orderTotal: {
    alignItems: 'flex-end',
  },
  totalAmount: {
    fontSize: fontSizes.base,
    color: COLORS.green,
    fontFamily: 'Poppins-Bold',
  },

  // Status Section
  statusSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: p(8),
    marginBottom: p(12),
    paddingBottom: p(12),
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: p(10),
    paddingVertical: p(5),
    borderRadius: p(8),
  },
  statusText: {
    fontSize: p(11),
    fontFamily: 'Poppins-SemiBold',
    marginLeft: p(6),
  },

  // Items Preview
  itemsPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemsPreviewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  itemsPreviewText: {
    fontSize: fontSizes.xs,
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
    marginLeft: p(6),
  },

  // Cancel Section
  cancelSection: {
    marginTop: p(12),
    paddingTop: p(12),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: p(8),
    paddingHorizontal: p(16),
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FFF5F5',
  },
  cancelButtonText: {
    fontSize: fontSizes.xs,
    color: COLORS.red,
    fontFamily: 'Poppins-SemiBold',
    marginLeft: p(6),
  },
  buttonDisabled: {
    opacity: 0.7,
  },

  // Review Section
  reviewSection: {
    marginTop: p(12),
    paddingTop: p(12),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  reviewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: p(8),
    paddingHorizontal: p(16),
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: COLORS.yellow,
    backgroundColor: '#FFFBEB',
  },
  reviewButtonText: {
    fontSize: fontSizes.xs,
    color: '#A1781A',
    fontFamily: 'Poppins-SemiBold',
    marginLeft: p(6),
  },

  // Reviewed Section
  reviewedSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: p(12),
    paddingTop: p(12),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  reviewedText: {
    fontSize: fontSizes.xs,
    color: COLORS.green,
    fontFamily: 'Poppins-SemiBold',
    marginLeft: p(6),
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: p(64),
  },
  emptyStateTitle: {
    fontSize: fontSizes.lg,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Bold',
    marginTop: p(16),
    marginBottom: p(8),
  },
  emptyStateSubtitle: {
    fontSize: fontSizes.sm,
    color: '#666',
    textAlign: 'center',
    lineHeight: p(18),
    fontFamily: 'Poppins-Regular',
    marginBottom: p(24),
  },
  shopNowButton: {
    backgroundColor: COLORS.green,
    paddingHorizontal: p(24),
    paddingVertical: p(12),
    borderRadius: p(10),
  },
  shopNowText: {
    color: COLORS.white,
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-Bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: p(40),
  },
  loadingText: {
    marginTop: p(16),
    fontSize: fontSizes.sm,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },
  // Skeleton styles
  skeletonTitle: {
    marginBottom: p(4),
  },
  skeletonLine: {
    marginBottom: p(4),
  },
  skeletonOrderCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skeletonOrderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: p(12),
    paddingBottom: p(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  skeletonOrderInfo: {
    flex: 1,
  },
  skeletonOrderTotal: {
    alignItems: 'flex-end',
  },
  skeletonStatusSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: p(12),
    paddingBottom: p(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  skeletonStatusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  skeletonStatusText: {
    marginLeft: p(6),
  },
  skeletonItemsPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: p(12),
  },
  skeletonItemsText: {
    marginLeft: p(6),
  },
  skeletonActionSection: {
    marginTop: p(12),
    paddingTop: p(12),
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    alignItems: 'center',
  },
});

export default MyOrdersScreen;
