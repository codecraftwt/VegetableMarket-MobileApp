import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Image,
  RefreshControl,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useSelector, useDispatch } from 'react-redux';
import {
  fetchMyOrders,
  cancelOrder,
  clearCancelOrderError,
  acceptPartialOrder,
  clearAcceptPartialError,
  submitReview,
  clearSubmitReviewError,
  downloadOrderInvoice,
  clearDownloadInvoiceError
} from '../../../redux/slices/ordersSlice';
import { getOTPStatus, clearOTPError } from '../../../redux/slices/otpSlice';
import { ReviewModal, ConfirmationModal, SuccessModal, ErrorModal } from '../../../components';
import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import { showAlert } from '../../../components/AppAlert';

const OrderDetailsScreen = ({ navigation, route }) => {
  const { order: initialOrder } = route.params;
  const dispatch = useDispatch();
  const [refreshing, setRefreshing] = useState(false);
  const [order, setOrder] = useState(initialOrder);
  console.log('order===>', initialOrder);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showAcceptPartialModal, setShowAcceptPartialModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showUPIModal, setShowUPIModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [upiLink, setUpiLink] = useState('');
  const [showInvoiceSuccessModal, setShowInvoiceSuccessModal] = useState(false);
  const [showInvoiceErrorModal, setShowInvoiceErrorModal] = useState(false);
  const [invoiceSuccessMessage, setInvoiceSuccessMessage] = useState('');
  const [invoiceErrorMessage, setInvoiceErrorMessage] = useState('');
  const [lastGeneratedInvoice, setLastGeneratedInvoice] = useState(null);
  const {
    cancelOrderLoading,
    cancelOrderError,
    acceptPartialLoading,
    acceptPartialError,
    submitReviewLoading,
    submitReviewError,
    downloadInvoiceLoading,
    downloadInvoiceError
  } = useSelector(state => state.orders);
  const {
    statusLoading: otpStatusLoading,
    error: otpError,
    otpStatus
  } = useSelector(state => state.otp);

  useEffect(() => {
    if (cancelOrderError) {
      showAlert('Error', cancelOrderError);
      dispatch(clearCancelOrderError());
    }
  }, [cancelOrderError, dispatch]);

  useEffect(() => {
    if (acceptPartialError) {
      showAlert('Error', acceptPartialError);
      dispatch(clearAcceptPartialError());
    }
  }, [acceptPartialError, dispatch]);

  useEffect(() => {
    if (submitReviewError) {
      showAlert('Error', submitReviewError);
      dispatch(clearSubmitReviewError());
    }
  }, [submitReviewError, dispatch]);

  useEffect(() => {
    if (downloadInvoiceError) {
      setInvoiceErrorMessage(downloadInvoiceError);
      setShowInvoiceErrorModal(true);
      dispatch(clearDownloadInvoiceError());
    }
  }, [downloadInvoiceError, dispatch]);

  useEffect(() => {
    if (otpError) {
      showAlert('Error', otpError);
      dispatch(clearOTPError());
    }
  }, [otpError, dispatch]);

  // Fetch OTP status when order is out for delivery
  useEffect(() => {
    if (normalizeStatus(order.delivery_status) === 'out for delivery' && order.order_id) {
      dispatch(getOTPStatus(order.order_id));
    }
  }, [order.delivery_status, order.order_id, dispatch]);

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const result = await dispatch(fetchMyOrders()).unwrap();
      const updatedOrders = result.data || [];
      const updatedOrder = updatedOrders.find(o => o.order_id === order.order_id);
      if (updatedOrder) {
        setOrder(updatedOrder);
        // Also update the route params for consistency
        navigation.setParams({ order: updatedOrder });

        // Refresh OTP status if order is out for delivery
        if (normalizeStatus(updatedOrder.delivery_status) === 'out for delivery') {
          dispatch(getOTPStatus(updatedOrder.order_id));
        }
      }
    } catch (error) {
      console.log('Failed to refresh order details:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleCancelOrder = () => {
    setShowCancelModal(true);
  };

  const handleConfirmCancelOrder = async () => {
    try {
      await dispatch(cancelOrder(order.order_id)).unwrap();
      setSuccessMessage('Order cancelled successfully!');
      setShowSuccessModal(true);
      setShowCancelModal(false);

      // Update local order state
      setOrder(prevOrder => ({
        ...prevOrder,
        is_canceled: true,
        delivery_status: 'cancelled'
      }));

      // Navigate back to orders screen after a short delay
      setTimeout(() => {
        navigation.goBack();
      }, 2000);
    } catch (error) {
      // Error is already handled by the slice
    }
  };

  const handleAcceptPartialOrder = () => {
    if (!canAcceptPartialOrder()) {
      showAlert('Error', 'This order is not eligible for partial acceptance.');
      return;
    }

    setShowAcceptPartialModal(true);
  };

  const handleConfirmAcceptPartialOrder = async () => {
    try {
      const result = await dispatch(acceptPartialOrder(order.order_id)).unwrap();
      const upiLinkResult = result.data?.upi_link;

      if (upiLinkResult) {
        setUpiLink(upiLinkResult);
        setShowUPIModal(true);
      } else {
        setSuccessMessage('Partial order accepted successfully!');
        setShowSuccessModal(true);
      }

      setShowAcceptPartialModal(false);

      // Refresh order details
      handleRefresh();
    } catch (error) {
      // Error is already handled by the slice
    }
  };

  const handleOpenUPILink = () => {
    if (upiLink) {
      Linking.openURL(upiLink);
    }
  };

  const handleCopyUPILink = () => {
    // You can add clipboard functionality here if needed
    showAlert('Info', 'UPI Link copied to clipboard');
  };

  // "Need help with this order?" → new support ticket with this order preselected
  const handleContactSupport = () => {
    navigation.navigate('GenerateTicket', { orderId: order.order_id });
  };

  const handleReviewOrder = () => {
    setShowReviewModal(true);
  };

  const handleSubmitReview = async (reviewData) => {
    try {
      await dispatch(submitReview({ orderId: order.order_id, reviewData })).unwrap();
      showAlert('Success', 'Review submitted successfully!');
      setShowReviewModal(false);
      // Update local order state
      setOrder(prevOrder => ({
        ...prevOrder,
        is_reviewed: true
      }));
      // Refresh order details
      handleRefresh();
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

  const getResolvedItemStatus = (item = {}) => {
    const itemStatus = normalizeStatus(item.delivery_item_status || item.status);
    const orderStatus = normalizeStatus(order?.delivery_status);

    // Keep item badges aligned with the final order outcome when the API still
    // returns an older transitional item status such as "pending".
    if (
      (orderStatus === 'delivered' || orderStatus === 'cancelled') &&
      (!itemStatus || ['pending', 'processing', 'ready for delivery', 'out for delivery'].includes(itemStatus))
    ) {
      return orderStatus;
    }

    return item.delivery_item_status || item.status || order?.delivery_status;
  };

  const canAcceptPartialOrder = () => {
    const orderStatus = normalizeStatus(order?.delivery_status);

    return (
      orderStatus === 'out for delivery' &&
      !order?.is_canceled &&
      Array.isArray(order?.items) &&
      order.items.some(item => normalizeStatus(item.delivery_item_status || item.status) === 'partial')
    );
  };

  // Format delivery address from API structure
  const formatDeliveryAddress = () => {
    const addr = order.delivery_address;
    return `${addr.line}, ${addr.city}, ${addr.taluka}, ${addr.district}, ${addr.state}, ${addr.country}, ${addr.pincode}`;
  };

  // Check if order is eligible for invoice download
  const isEligibleForInvoice = () => {
    const normalized = normalizeStatus(order.delivery_status);
    return normalized === 'delivered' || normalized === 'cancelled' || order.is_canceled;
  };

  // Format OTP status for display
  const formatOTPStatus = () => {
    if (!otpStatus) return null;

    const { verified, exists, created_at, expires_at } = otpStatus;

    if (!exists) {
      return {
        status: 'No OTP Generated',
        color: '#666',
        icon: 'clock-o',
        message: 'Delivery agent has not generated OTP yet'
      };
    }

    if (verified) {
      return {
        status: 'OTP Verified',
        color: '#4CAF50',
        icon: 'check-circle',
        message: 'OTP has been verified by delivery agent'
      };
    }

    // Check if OTP is expired
    const now = new Date();
    const expiresAt = new Date(expires_at);
    const isExpired = now > expiresAt;

    if (isExpired) {
      return {
        status: 'OTP Expired',
        color: '#dc3545',
        icon: 'exclamation-triangle',
        message: 'OTP has expired. Please contact delivery agent for new OTP'
      };
    }

    return {
      status: 'OTP Active',
      color: '#FF9800',
      icon: 'key',
      message: `OTP is active until ${new Date(expires_at).toLocaleTimeString()}`
    };
  };

  // Request storage permissions for file operations
  const requestStoragePermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const androidVersion = Platform.Version;
        // For Android 10 and below (API < 29), need WRITE_EXTERNAL_STORAGE for file saving
        if (androidVersion < 29) {
          const writeStorageGranted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
            {
              title: 'Storage Permission',
              message: 'This app needs access to storage to save invoice PDF files to your Downloads folder.',
              buttonNeutral: 'Ask Me Later',
              buttonNegative: 'Cancel',
              buttonPositive: 'OK',
            },
          );
          return writeStorageGranted === PermissionsAndroid.RESULTS.GRANTED;
        }
        return true;

      } catch (err) {
        console.error('Storage permission error:', err);
        return false;
      }
    }
    return true;
  };

  // Get the best available file path for saving files
  const getFileSavePath = async (fileName) => {
    if (Platform.OS === 'android') {
      // Always try Downloads first for better user experience
      try {
        const downloadPath = `${RNFS.DownloadDirectoryPath}/${fileName}`;
        return downloadPath;
      } catch (error) {
        return `${RNFS.DocumentDirectoryPath}/${fileName}`;
      }
    } else {
      // iOS - use Documents directory
      return `${RNFS.DocumentDirectoryPath}/${fileName}`;
    }
  };

  // Ensure directory exists before saving file
  const ensureDirectoryExists = async (filePath) => {
    try {
      const directory = filePath.substring(0, filePath.lastIndexOf('/'));
      const exists = await RNFS.exists(directory);
      if (!exists) {
        await RNFS.mkdir(directory);
      }
    } catch (error) {
      throw new Error(`Failed to create directory: ${error.message}`);
    }
  };

  // Share generated file
  const shareFile = async (filePath, fileName) => {
    try {
      // Check if file exists
      const fileExists = await RNFS.exists(filePath);
      if (!fileExists) {
        showAlert('Error', 'File not found. Please try generating the invoice again.');
        return;
      }

      const shareOptions = {
        title: 'Order Invoice',
        message: `Here's the invoice for order ORD-${order.order_id}: ${fileName}`,
        url: `file://${filePath}`,
        type: 'application/pdf',
      };
      await Share.open(shareOptions);
    } catch (error) {
      showAlert('Share Error', 'Failed to share the file. Please try again.');
    }
  };

  // Handle invoice download
  const handleDownloadInvoice = async () => {
    if (!isEligibleForInvoice()) {
      showAlert('Invoice Not Available', 'Invoice can only be downloaded for delivered or cancelled orders.');
      return;
    }

    try {
      // Request storage permission
      const hasPermission = await requestStoragePermission();
      if (!hasPermission) {
        setInvoiceErrorMessage('Storage permission is required to save invoice files. Please grant permission in your device settings.\n\nGo to: Settings > Apps > VegetableMarket > Permissions > Storage');
        setShowInvoiceErrorModal(true);
        return;
      }

      // Download invoice from API
      const result = await dispatch(downloadOrderInvoice(order.order_id)).unwrap();
      if (result.success && result.pdf_base64) {
        // Save PDF file
        const fileName = result.file_name || `invoice_order_${order.order_id}.pdf`;
        const filePath = await getFileSavePath(fileName);

        // Ensure directory exists
        await ensureDirectoryExists(filePath);

        // Write the base64 PDF data to file
        await RNFS.writeFile(filePath, result.pdf_base64, 'base64');

        setLastGeneratedInvoice({ path: filePath, name: fileName });

        const saveLocation = filePath.includes('DownloadDirectoryPath')
          ? 'Downloads folder'
          : 'Documents folder';
        setInvoiceSuccessMessage(`Invoice saved to ${saveLocation}: ${fileName}\n\nYou can find it in your ${saveLocation} or use the Share button to send it.`);
        setShowInvoiceSuccessModal(true);
      } else {
        throw new Error('Invalid response from server');
      }
    } catch (error) {
      console.error('Invoice download error:', error);

      let errorMessage = 'Failed to download invoice. ';
      if (error.message?.includes('permission')) {
        errorMessage += 'Please grant storage permission in your device settings and try again.';
      } else if (error.message?.includes('ENOENT')) {
        errorMessage += 'Unable to access storage. Please check your device storage and try again.';
      } else {
        errorMessage += 'Please try again or contact support if the issue persists.';
      }

      setInvoiceErrorMessage(errorMessage);
      setShowInvoiceErrorModal(true);
    }
  };

  // Steps like the website. Times: created_at for "placed"; the others only if the API sends them.
  const stepTime = value => {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime())
      ? String(value)
      : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' });
  };
  const orderSteps = [
    { key: 'placed', label: 'Order placed', time: order?.created_at },
    { key: 'confirmed', label: 'Confirmed by sellers', time: stepTime(order?.confirmed_at || order?.accepted_at) },
    { key: 'out', label: 'Out for delivery', time: stepTime(order?.out_for_delivery_at || order?.dispatched_at) },
    { key: 'delivered', label: 'Delivered', time: stepTime(order?.delivered_at) },
  ];
  const currentStep = (() => {
    switch (normalizeStatus(order?.delivery_status)) {
      case 'delivered':
        return 3;
      case 'out for delivery':
      case 'in transit':
      case 'picked up':
      case 'on route':
        return 2;
      case 'accepted':
      case 'confirmed':
      case 'processing':
      case 'ready for delivery':
      case 'partial':
        return 1;
      default:
        return 0;
    }
  })();

  const isCanceledOrder = !!order?.is_canceled || ['cancelled', 'canceled'].includes(normalizeStatus(order?.delivery_status));

  const renderOTPSection = () => {
    if (normalizeStatus(order?.delivery_status) === 'out for delivery' && order?.delivery_otp) {
      return (
        <View style={styles.otpContainer}>
          <Text style={styles.otpTitle}>Delivery OTP</Text>
          <Text style={styles.otpCode}>{order.delivery_otp}</Text>
          <Text style={styles.otpInstructions}>
            Please provide this OTP to the delivery person when they arrive
          </Text>
        </View>
      );
    }
    return null;
  };

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Order Details"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={true}
        navigation={navigation}
        backgroundColor={COLORS.customerHeader}
      />
      {/* OTP Section */}
      {renderOTPSection()}

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.green]}
            tintColor={COLORS.green}
            title="Pull to refresh"
            titleColor={COLORS.green}
          />
        }
      >
        {/* Order Summary Card: Order #135 · Placed on … [Canceled] */}
        <View style={styles.summaryCard}>
          <View style={styles.orderHeader}>
            <View style={styles.orderInfo}>
              <Text style={styles.orderNumber}>Order #{order.order_id}</Text>
              <View style={styles.placedRow}>
                <Text style={styles.orderDate}>Placed on {order.created_at}</Text>
                {isCanceledOrder && (
                  <View style={styles.canceledPill}>
                    <Text style={styles.canceledPillText}>Canceled</Text>
                  </View>
                )}
              </View>
            </View>
            <View style={styles.orderTotal}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              {/* A canceled order isn't charged (same as the website) */}
              <Text style={styles.totalAmount}>₹{isCanceledOrder ? '0.00' : order.final_amount}</Text>
            </View>
          </View>
        </View>

        {/* Canceled: banner instead of the status timeline */}
        {isCanceledOrder ? (
          <View style={styles.canceledBanner}>
            <Icon name="times" size={12} color="#B42318" />
            <Text style={styles.canceledBannerText}>This order was canceled.</Text>
          </View>
        ) : (
        <View style={styles.statusCard}>
          <Text style={styles.sectionTitle}>Order Status</Text>

          {/* Horizontal progress: Order placed → Confirmed by sellers → Out for delivery → Delivered */}
          <View style={styles.stepper}>
            {orderSteps.map((step, index) => {
              const done = index <= currentStep;
              const isLast = index === orderSteps.length - 1;
              return (
                <View key={step.key} style={styles.step}>
                  <View style={styles.stepTrack}>
                    <View style={[styles.stepLine, index === 0 && styles.stepLineHidden, index <= currentStep && styles.stepLineDone]} />
                    <View style={[styles.stepDot, done && styles.stepDotDone]}>
                      {done ? <Icon name="check" size={11} color="#fff" /> : <View style={styles.stepDotInner} />}
                    </View>
                    <View style={[styles.stepLine, isLast && styles.stepLineHidden, index < currentStep && styles.stepLineDone]} />
                  </View>
                  <Text style={[styles.stepLabel, done && styles.stepLabelDone]} numberOfLines={2}>{step.label}</Text>
                  {step.time ? <Text style={styles.stepTime} numberOfLines={2}>{step.time}</Text> : null}
                </View>
              );
            })}
          </View>

          <View style={styles.paymentRow}>
            <Icon name="credit-card" size={13} color={getStatusColor(order.payment_status)} />
            <Text style={styles.paymentRowText}>
              Payment: <Text style={{ color: getStatusColor(order.payment_status) }}>{getFriendlyStatus(order.payment_status, 'payment')}</Text>
            </Text>
          </View>
        </View>
        )}

        {/* Delivery Information */}
        <View style={styles.deliveryCard}>
          <Text style={styles.sectionTitle}>Delivery Information</Text>

          <View style={styles.deliveryInfo}>
            <View style={styles.infoRow}>
              <Icon name="map-marker" size={16} color="#019a34" />
              <Text style={styles.infoLabel}>Delivery Address:</Text>
            </View>
            <Text style={styles.addressText}>{formatDeliveryAddress()}</Text>
          </View>
        </View>

        {/* OTP Status - Only show when order is out for delivery */}
        {normalizeStatus(order.delivery_status) === 'out for delivery' && (
          <View style={styles.otpStatusCard}>
            <View style={styles.otpStatusHeader}>
              <Text style={styles.sectionTitle}>Delivery Verification</Text>
              <TouchableOpacity
                style={styles.refreshOTPButton}
                onPress={() => {
                  dispatch(getOTPStatus(order.order_id));
                }}
                disabled={otpStatusLoading}
              >
                <Icon
                  name="refresh"
                  size={16}
                  color={otpStatusLoading ? "#ccc" : "#019a34"}
                />
              </TouchableOpacity>
            </View>

            {otpStatusLoading ? (
              <View style={styles.otpLoadingContainer}>
                <Icon name="spinner" size={20} color="#019a34" />
                <Text style={styles.otpLoadingText}>Checking OTP status...</Text>
              </View>
            ) : (
              (() => {
                const otpStatusInfo = formatOTPStatus();
                return otpStatusInfo ? (
                  <View style={styles.otpStatusContainer}>
                    <View style={styles.otpStatusInfoHeader}>
                      <View style={[
                        styles.otpStatusIconContainer,
                        { backgroundColor: otpStatusInfo.color + '20' }
                      ]}>
                        <Icon name={otpStatusInfo.icon} size={20} color={otpStatusInfo.color} />
                      </View>
                      <View style={styles.otpStatusContent}>
                        <Text style={[styles.otpStatusTitle, { color: otpStatusInfo.color }]}>
                          {otpStatusInfo.status}
                        </Text>
                        <Text style={styles.otpStatusMessage}>
                          {otpStatusInfo.message}
                        </Text>
                      </View>
                    </View>

                    {/* Show OTP details if available */}
                    {otpStatus.exists && !otpStatus.verified && (
                      <View style={styles.otpDetailsContainer}>
                        <View style={styles.otpDetailRow}>
                          <Icon name="calendar" size={14} color="#666" />
                          <Text style={styles.otpDetailText}>
                            Generated: {new Date(otpStatus.created_at).toLocaleString()}
                          </Text>
                        </View>
                        <View style={styles.otpDetailRow}>
                          <Icon name="clock-o" size={14} color="#666" />
                          <Text style={styles.otpDetailText}>
                            Expires: {new Date(otpStatus.expires_at).toLocaleString()}
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                ) : (
                  <View style={styles.otpStatusContainer}>
                    <Text style={styles.otpStatusMessage}>
                      Unable to load OTP status. Please refresh or contact support.
                    </Text>
                  </View>
                );
              })()
            )}
          </View>
        )}

        {/* Delivery Boy Information */}
        {order.delivery_boy && (
          <View style={styles.deliveryBoyCard}>
            <Text style={styles.sectionTitle}>Delivery Agent</Text>

            <View style={styles.deliveryBoyInfo}>
              <View style={styles.deliveryBoyHeader}>
                <View style={styles.deliveryBoyAvatar}>
                  <Icon name="user" size={24} color="#019a34" />
                </View>
                <View style={styles.deliveryBoyDetails}>
                  <Text style={styles.deliveryBoyName}>{order.delivery_boy.name}</Text>
                  <Text style={styles.deliveryBoyId}>ID: {order.delivery_boy.id}</Text>
                </View>
              </View>

              <View style={styles.deliveryBoyContact}>
                <View style={styles.contactRow}>
                  <Icon name="envelope" size={14} color="#666" />
                  <Text style={styles.contactText}>{order.delivery_boy.email}</Text>
                </View>
                <View style={styles.contactRow}>
                  <Icon name="phone" size={14} color="#666" />
                  <Text style={styles.contactText}>{order.delivery_boy.phone}</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Order Items */}
        <View style={styles.itemsCard}>
          <Text style={styles.sectionTitle}>Order Items</Text>

          {order.items.map((item, index) => {
            const itemDisplayStatus = getResolvedItemStatus(item);

            return (
              <View key={index} style={[
                styles.itemCard,
                index === order.items.length - 1 && styles.lastItem
              ]}>
                <View style={styles.itemLeft}>
                  <View style={styles.itemImageContainer}>
                    {item.images && item.images.length > 0 ? (
                      <Image
                        source={{ uri: item.images[0] }}
                        style={styles.itemImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <Icon name="image" size={24} color="#ccc" />
                    )}
                  </View>
                  <View style={styles.itemDetails}>
                    <Text style={styles.itemName}>{item.vegetable_name}</Text>
                    <Text style={styles.itemQuantity}>Quantity: {item.quantity} {item.unit_type}</Text>
                    <Text style={styles.itemFarmer}>Farmer: {item.farmer.name}</Text>
                    <Text style={styles.itemUnitPrice}>Unit Price: ₹{item.price_per_kg}</Text>
                  </View>
                </View>

                <View style={styles.itemRight}>
                  <Text style={styles.itemTotalPrice}>₹{item.subtotal}</Text>
                  {/* No per-item status on a canceled order (the API can still say "pending") */}
                  {!isCanceledOrder && (
                    <View style={[
                      styles.itemStatusBadge,
                      { backgroundColor: getStatusColor(itemDisplayStatus) + '20' }
                    ]}>
                      <Text style={[
                        styles.itemStatusText,
                        { color: getStatusColor(itemDisplayStatus) }
                      ]}>
                        {getFriendlyStatus(itemDisplayStatus, 'item')}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>

        {/* Price Breakdown */}
        <View style={styles.priceCard}>
          <Text style={styles.sectionTitle}>Price Breakdown</Text>

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Subtotal:</Text>
            <Text style={styles.priceValue}>₹{order.total_amount}</Text>
          </View>

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Delivery Fee:</Text>
            <Text style={styles.priceValue}>₹0.00</Text>
          </View>

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Tax:</Text>
            <Text style={styles.priceValue}>₹0.00</Text>
          </View>

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Discount:</Text>
            <Text style={styles.priceValue}>-₹{order.discount_amount ?? '0.00'}</Text>
          </View>

          <View style={[styles.priceRow, styles.totalRow]}>
            <Text style={styles.totalPriceLabel}>Total:</Text>
            <Text style={styles.totalPriceValue}>₹{isCanceledOrder ? '0.00' : order.final_amount}</Text>
          </View>
        </View>

        {/* How was your order? (delivered, not reviewed yet) */}
        {normalizeStatus(order.delivery_status) === 'delivered' && !order.is_reviewed && (
          <View style={styles.rateCard}>
            <View style={styles.flex1}>
              <Text style={styles.rateCardTitle}>How was your order?</Text>
              <Text style={styles.rateCardText}>Rate the delivery and the sellers. It helps other shoppers.</Text>
            </View>
            <TouchableOpacity
              style={[styles.rateCardButton, submitReviewLoading && styles.buttonDisabled]}
              onPress={handleReviewOrder}
              disabled={submitReviewLoading}
              activeOpacity={0.85}
            >
              <Icon name="star-o" size={14} color="#fff" />
              <Text style={styles.rateCardButtonText}>{submitReviewLoading ? 'Sending…' : 'Rate order'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Already reviewed */}
        {normalizeStatus(order.delivery_status) === 'delivered' && order.is_reviewed && (
          <View style={styles.reviewedCard}>
            <Icon name="check-circle" size={16} color="#0C831F" />
            <Text style={styles.reviewedCardText}>Thanks! Your review was submitted.</Text>
          </View>
        )}

        {/* Download Invoice - delivered and cancelled orders */}
        {isEligibleForInvoice() && (
          <TouchableOpacity
            style={[styles.invoiceButton, downloadInvoiceLoading && styles.buttonDisabled]}
            onPress={handleDownloadInvoice}
            disabled={downloadInvoiceLoading}
            activeOpacity={0.85}
          >
            <Icon name={downloadInvoiceLoading ? 'spinner' : 'download'} size={14} color="#096B19" />
            <Text style={styles.invoiceButtonText}>
              {downloadInvoiceLoading ? 'Downloading...' : 'Download invoice'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Cancel Order Button - Only show for cancellable orders */}
        {!order.is_canceled &&
          !['out for delivery', 'in transit', 'picked up', 'on route', 'delivered', 'cancelled', 'canceled'].includes(
            normalizeStatus(order.delivery_status),
          ) && (
          <TouchableOpacity
            style={[styles.cancelOrderButton, cancelOrderLoading && styles.buttonDisabled]}
            onPress={handleCancelOrder}
            disabled={cancelOrderLoading}
          >
            <Icon name="times-circle" size={16} color="#fff" />
            <Text style={styles.cancelOrderButtonText}>
              {cancelOrderLoading ? 'Cancelling...' : 'Cancel Order'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Accept Partial Order Button - Only show for partial orders */}
        {canAcceptPartialOrder() && (
            <TouchableOpacity
              style={[styles.acceptPartialButton, acceptPartialLoading && styles.buttonDisabled]}
              onPress={handleAcceptPartialOrder}
              disabled={acceptPartialLoading}
            >
              <Icon name="hand-paper-o" size={16} color="#fff" />
              <Text style={styles.acceptPartialButtonText}>
                {acceptPartialLoading ? 'Accepting...' : 'Accept Partial Order'}
              </Text>
            </TouchableOpacity>
          )}

        {/* Need help with this order? */}
        <TouchableOpacity style={styles.helpCard} onPress={handleContactSupport} activeOpacity={0.8}>
          <Icon name="headphones" size={18} color="#096B19" />
          <Text style={styles.helpCardText}>Need help with this order?</Text>
          <Icon name="chevron-right" size={12} color="#096B19" />
        </TouchableOpacity>
      </ScrollView>

      {/* Review Modal */}
      <ReviewModal
        visible={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        onSubmit={handleSubmitReview}
        order={order}
        loading={submitReviewLoading}
      />

      {/* Cancel Order Confirmation Modal */}
      <ConfirmationModal
        visible={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        onConfirm={handleConfirmCancelOrder}
        title="Cancel Order"
        message="Are you sure you want to cancel this order? This action cannot be undone."
        confirmText="Yes"
        cancelText="No"
        type="warning"
        loading={cancelOrderLoading}
      />

      {/* Accept Partial Order Confirmation Modal */}
      <ConfirmationModal
        visible={showAcceptPartialModal}
        onClose={() => setShowAcceptPartialModal(false)}
        onConfirm={handleConfirmAcceptPartialOrder}
        title="Accept Partial Order"
        message="Are you sure you want to accept this partial order? You will receive a UPI payment link."
        confirmText="Yes, Accept"
        cancelText="No, Cancel"
        type="info"
        loading={acceptPartialLoading}
      />

      {/* UPI Link Modal */}
      <ConfirmationModal
        visible={showUPIModal}
        onClose={() => setShowUPIModal(false)}
        onConfirm={handleOpenUPILink}
        title="Partial Order Accepted! 🎉"
        message="Your partial order has been accepted successfully! You can now proceed with payment using the UPI link."
        confirmText="Open UPI Link"
        cancelText="Copy Link"
        type="success"
        showCancel={true}
        onCancel={handleCopyUPILink}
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

      {/* Invoice Success Modal */}
      <SuccessModal
        visible={showInvoiceSuccessModal}
        onClose={() => setShowInvoiceSuccessModal(false)}
        title="Invoice Downloaded!"
        message={invoiceSuccessMessage}
        buttonText="OK"
        onButtonPress={() => setShowInvoiceSuccessModal(false)}
        showSecondaryButton={!!lastGeneratedInvoice}
        secondaryButtonText="Share"
        onSecondaryButtonPress={lastGeneratedInvoice ? () => {
          shareFile(lastGeneratedInvoice.path, lastGeneratedInvoice.name);
          setShowInvoiceSuccessModal(false);
        } : undefined}
      />

      {/* Invoice Error Modal */}
      <ErrorModal
        visible={showInvoiceErrorModal}
        onClose={() => setShowInvoiceErrorModal(false)}
        title="Download Failed"
        message={invoiceErrorMessage}
        buttonText="OK"
        onButtonPress={() => setShowInvoiceErrorModal(false)}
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

  // Summary Card
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginTop: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  orderInfo: {
    flex: 1,
  },
  orderNumber: {
    fontSize: fontSizes.lg,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Bold',
    marginBottom: p(4),
  },
  orderDate: {
    fontSize: fontSizes.sm,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },
  orderTotal: {
    alignItems: 'flex-end',
  },
  totalLabel: {
    fontSize: fontSizes.xs,
    color: '#666',
    fontFamily: 'Poppins-Regular',
    marginBottom: p(4),
  },
  totalAmount: {
    fontSize: fontSizes.lg,
    color: COLORS.green,
    fontFamily: 'Poppins-Bold',
  },

  // Status Card
  statusCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: {
    fontSize: fontSizes.base,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Bold',
    marginBottom: p(12),
  },
  statusTimeline: {
    gap: p(16),
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIconContainer: {
    width: p(32),
    height: p(32),
    borderRadius: p(16),
    backgroundColor: '#f0f8f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: p(12),
  },
  statusContent: {
    flex: 1,
  },
  statusTitle: {
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    fontFamily: 'Poppins-SemiBold',
    marginBottom: p(2),
  },
  statusTime: {
    fontSize: fontSizes.xs,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },

  // Delivery Card
  deliveryCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  deliveryInfo: {
    gap: p(8),
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
  },
  infoLabel: {
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    fontFamily: 'Poppins-SemiBold',
  },
  addressText: {
    fontSize: fontSizes.sm,
    color: '#666',
    fontFamily: 'Poppins-Regular',
    lineHeight: p(18),
    marginLeft: p(20),
  },

  // Delivery Boy Card
  deliveryBoyCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  deliveryBoyInfo: {
    gap: p(12),
  },
  deliveryBoyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(12),
  },
  deliveryBoyAvatar: {
    width: p(40),
    height: p(40),
    borderRadius: p(20),
    backgroundColor: '#f0f8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deliveryBoyDetails: {
    flex: 1,
  },
  deliveryBoyName: {
    fontSize: fontSizes.base,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Bold',
    marginBottom: p(2),
  },
  deliveryBoyId: {
    fontSize: fontSizes.xs,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },
  deliveryBoyContact: {
    gap: p(6),
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
  },
  contactText: {
    fontSize: fontSizes.xs,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },

  // Items Card
  itemsCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  itemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: p(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  lastItem: {
    borderBottomWidth: 0,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  itemImageContainer: {
    width: p(48),
    height: p(48),
    borderRadius: p(24),
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: p(12),
    overflow: 'hidden',
  },
  itemImage: {
    width: '100%',
    height: '100%',
    borderRadius: p(24),
  },
  itemDetails: {
    flex: 1,
  },
  itemName: {
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Bold',
    marginBottom: p(4),
  },
  itemQuantity: {
    fontSize: fontSizes.xs,
    color: '#666',
    fontFamily: 'Poppins-Regular',
    marginBottom: p(2),
  },
  itemFarmer: {
    fontSize: fontSizes.xs,
    color: '#666',
    fontFamily: 'Poppins-Regular',
    marginBottom: p(2),
  },
  itemUnitPrice: {
    fontSize: fontSizes.xs,
    color: '#999',
    fontFamily: 'Poppins-Regular',
  },
  itemRight: {
    alignItems: 'flex-end',
  },
  itemTotalPrice: {
    fontSize: fontSizes.base,
    color: '#019a34',
    fontFamily: 'Poppins-Bold',
    marginBottom: p(6),
  },
  itemStatusBadge: {
    paddingHorizontal: p(8),
    paddingVertical: p(4),
    borderRadius: p(8),
    minWidth: p(64),
    alignItems: 'center',
  },
  itemStatusText: {
    fontSize: fontSizes.xs,
    fontFamily: 'Poppins-Bold',
  },

  // Price Card
  priceCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: p(6),
  },
  priceLabel: {
    fontSize: fontSizes.sm,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },
  priceValue: {
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    fontFamily: 'Poppins-SemiBold',
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    marginTop: p(8),
    paddingTop: p(12),
  },
  totalPriceLabel: {
    fontSize: fontSizes.base,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Bold',
  },
  totalPriceValue: {
    fontSize: fontSizes.base,
    color: COLORS.green,
    fontFamily: 'Poppins-Bold',
  },

  // Action Buttons
  actionButtons: {
    flexDirection: 'row',
    gap: p(10),
    marginBottom: p(14),
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.green,
    paddingVertical: p(10),
    borderRadius: p(10),
    gap: p(6),
  },
  actionButtonText: {
    color: COLORS.white,
    fontSize: fontSizes.xs,
    fontFamily: 'Poppins-Bold',
  },
  secondaryButton: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.green,
  },
  secondaryButtonText: {
    color: COLORS.green,
    fontSize: fontSizes.xs,
    fontFamily: 'Poppins-Bold',
  },

  // Cancel Order Button
  cancelOrderButton: {
    backgroundColor: COLORS.red,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: p(12),
    borderRadius: p(10),
    gap: p(6),
    marginBottom: p(40),
  },
  cancelOrderButtonText: {
    color: '#fff',
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-Bold',
  },
  buttonDisabled: {
    opacity: 0.7,
  },

  // Accept Partial Order Button
  acceptPartialButton: {
    backgroundColor: '#2196F3',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: p(12),
    borderRadius: p(8),
    gap: p(6),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  acceptPartialButtonText: {
    color: '#fff',
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-Bold',
  },

  // Review Order Button
  reviewOrderButton: {
    backgroundColor: '#FF9800',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: p(12),
    borderRadius: p(8),
    gap: p(6),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  reviewOrderButtonText: {
    color: '#fff',
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-Bold',
  },

  // OTP Status Card
  otpStatusCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  otpLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: p(12),
    gap: p(8),
  },
  otpLoadingText: {
    fontSize: fontSizes.sm,
    color: '#019a34',
    fontFamily: 'Poppins-Regular',
  },
  otpStatusContainer: {
    gap: p(12),
  },
  otpStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: p(12),
  },
  refreshOTPButton: {
    padding: p(8),
    borderRadius: p(4),
    backgroundColor: '#f0f8f0',
  },
  otpStatusInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(12),
  },
  otpStatusIconContainer: {
    width: p(40),
    height: p(40),
    borderRadius: p(20),
    justifyContent: 'center',
    alignItems: 'center',
  },
  otpStatusContent: {
    flex: 1,
  },
  otpStatusTitle: {
    fontSize: fontSizes.base,
    fontFamily: 'Poppins-Bold',
    marginBottom: p(4),
  },
  otpStatusMessage: {
    fontSize: fontSizes.sm,
    color: '#666',
    fontFamily: 'Poppins-Regular',
    lineHeight: p(18),
  },
  otpDetailsContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: p(8),
    padding: p(12),
    gap: p(8),
  },
  otpDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
  },
  otpDetailText: {
    fontSize: fontSizes.xs,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },

  // Review Status Indicator
  reviewStatusContainer: {
    backgroundColor: '#fff',
    borderRadius: p(8),
    padding: p(12),
    marginTop: p(12),
    marginBottom: p(40),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  reviewedStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
  },
  reviewedStatusText: {
    fontSize: fontSizes.sm,
    color: '#4CAF50',
    fontFamily: 'Poppins-Bold',
  },
  pendingReviewStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
  },
  pendingReviewStatusText: {
    fontSize: fontSizes.sm,
    color: '#FF9800',
    fontFamily: 'Poppins-Bold',
  },
  // otp container style
  otpContainer: {
    backgroundColor: '#e8f5e8',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#4caf50',
    borderStyle: 'dashed',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  otpTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: '#2e7d32',
    marginBottom: 12,
    textAlign: 'center',
  },
  otpCode: {
    fontSize: 32,
    fontFamily: 'Poppins-Bold',
    color: '#1b5e20',
    letterSpacing: 8,
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#4caf50',
    marginBottom: 12,
    minWidth: 160,
    textAlign: 'center',
  },
  otpInstructions: {
    fontSize: 14,
    color: '#388e3c',
    textAlign: 'center',
    lineHeight: 20,
    fontFamily: 'Poppins-Regular',
  },
  flex1: { flex: 1 },
  rateCard: {
    backgroundColor: '#fff',
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: '#E8E8E8',
    padding: p(14),
    marginTop: p(12),
    gap: p(12),
  },
  rateCardTitle: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: '#1C1C1C' },
  rateCardText: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: '#666666', marginTop: p(2) },
  rateCardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    alignSelf: 'flex-start',
    backgroundColor: '#1F5C38',
    borderRadius: p(10),
    paddingHorizontal: p(16),
    paddingVertical: p(10),
  },
  rateCardButtonText: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: '#fff' },
  reviewedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
    backgroundColor: '#EAF6EC',
    borderRadius: p(12),
    padding: p(12),
    marginTop: p(12),
  },
  reviewedCardText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: '#0C831F' },
  invoiceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    borderWidth: 1.5,
    borderColor: '#096B19',
    borderRadius: p(12),
    paddingVertical: p(11),
    marginTop: p(12),
    backgroundColor: '#fff',
  },
  invoiceButtonText: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: '#096B19' },
  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    backgroundColor: '#fff',
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: '#E8E8E8',
    paddingHorizontal: p(14),
    paddingVertical: p(14),
    marginTop: p(12),
    marginBottom: p(24),
  },
  helpCardText: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: '#096B19' },
  placedRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: p(8), marginTop: p(2) },
  canceledPill: { backgroundColor: '#FDE2E1', borderRadius: p(12), paddingHorizontal: p(9), paddingVertical: p(2) },
  canceledPillText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: '#B42318' },
  canceledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: p(6),
    backgroundColor: '#FDE2E1',
    borderRadius: p(8),
    paddingHorizontal: p(10),
    paddingVertical: p(6),
    marginBottom: p(12),
  },
  canceledBannerText: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-SemiBold', color: '#8A1C12' },
  stepper: { flexDirection: 'row', marginTop: p(12) },
  step: { flex: 1, alignItems: 'center' },
  stepTrack: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  stepLine: { flex: 1, height: p(3), backgroundColor: '#E3E7E4' },
  stepLineDone: { backgroundColor: '#0C831F' },
  stepLineHidden: { backgroundColor: 'transparent' },
  stepDot: {
    width: p(24),
    height: p(24),
    borderRadius: p(12),
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#D5DBD7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: '#0C831F', borderColor: '#0C831F' },
  stepDotInner: { width: p(6), height: p(6), borderRadius: p(3), backgroundColor: '#D5DBD7' },
  stepLabel: { fontSize: p(10.5), lineHeight: p(14), fontFamily: 'Poppins-SemiBold', color: '#9C9C9C', textAlign: 'center', marginTop: p(6), paddingHorizontal: p(2) },
  stepLabelDone: { color: '#1C1C1C' },
  stepTime: { fontSize: p(9.5), lineHeight: p(13), fontFamily: 'Poppins-Regular', color: '#666666', textAlign: 'center', marginTop: p(2), paddingHorizontal: p(2) },
  paymentRow: { flexDirection: 'row', alignItems: 'center', gap: p(6), marginTop: p(14), paddingTop: p(10), borderTopWidth: 1, borderTopColor: '#E8E8E8' },
  paymentRowText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: '#1C1C1C' },
});

export default OrderDetailsScreen;
