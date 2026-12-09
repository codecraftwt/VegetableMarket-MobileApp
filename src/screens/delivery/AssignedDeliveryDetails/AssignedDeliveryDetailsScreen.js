import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
  Platform,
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
  fetchAssignedDeliveryDetails,
  clearDeliveryError
} from '../../../redux/slices/deliverySlice';
import { updateOrderStatus, updateAssignmentStatus, updatePaymentStatus, clearTodaysTaskSuccess } from '../../../redux/slices/todaysTaskSlice';
import { generateOTP, verifyOTP, getOTPStatus, clearOTPError, clearOTPSuccess, setOTPGenerated, setOTPVerified } from '../../../redux/slices/otpSlice';
import { addNotification } from '../../../redux/slices/notificationSlice';
import ErrorModal from '../../../components/ErrorModal';
import SuccessModal from '../../../components/SuccessModal';
import OTPModal from '../../../components/OTPModal';

const AssignedDeliveryDetailsScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { assignedDeliveryDetails, loadingAssignedDetails, error } = useSelector(state => state.delivery);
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
  const {
    generateLoading: generateOTPLoading,
    verifyLoading: verifyOTPLoading,
    statusLoading: otpStatusLoading,
    error: otpError,
    success: otpSuccess,
    message: otpMessage,
    otpGenerated,
    otpVerified,
    otpStatus,
    actualOTP
  } = useSelector(state => state.otp);
  // const { orderId } = route.params;
  const { orderId, deliveryId } = route.params;
  const actualOrderId = orderId || deliveryId

  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showOTPModal, setShowOTPModal] = useState(false);

  // Local state to track current order and payment status for immediate UI updates
  const [currentDeliveryStatus, setCurrentDeliveryStatus] = useState(null);
  const [currentPaymentStatus, setCurrentPaymentStatus] = useState(null);

  useFocusEffect(
    React.useCallback(() => {
      // Clear any lingering success state when screen comes into focus
      dispatch(clearTodaysTaskSuccess());
      dispatch(clearOTPSuccess());
      if (actualOrderId) {
        dispatch(fetchAssignedDeliveryDetails(actualOrderId));
      }
    }, [actualOrderId, dispatch])
  );

  // Debug the API response structure and initialize local state
  useEffect(() => {
    if (assignedDeliveryDetails) {
      // Initialize local state with current values
      setCurrentDeliveryStatus(assignedDeliveryDetails.order?.delivery_status);
      setCurrentPaymentStatus(assignedDeliveryDetails.order?.payment_status);

      // Check for existing OTP if order is out for delivery and payment is paid
      const deliveryStatus = assignedDeliveryDetails.order?.delivery_status;
      const paymentStatus = assignedDeliveryDetails.order?.payment_status;

      if (deliveryStatus === 'out_for_delivery' && paymentStatus === 'paid') {
        dispatch(getOTPStatus(assignedDeliveryDetails.order.id));
      }
    }
  }, [assignedDeliveryDetails]);

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
      dispatch(clearDeliveryError());
    }
  }, [error]);

  useEffect(() => {
    if (updateOrderStatusSuccess && updateOrderStatusMessage) {
      setShowSuccessModal(true);

      // Update local state immediately based on the action performed
      if (updateOrderStatusMessage.includes('out_for_delivery') || updateOrderStatusMessage.includes('started')) {
        setCurrentDeliveryStatus('out_for_delivery');
      } else if (updateOrderStatusMessage.includes('delivered') || updateOrderStatusMessage.includes('completed')) {
        setCurrentDeliveryStatus('delivered');
      }
    }
  }, [updateOrderStatusSuccess, updateOrderStatusMessage]);

  useEffect(() => {
    if (updateOrderStatusError || updatePaymentStatusError) {
      setShowErrorModal(true);

      // Revert local state changes if API call failed
      if (updateOrderStatusError) {
        // Revert to original state from Redux
        if (assignedDeliveryDetails?.order?.delivery_status) {
          setCurrentDeliveryStatus(assignedDeliveryDetails.order.delivery_status);
        }
      }
      if (updatePaymentStatusError) {
        // Revert to original state from Redux
        if (assignedDeliveryDetails?.order?.payment_status) {
          setCurrentPaymentStatus(assignedDeliveryDetails.order.payment_status);
        }
      }
    }
  }, [updateOrderStatusError, updatePaymentStatusError, assignedDeliveryDetails]);

  useEffect(() => {
    if (updatePaymentStatusSuccess && updatePaymentStatusMessage) {
      setShowSuccessModal(true);

      // Update local payment status immediately
      if (updatePaymentStatusMessage.includes('paid') || updatePaymentStatusMessage.includes('payment')) {
        setCurrentPaymentStatus('paid');
      }
    }
  }, [updatePaymentStatusSuccess, updatePaymentStatusMessage]);

  // OTP related useEffect hooks
  useEffect(() => {
    if (otpError && !otpError.includes('OTP has already been sent and is still valid')) {
      setShowErrorModal(true);
      dispatch(clearOTPError());
    }
  }, [otpError]);

  useEffect(() => {
    if (otpSuccess && otpMessage) {
      if (otpMessage.includes('generated')) {
        setShowSuccessModal(true);
        setShowOTPModal(true);

        // Add OTP notification to the notification list
        const otpNotification = {
          id: Date.now(),
          title: 'OTP Generated',
          message: `Your OTP for order #${assignedDeliveryDetails?.order?.id} is : ${actualOTP || otpStatus?.otp || 'Generated'}`,
          type: 'otp',
          is_read: false,
          created_at: new Date().toISOString(),
          order_id: assignedDeliveryDetails?.order?.id
        };
        dispatch(addNotification(otpNotification));

      } else if (otpMessage.includes('verified')) {
        setShowOTPModal(false);
        setShowSuccessModal(true);
        // After OTP verification, allow marking complete
        dispatch(setOTPVerified(true));
      }
    }
  }, [otpSuccess, otpMessage, otpStatus, actualOTP, assignedDeliveryDetails, dispatch]);

  // Handle OTP already exists scenario
  useEffect(() => {
    if (otpError && otpError.includes('OTP has already been sent and is still valid')) {
      setShowOTPModal(true);
      dispatch(setOTPGenerated(true)); // Mark as generated so button doesn't show
      dispatch(clearOTPError()); // Clear the error

      // Add notification for existing OTP
      const existingOTPNotification = {
        id: Date.now(),
        title: 'OTP Already Generated',
        message: `Your OTP for order #${assignedDeliveryDetails?.order?.id} is already active`,
        type: 'otp',
        is_read: false,
        created_at: new Date().toISOString(),
        order_id: assignedDeliveryDetails?.order?.id
      };
      dispatch(addNotification(existingOTPNotification));
    }
  }, [otpError, assignedDeliveryDetails, dispatch]);

  // Handle OTP status received - automatically show modal if OTP exists and is not verified
  useEffect(() => {
    if (otpStatus && otpStatus.exists && !otpStatus.verified) {

      // Check if OTP is not expired
      const now = new Date();
      const expiresAt = new Date(otpStatus.expires_at);
      const isExpired = now > expiresAt;

      if (!isExpired) {
        setShowOTPModal(true);
        dispatch(setOTPGenerated(true)); // Mark as generated so button doesn't show

        // Add notification for existing valid OTP
        const existingValidOTPNotification = {
          id: Date.now(),
          title: 'OTP Found',
          message: `Your OTP for order #${assignedDeliveryDetails?.order?.id} is still valid`,
          type: 'otp',
          is_read: false,
          created_at: new Date().toISOString(),
          order_id: assignedDeliveryDetails?.order?.id
        };
        dispatch(addNotification(existingValidOTPNotification));
      } else {
        console.log('⏰ OTP is expired, will show Generate OTP button');
      }
    } else if (otpStatus) {
      console.log('📊 OTP Status Details:', {
        reason: !otpStatus.exists ? 'OTP does not exist' : 'OTP already verified'
      });
    }
  }, [otpStatus]);

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleCallFarmer = (phone) => {
    Linking.openURL(`tel:${phone}`);
  };

  const handleOpenAddressInMaps = (address, coordinates = null) => {
    if (!address && !coordinates) {
      Alert.alert('Error', 'No address or coordinates available to open in maps');
      return;
    }

    let mapsUrl;

    // If we have coordinates, use them for more accurate location
    if (coordinates && coordinates.latitude && coordinates.longitude) {
      const { latitude, longitude } = coordinates;

      if (Platform.OS === 'ios') {
        // For iOS, use Apple Maps with coordinates
        mapsUrl = `http://maps.apple.com/?ll=${latitude},${longitude}&q=${encodeURIComponent(address || 'Location')}`;
      } else {
        // For Android, use Google Maps with coordinates
        mapsUrl = `geo:${latitude},${longitude}?q=${latitude},${longitude}(${encodeURIComponent(address || 'Location')})`;
      }
    } else {
      // Fallback to address-based search with better formatting
      const encodedAddress = encodeURIComponent(address);

      if (Platform.OS === 'ios') {
        // For iOS, use Apple Maps with address
        mapsUrl = `http://maps.apple.com/?q=${encodedAddress}`;
      } else {
        // For Android, use Google Maps with address
        mapsUrl = `geo:0,0?q=${encodedAddress}`;
      }
    }

    // Try to open the maps URL
    Linking.openURL(mapsUrl).catch(err => {
      console.error('Failed to open maps:', err);

      // Enhanced fallback with coordinates if available
      let fallbackUrl;
      if (coordinates && coordinates.latitude && coordinates.longitude) {
        fallbackUrl = `https://www.google.com/maps/@${coordinates.latitude},${coordinates.longitude},15z`;
      } else {
        fallbackUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
      }

      Linking.openURL(fallbackUrl).catch(fallbackErr => {
        console.error('Failed to open fallback maps:', fallbackErr);
        Alert.alert('Error', 'Unable to open maps. Please check your device settings.');
      });
    });
  };

  const handleStartDelivery = () => {
    if (assignedDeliveryDetails?.order?.id) {
      // Update local state immediately for instant UI feedback
      setCurrentDeliveryStatus('out_for_delivery');
      dispatch(updateOrderStatus({ orderId: assignedDeliveryDetails.order.id, status: 'out_for_delivery' }));
    }
  };

  const handleMarkComplete = () => {
    if (assignedDeliveryDetails?.order?.id) {
      // Update local state immediately for instant UI feedback
      setCurrentDeliveryStatus('delivered');
      dispatch(updateOrderStatus({ orderId: assignedDeliveryDetails.order.id, status: 'delivered' }));
    }
  };

  const handleUpdateAssignmentStatus = (assignmentId, status) => {
    dispatch(updateAssignmentStatus({ assignmentId, status }));
  };

  const handleUpdatePaymentStatus = (orderId, paymentStatus) => {
    dispatch(updatePaymentStatus({ orderId, paymentStatus }));
  };

  const handleMarkPaymentPaid = () => {
    if (assignedDeliveryDetails?.order?.id) {
      // Update local state immediately for instant UI feedback
      setCurrentPaymentStatus('paid');
      dispatch(updatePaymentStatus({ orderId: assignedDeliveryDetails.order.id, paymentStatus: 'paid' }));
    }
  };

  const handleGenerateOTP = () => {
    if (assignedDeliveryDetails?.order?.id) {
      // Ensure orderId is a number
      const orderId = parseInt(assignedDeliveryDetails.order.id);

      dispatch(generateOTP({ orderId: orderId }));
    } else {
      console.log('❌ Cannot generate OTP - Missing order data:', {
        orderExists: !!assignedDeliveryDetails?.order,
      });
    }
  };

  const handleVerifyOTP = async (otp) => {
    if (assignedDeliveryDetails?.order?.id) {
      try {
        await dispatch(verifyOTP({ orderId: assignedDeliveryDetails.order.id, otp })).unwrap();
      } catch (error) {
        // Check if it's a 422 error (validation error)
        if (error.message && error.message.includes('422')) {
          console.log('🚨 OTP Validation Error - Possible causes:');

          // Check if OTP has expired
          if (otpStatus && otpStatus.expires_at) {
            const now = new Date();
            const expiresAt = new Date(otpStatus.expires_at);
            const isExpired = now > expiresAt;
          }
        }
      }
    }
  };

  const handleResendOTP = () => {
    handleGenerateOTP();
  };

  const handleOTPModalClose = () => {
    setShowOTPModal(false);
    dispatch(clearOTPSuccess());
  };

  const getStatusColor = (status) => {
    switch (status) {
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
    switch (status) {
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
    if (!assignedDeliveryDetails?.order) return null;

    const { order } = assignedDeliveryDetails;

    // Use local state for immediate UI updates, fallback to Redux state
    const deliveryStatus = currentDeliveryStatus || order.delivery_status;
    const paymentStatus = currentPaymentStatus || order.payment_status;
    const color = getStatusColor(deliveryStatus);
    const paid = paymentStatus === 'paid';

    // Visual progress only (derived from the same state the action buttons use)
    const steps = [
      { label: 'On the way', done: ['out_for_delivery', 'delivered'].includes(deliveryStatus) },
      { label: 'Payment', done: paid || deliveryStatus === 'delivered' },
      { label: 'OTP', done: otpVerified || deliveryStatus === 'delivered' },
      { label: 'Delivered', done: deliveryStatus === 'delivered' },
    ];

    return (
      <View style={styles.card}>
        <View style={styles.summaryTop}>
          <View style={styles.flex1}>
            <Text style={styles.orderTitle}>Order #{order.id}</Text>
            <View style={[styles.statusPill, { backgroundColor: softBg(color) }]}>
              <View style={[styles.statusDot, { backgroundColor: color }]} />
              <Text style={[styles.statusText, { color }]}>{getStatusText(deliveryStatus)}</Text>
            </View>
          </View>
          <View style={styles.amountBox}>
            <Text style={styles.amountLabel}>Collect</Text>
            <Text style={styles.amountValue}>₹{order.final_total}</Text>
          </View>
        </View>

        <View style={styles.summaryGrid}>
          <View style={styles.summaryTile}>
            <Text style={styles.tileLabel}>Payment</Text>
            <Text style={styles.tileValue} numberOfLines={1}>{prettyText(order.payment_method)}</Text>
            <Text style={[styles.tileSub, { color: paid ? COLORS.green : '#D9822B' }]}>{prettyText(paymentStatus)}</Text>
          </View>
          <View style={styles.summaryTile}>
            <Text style={styles.tileLabel}>Assignment</Text>
            <Text style={styles.tileValue}>#{order.assignment_id}</Text>
            <Text style={styles.tileSub}>{prettyText(order.assignment_status)}</Text>
          </View>
        </View>

        <View style={styles.stepper}>
          {steps.map((step, i) => (
            <React.Fragment key={step.label}>
              <View style={styles.step}>
                <View style={[styles.stepDot, step.done && styles.stepDotDone]}>
                  {step.done ? (
                    <Icon name="checkmark" size={p(12)} color={COLORS.white} />
                  ) : (
                    <Text style={styles.stepNumber}>{i + 1}</Text>
                  )}
                </View>
                <Text style={[styles.stepLabel, step.done && styles.stepLabelDone]}>{step.label}</Text>
              </View>
              {i < steps.length - 1 && <View style={[styles.stepLine, steps[i + 1].done && styles.stepLineDone]} />}
            </React.Fragment>
          ))}
        </View>
      </View>
    );
  };

  const renderCustomerInfo = () => {
    if (!assignedDeliveryDetails?.order?.customer_name) return null;
    const { order } = assignedDeliveryDetails;

    return (
      <View style={styles.card}>
        <CardTitle icon="person-outline" title="Deliver to" />
        <View style={styles.personRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{order.customer_name.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.personName} numberOfLines={1}>{order.customer_name}</Text>
        </View>
        <TouchableOpacity
          style={styles.addressBox}
          onPress={() => handleOpenAddressInMaps(order.customer_address, order.customer_coordinates || order.coordinates)}
          activeOpacity={0.75}
        >
          <Icon name="location-outline" size={p(16)} color={COLORS.green} />
          <Text style={styles.addressText}>{order.customer_address}</Text>
          <View style={styles.mapChip}>
            <Icon name="navigate-outline" size={p(12)} color={COLORS.green} />
            <Text style={styles.mapChipText}>Map</Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  const renderUPIQR = () => {
    // Check for QR URL in multiple possible locations
    const qrUrl = assignedDeliveryDetails?.order?.upi_qr_url ||
      assignedDeliveryDetails?.upi_qr_url ||
      assignedDeliveryDetails?.data?.order?.upi_qr_url;

    if (!qrUrl) {
      return null;
    }

    const handleOpenQRUrl = () => {
      Linking.openURL(qrUrl).catch(err => {
        console.error('Failed to open QR URL:', err);
        Alert.alert('Error', 'Failed to open payment link');
      });
    };

    return (
      <View style={styles.card}>
        <CardTitle icon="qr-code-outline" title="Payment QR code" />
        <TouchableOpacity style={styles.qrButton} onPress={handleOpenQRUrl} activeOpacity={0.75}>
          <View style={styles.qrIconContainer}>
            <Icon name="qr-code-outline" size={p(34)} color={COLORS.green} />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.qrButtonText}>Open payment QR</Text>
            <Text style={styles.qrSubtext}>Opens the payment link in your browser</Text>
          </View>
          <Icon name="open-outline" size={p(16)} color={COLORS.green} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderFarmerAddresses = () => {
    if (!assignedDeliveryDetails?.order?.farmer_addresses) return null;
    const farmers = assignedDeliveryDetails.order.farmer_addresses;

    return (
      <View style={styles.card}>
        <CardTitle
          icon="storefront-outline"
          title="Pickup points"
          right={<Text style={styles.countBadge}>{farmers.length}</Text>}
        />
        {farmers.map((farmer, index) => (
          <View key={index} style={[styles.farmerBlock, index > 0 && styles.farmerBorder]}>
            <View style={styles.personRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(farmer.name || '?').charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.flex1}>
                <Text style={styles.personName} numberOfLines={1}>{farmer.name}</Text>
                <Text style={styles.personMeta}>{farmer.itemCount} item(s)</Text>
              </View>
              <TouchableOpacity style={styles.callButton} onPress={() => handleCallFarmer(farmer.phone)} activeOpacity={0.8}>
                <Icon name="call-outline" size={p(15)} color={COLORS.green} />
                <Text style={styles.callButtonText}>{farmer.phone}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.addressBox}
              onPress={() => handleOpenAddressInMaps(
                farmer.address,
                farmer.coordinates || farmer.latitude && farmer.longitude ? {
                  latitude: farmer.latitude,
                  longitude: farmer.longitude
                } : null
              )}
              activeOpacity={0.75}
            >
              <Icon name="location-outline" size={p(16)} color={COLORS.green} />
              <Text style={styles.addressText}>{farmer.address}</Text>
              <View style={styles.mapChip}>
                <Icon name="navigate-outline" size={p(12)} color={COLORS.green} />
                <Text style={styles.mapChipText}>Map</Text>
              </View>
            </TouchableOpacity>

            {farmer.items.map((item, itemIndex) => {
              const ok = item.status === 'accepted';
              return (
                <View key={itemIndex} style={styles.itemRow}>
                  <Icon name="leaf-outline" size={p(14)} color={COLORS.green} />
                  <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.itemQty}>{item.quantity} {item.unit}</Text>
                  <View style={[styles.itemStatus, { backgroundColor: ok ? COLORS.greenLight : '#FDECEE' }]}>
                    <Text style={[styles.itemStatusText, { color: ok ? COLORS.green : COLORS.red }]}>{prettyText(item.status)}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    );
  };

  const renderActionButtons = () => {
    if (!assignedDeliveryDetails?.order) return null;

    const { order } = assignedDeliveryDetails;

    // Use local state for immediate UI updates, fallback to Redux state
    const deliveryStatus = currentDeliveryStatus || order.delivery_status;
    const paymentStatus = currentPaymentStatus || order.payment_status;

    const button = (onPress, loading, icon, label, loadingLabel) => (
      <TouchableOpacity
        style={[styles.actionButton, loading && styles.disabledButton]}
        onPress={onPress}
        disabled={loading}
        activeOpacity={0.85}
      >
        {loading ? <ActivityIndicator size="small" color={COLORS.white} /> : <Icon name={icon} size={p(18)} color={COLORS.white} />}
        <Text style={styles.actionButtonText}>{loading ? loadingLabel : label}</Text>
      </TouchableOpacity>
    );

    let content = null;
    // Step 1: ONLY Start Delivery button when ready for delivery
    if (deliveryStatus === 'ready_for_delivery') {
      content = button(handleStartDelivery, updateOrderStatusLoading, 'play-circle-outline', 'Start delivery', 'Starting…');
    // Step 2: ONLY Mark Payment Paid button when out for delivery and payment is pending
    } else if (deliveryStatus === 'out_for_delivery' && paymentStatus === 'pending') {
      content = button(handleMarkPaymentPaid, updatePaymentStatusLoading, 'cash-outline', 'Mark payment paid', 'Updating…');
    } else if (deliveryStatus === 'out_for_delivery' && paymentStatus === 'paid') {
      content = (
        <>
          {/* Step 3: Generate OTP button when out for delivery and payment is paid */}
          {!otpGenerated && button(handleGenerateOTP, generateOTPLoading, 'key-outline', 'Generate OTP', 'Generating…')}
          {/* Step 4: Mark Complete button when OTP is verified */}
          {otpVerified && button(handleMarkComplete, updateOrderStatusLoading, 'checkmark-circle-outline', 'Mark complete', 'Completing…')}
        </>
      );
    // Final State: Delivery Completed
    } else if (deliveryStatus === 'delivered') {
      content = (
        <View style={styles.completedIndicator}>
          <Icon name="checkmark-circle" size={p(20)} color={COLORS.green} />
          <Text style={styles.completedText}>Delivery completed</Text>
        </View>
      );
    }

    if (!content) return null;
    return <View style={styles.bottomBar}>{content}</View>;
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
      <CustomerHeader
        title="Assigned Delivery Details"
        showBackButton={true}
        onBackPress={handleBackPress}
        navigation={navigation}
      />

      {loadingAssignedDetails ? (
        renderSkeletonLoader()
      ) : assignedDeliveryDetails ? (
        <>
          <ScrollView style={styles.flex1} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {renderOrderInfo()}
            {renderCustomerInfo()}
            {renderUPIQR()}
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
        onClose={() => {
          setShowSuccessModal(false);
          dispatch(clearTodaysTaskSuccess());
          dispatch(clearOTPSuccess());
        }}
        title="Success"
        message={updateOrderStatusMessage || updatePaymentStatusMessage || otpMessage || "Action completed successfully!"}
        buttonText="OK"
        onButtonPress={() => {
          setShowSuccessModal(false);
          dispatch(clearTodaysTaskSuccess());
          dispatch(clearOTPSuccess());
        }}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error"
        message={error || updateOrderStatusError || updatePaymentStatusError || otpError || "Failed to load delivery details. Please try again."}
        buttonText="OK"
        onButtonPress={() => setShowErrorModal(false)}
      />

      {/* OTP Modal */}
      <OTPModal
        visible={showOTPModal}
        onClose={handleOTPModalClose}
        onVerifyOTP={handleVerifyOTP}
        onResendOTP={handleResendOTP}
        loading={verifyOTPLoading}
        error={otpError}
        orderId={assignedDeliveryDetails?.order?.id}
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

  // Stepper
  stepper: { flexDirection: 'row', alignItems: 'flex-start', marginTop: p(16) },
  step: { alignItems: 'center', width: p(58) },
  stepDot: {
    width: p(24),
    height: p(24),
    borderRadius: p(12),
    borderWidth: 2,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  stepNumber: { fontSize: p(11), fontFamily: 'Poppins-Bold', color: COLORS.textLight },
  stepLabel: { fontSize: p(10), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(4), textAlign: 'center' },
  stepLabelDone: { fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  stepLine: { flex: 1, height: 2, backgroundColor: COLORS.border, marginTop: p(11) },
  stepLineDone: { backgroundColor: COLORS.green },

  // People / addresses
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
  personName: { flexShrink: 1, fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  personMeta: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  addressBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: p(8),
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    padding: p(10),
    marginTop: p(10),
  },
  addressText: { flex: 1, fontSize: p(12), lineHeight: p(18), fontFamily: 'Poppins-Regular', color: COLORS.text },
  mapChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(3),
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: '#CDEBD2',
    borderRadius: p(20),
    paddingHorizontal: p(8),
    paddingVertical: p(2),
  },
  mapChipText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    borderWidth: 1,
    borderColor: '#CDEBD2',
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(5),
  },
  callButtonText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  farmerBlock: { paddingVertical: p(10) },
  farmerBorder: { borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: p(8), marginTop: p(10) },
  itemName: { flex: 1, fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  itemQty: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  itemStatus: { borderRadius: p(20), paddingHorizontal: p(8), paddingVertical: p(2) },
  itemStatusText: { fontSize: p(10), fontFamily: 'Poppins-SemiBold' },

  // QR
  qrButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(12),
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.green,
    backgroundColor: '#F7FFF8',
    borderRadius: p(12),
    padding: p(12),
  },
  qrIconContainer: {
    width: p(56),
    height: p(56),
    borderRadius: p(12),
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrButtonText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.green },
  qrSubtext: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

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
    height: p(50),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
  },
  disabledButton: { opacity: 0.6 },
  actionButtonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },
  completedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(48),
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

export default AssignedDeliveryDetailsScreen;
