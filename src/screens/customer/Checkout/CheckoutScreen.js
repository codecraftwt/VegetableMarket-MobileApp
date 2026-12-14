import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Platform,
} from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useSelector, useDispatch } from 'react-redux';
import { fetchCart, applyCartCoupon, removeCartCoupon, fetchCoupons } from '../../../redux/slices/cartSlice';
import { getUnitInfo, formatQuantity, formatMoney, withProductInfo } from '../../../utils/unitPricing';
import { fetchProfile, setPrimaryAddress as setPrimaryAddressLocal } from '../../../redux/slices/profileSlice';
import { setPrimaryAddress } from '../../../redux/slices/addressesSlice';
import { placeOrder, verifyRazorpayPayment, clearOrderData } from '../../../redux/slices/ordersSlice';
import { SuccessModal, ErrorModal, ConfirmationModal } from '../../../components';
import RazorpayCheckout from 'react-native-razorpay';
import { useFocusEffect } from '@react-navigation/native';

const CheckoutScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const {
    totalAmount,
    loading,
    cartItems,
    addresses: cartAddresses,
    paymentSettings,
    bill,
    coupon, // bill.coupon from the server: { code, label, problem, free_delivery } or null
    savings,
    freeDelivery,
    finalAmount: cartFinalAmount,
    availableCoupons,
    couponLoading,
  } = useSelector(state => state.cart);
  const { user, profile, loading: profileLoading } = useSelector(state => state.profile);
  // Unit details (step, pcs, MRP) for the bill lines come from GET /vegetables
  const vegetables = useSelector(state => state.vegetables.vegetables) || [];
  const { isLoggedIn } = useSelector(state => state.auth);


  const {
    orderData,
    razorpayOrderId,
    razorpayKey,
    razorpayAmount,
    razorpayCurrency,
    razorpayName,
    razorpayEmail,
    razorpayContact,
    couponData,
    discountAmount,
    finalAmount,
    placeOrderLoading,
    error: orderError,
    success: orderSuccess,
    paymentVerified,
    paymentVerificationError,
    paymentVerificationLoading
  } = useSelector(state => state.orders);

  // Local state
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);
  const [showAddAddressModal, setShowAddAddressModal] = useState(false);
  const [showAddPaymentModal, setShowAddPaymentModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSetPrimaryModal, setShowSetPrimaryModal] = useState(false);
  const [showConfirmPaymentModal, setShowConfirmPaymentModal] = useState(false);
  const [addressToSetPrimary, setAddressToSetPrimary] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [paymentCancelled, setPaymentCancelled] = useState(false);
  const [isSilentRefresh, setIsSilentRefresh] = useState(false);

  // Coupon input (the applied coupon itself lives on the server cart: state.cart.coupon)
  const [couponCode, setCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [showAllCoupons, setShowAllCoupons] = useState(false);
  // Collapsed "Apply a coupon (N available) ⌄" row; opens to show the code box and offers
  const [couponOpen, setCouponOpen] = useState(false);
  // Success popups that should not leave Checkout when closed (e.g. primary address updated)
  const stayOnSuccessClose = useRef(false);

  // Amount to pay: the server's bill total (includes coupon, delivery and other fees)
  const num = v => Number(v) || 0;
  const payableAmount = bill ? num(bill.total ?? cartFinalAmount) : num(cartFinalAmount ?? totalAmount);

  // Use addresses from cart instead of profile
  const addresses = cartAddresses || [];

  // Check if user is logged in, if not redirect to login
  useEffect(() => {
    if (!isLoggedIn) {
      navigation.replace('Login', {
        redirectTo: 'Checkout',
        message: 'Please login or register to proceed with checkout'
      });
      return;
    }
  }, [isLoggedIn, navigation]);

  // Fetch cart and profile when component mounts
  useEffect(() => {
    if (!isLoggedIn) return;

    dispatch(fetchCart());
    dispatch(fetchCoupons());
    dispatch(fetchProfile()); // Fetch profile to ensure user data is available

    // Cleanup function
    return () => {
      dispatch(clearOrderData());
    };
  }, [dispatch, clearOrderData, isLoggedIn]);

  // Reset state when screen comes into focus (e.g., when navigating back from MyOrdersScreen)
  useFocusEffect(
    useCallback(() => {
      // Clear all modal states
      setShowSuccessModal(false);
      setShowErrorModal(false);
      setShowSetPrimaryModal(false);
      setShowConfirmPaymentModal(false);
      setShowAddAddressModal(false);
      setShowAddPaymentModal(false);

      // Clear messages
      setSuccessMessage('');
      setErrorMessage('');

      // Clear coupon input (an applied coupon stays on the server cart)
      setCouponCode('');
      setCouponError('');
      setCouponMessage('');

      // Reset payment cancelled flag
      setPaymentCancelled(false);

      // Reset silent refresh flag
      setIsSilentRefresh(false);

      // Clear order data from Redux
      dispatch(clearOrderData());

      // Reset address and payment selections to defaults
      if (addresses && addresses.length > 0) {
        setSelectedAddress(addresses[0]); // Select first address by default
      }
      if (paymentSettings && paymentSettings.length > 0) {
        const activePaymentMethod = paymentSettings.find(payment => payment.status === 'active');
        if (activePaymentMethod) {
          setSelectedPaymentMethod(activePaymentMethod);
        }
      }
    }, [addresses, paymentSettings, dispatch])
  );

  // Set default selections when data loads
  useEffect(() => {
    if (addresses && addresses.length > 0) {
      setSelectedAddress(addresses[0]); // Select first address by default
    }
    // Set default payment method from cart data - only if it's active
    if (paymentSettings && paymentSettings.length > 0) {
      const activePaymentMethod = paymentSettings.find(payment => payment.status === 'active');
      if (activePaymentMethod) {
        setSelectedPaymentMethod(activePaymentMethod);
      }
    }
  }, [addresses, paymentSettings, setSelectedAddress, setSelectedPaymentMethod]);

  // Handle order placement and Razorpay integration
  useEffect(() => {
    // Don't proceed if payment was cancelled
    if (paymentCancelled) {
      return;
    }

    // Normalize payment method for comparison
    const normalizedPaymentMethod = selectedPaymentMethod?.payment_method?.trim().toUpperCase();
    const isRazorpayMethod = normalizedPaymentMethod === 'RAZORPAY' || normalizedPaymentMethod === 'RAZORPAYX';

    if (orderSuccess && razorpayOrderId && isRazorpayMethod && !paymentCancelled) {
      // Add a small delay to ensure state is fully updated and prevent race conditions
      const timeoutId = setTimeout(() => {
        try {
          handleRazorpayPayment();
        } catch (error) {
          setErrorMessage('Failed to open payment gateway. Please try again.');
          setShowErrorModal(true);
          // Clear order data on error
          dispatch(clearOrderData());
          setPaymentCancelled(true);
        }
      }, 200);
      
      // Cleanup timeout on unmount
      return () => clearTimeout(timeoutId);
    } else if (orderSuccess && !isRazorpayMethod && !paymentCancelled) {
      // For non-Razorpay methods (COD, UPI_AT_DOOR), show success directly
      const paymentMethodName = formatPaymentMethod(selectedPaymentMethod?.payment_method);
      setSuccessMessage(`Order placed successfully using ${paymentMethodName}!`);
      setShowSuccessModal(true);
      dispatch(clearOrderData());
    }

    // Update local discount values with server response if available
    if (orderSuccess && discountAmount > 0 && !paymentCancelled) {
      setLocalDiscountAmount(discountAmount);
      setLocalFinalAmount(finalAmount);
    }
  }, [orderSuccess, razorpayOrderId, selectedPaymentMethod, dispatch, handleRazorpayPayment, discountAmount, finalAmount, paymentCancelled]);

  // Handle payment verification
  useEffect(() => {
    if (paymentVerified) {
      setSuccessMessage('Order confirmed! Your payment was successful and order has been placed.');
      setShowSuccessModal(true);
      // Don't clear order data immediately, let user see the modal first
    }

    // Handle payment verification errors
    if (paymentVerificationError) {
      // Check if this is a backend error or payment verification error
      if (paymentVerificationError.status === 500 || paymentVerificationError.status === 400) {
        console.error('Backend error during payment verification');
        setErrorMessage('Server error during payment verification. Please contact support.');
      } else {
        setErrorMessage(paymentVerificationError.message || 'Payment verification failed. Please contact support.');
      }

      setShowErrorModal(true);
      // Clear the error after showing it
      dispatch(clearOrderData());
    }
  }, [paymentVerified, paymentVerificationError, dispatch]);

  // Handle order errors
  useEffect(() => {
    if (orderError) {
      console.error('Order error details:', orderError);

      let errorMessage = 'Failed to place order. Please try again.';

      if (typeof orderError === 'object' && orderError.message) {
        errorMessage = orderError.message;
      } else if (typeof orderError === 'string') {
        errorMessage = orderError;
      }

      // Add more specific error messages based on common validation errors
      if (errorMessage.toLowerCase().includes('validation')) {
        errorMessage = 'Please check your order details and try again.';
      } else if (errorMessage.toLowerCase().includes('address')) {
        errorMessage = 'Please select a valid delivery address.';
      } else if (errorMessage.toLowerCase().includes('payment')) {
        errorMessage = 'Please select a valid payment method.';
      }

      setErrorMessage(errorMessage);
      setShowErrorModal(true);
    }
  }, [orderError, setErrorMessage, setShowErrorModal]);

  const handleBackPress = () => {
    // Clear order data if payment was cancelled to prevent showing success modal
    if (paymentCancelled || (orderSuccess && razorpayOrderId)) {
      dispatch(clearOrderData());
      setPaymentCancelled(false);
    }
    navigation.goBack();
  };

  const handlePayment = () => {
    if (!selectedAddress) {
      setErrorMessage('Please select a delivery address');
      setShowErrorModal(true);
      return;
    }
    if (!selectedPaymentMethod) {
      setErrorMessage('Please select a payment method');
      setShowErrorModal(true);
      return;
    }

    // Additional safety check
    if (!selectedPaymentMethod.payment_method) {
      setErrorMessage('Invalid payment method selected');
      setShowErrorModal(true);
      return;
    }

    // Show confirmation modal before processing payment
    setShowConfirmPaymentModal(true);
  };

  // Define the payment handler function outside of the main function
  const handlePaymentSuccess = useCallback((response) => {

    // Validate payment response
    if (!response.razorpay_payment_id || !response.razorpay_order_id || !response.razorpay_signature) {
      console.error('Invalid Razorpay response:', response);
      setErrorMessage('Invalid payment response. Please contact support.');
      setShowErrorModal(true);
      return;
    }

    // Validate required data
    if (!selectedAddress || !selectedAddress.id) {
      console.error('Selected address is null or missing ID');
      setErrorMessage('No delivery address selected. Please select an address and try again.');
      setShowErrorModal(true);
      return;
    }

    // Try to get user data from profile or use fallback
    const currentUser = user || profile?.user || { id: razorpayEmail }; // Fallback to email if no user ID

    if (!currentUser || !currentUser.id) {
      console.error('User is null or missing ID. User object:', currentUser);
      setErrorMessage('User session expired. Please login again.');
      setShowErrorModal(true);
      return;
    }

    // Validate that the order_id from response matches our expected order_id
    if (response.razorpay_order_id !== razorpayOrderId) {
      console.error('ORDER ID MISMATCH!');
      console.error('Expected order_id:', razorpayOrderId);
      console.error('Received order_id:', response.razorpay_order_id);
      setErrorMessage('Order ID mismatch detected. Please contact support.');
      setShowErrorModal(true);
      return;
    }

    // Payment successful, verify with backend
    // CRITICAL: Use the order_id from Razorpay response, not from Redux state
    const paymentData = {
      razorpay_payment_id: response.razorpay_payment_id,
      razorpay_order_id: response.razorpay_order_id,
      razorpay_signature: response.razorpay_signature,
      user_id: currentUser.id,
      address_id: selectedAddress.id,
      total_amount: totalAmount,
      cart_items: cartItems.map(item => ({
        id: item.id,
        cart_id: item.cart_id,
        vegetable_id: item.vegetable_id,
        quantity_kg: item.quantity_kg,
        price_per_kg: item.price_per_kg,
        subtotal: item.subtotal,
        created_at: item.created_at,
        updated_at: item.updated_at,
        vegetable: {
          id: item.vegetable_id,
          farmer_id: item.farmer_id,
          category_id: item.category_id,
          name: item.name,
          description: item.description,
          price_per_kg: item.price_per_kg,
          unit_type: item.unit_type,
          stock_kg: item.stock_kg,
          quantity_available: item.quantity_available,
          status: item.status,
          is_organic: item.is_organic,
          harvest_date: item.harvest_date,
          grade: item.grade,
          is_deleted: item.is_deleted,
          created_at: item.created_at,
          updated_at: item.updated_at,
        }
      })),
      // Coupon is on the server cart; send the server's bill amounts
      ...(coupon && {
        ...(couponData?.coupon_id ? { coupon_id: couponData.coupon_id } : {}),
        coupon_code: coupon.code,
        discount_amount: Number(bill?.discount) || discountAmount || 0,
        final_amount: payableAmount,
      })
    };

    try {
      dispatch(verifyRazorpayPayment(paymentData));
      // Show loading state for payment verification
      setSuccessMessage('Payment successful! Verifying payment and creating your order...');
      setShowSuccessModal(true);
    } catch (error) {
      console.error('Error dispatching verifyRazorpayPayment:', error);
      setErrorMessage('Failed to verify payment. Please contact support.');
      setShowErrorModal(true);
    }
  }, [razorpayOrderId, user, profile, selectedAddress, totalAmount, cartItems, dispatch, coupon, couponData, bill, discountAmount, payableAmount]);

  const handleRazorpayPayment = useCallback(() => {
    if (!razorpayKey || !razorpayOrderId || !razorpayAmount) {
      // console.error('Razorpay configuration error - missing required fields');
      setErrorMessage('Razorpay configuration error. Please try again.');
      setShowErrorModal(true);
      return;
    }

    // iOS-compatible Razorpay options (removed Android-specific config)
    const options = {
      description: 'Vegetable Market Order',
      currency: razorpayCurrency || 'INR',
      key: razorpayKey,
      amount: razorpayAmount,
      name: razorpayName || 'Vegetable Market',
      order_id: razorpayOrderId,
      prefill: {
        email: razorpayEmail || user?.email || '',
        contact: razorpayContact || user?.phone || '',
        name: razorpayName || user?.name || '',
      },
      theme: { color: '#019a34' },
    };

    try {
      RazorpayCheckout.open(options)
        .then((response) => {
          handlePaymentSuccess(response);
        })
        .catch((error) => {
          // Mark payment as cancelled/failed
          setPaymentCancelled(true);
          
          // Clear order data immediately when payment is cancelled/failed
          dispatch(clearOrderData());
          
          // Handle specific error cases
          let errorMessage = 'Payment cancelled. Please try again when ready.';
          if (error.code === 'BAD_REQUEST_ERROR') {
            errorMessage = 'Invalid payment details. Please check and try again.';
          } else if (error.code === 'NETWORK_ERROR') {
            errorMessage = 'Network error. Please check your internet connection.';
          } else if (error.code === 'PAYMENT_CANCELLED' || error.code === 'USER_CANCELLED') {
            errorMessage = 'Payment cancelled. You can try again when ready.';
          } else if (error.description) {
            // errorMessage = error.description;
            errorMessage = 'Payment cancelled by user. Please try again later.';
            // console.log('Razorpay error description:', errorMessage);
          }
          
          setErrorMessage(errorMessage);
          setShowErrorModal(true);
        });
    } catch (error) {
      // Mark payment as cancelled/failed
      setPaymentCancelled(true);
      
      // Clear order data on error
      dispatch(clearOrderData());
      
      setErrorMessage('Failed to open payment gateway. Please try again.');
      setShowErrorModal(true);
    }
  }, [razorpayKey, razorpayOrderId, razorpayAmount, razorpayCurrency, razorpayName, razorpayEmail, razorpayContact, user, handlePaymentSuccess, setErrorMessage, setShowErrorModal]);

  const handleConfirmPayment = () => {
    setShowConfirmPaymentModal(false);

    // Validate required data before proceeding
    if (!selectedAddress || !selectedAddress.id) {
      setErrorMessage('Please select a valid delivery address');
      setShowErrorModal(true);
      return;
    }

    if (!selectedPaymentMethod || !selectedPaymentMethod.payment_method) {
      setErrorMessage('Please select a valid payment method');
      setShowErrorModal(true);
      return;
    }

    // Reset payment cancelled flag when user tries again
    setPaymentCancelled(false);
    
    // Clear any previous order data to ensure fresh order placement
    dispatch(clearOrderData());

    // Place order with coupon code if applied
    // Normalize payment method - convert RAZORPAYX to RAZORPAY
    let normalizedPaymentMethod = selectedPaymentMethod.payment_method.trim().toUpperCase();
    if (normalizedPaymentMethod === 'RAZORPAYX') {
      normalizedPaymentMethod = 'RAZORPAY';
    }

    // The applied coupon is saved on the cart, so POST /place-order picks it up by itself
    const orderData = {
      address_id: selectedAddress.id,
      payment_method: normalizedPaymentMethod,
    };
    dispatch(placeOrder(orderData));
  };

  const handleAddNewAddress = () => {
    navigation.navigate('ProfileEdit', { activeTab: 'address', addNewAddress: true, fromCheckout: true });
  };

  const handleEditAddress = (address) => {
    navigation.navigate('ProfileEdit', { activeTab: 'address', editAddress: address, fromCheckout: true });
  };

  const handleLongPressAddress = (address) => {
    setAddressToSetPrimary(address);
    setShowSetPrimaryModal(true);
  };

  // POST /address/{id}/set-primary, then reload the cart (its addresses carry is_primary)
  const handleSetPrimaryAddress = async () => {
    if (!addressToSetPrimary) return;
    const address = addressToSetPrimary;
    setShowSetPrimaryModal(false);
    setAddressToSetPrimary(null);
    try {
      await dispatch(setPrimaryAddress(address.id)).unwrap();
      dispatch(setPrimaryAddressLocal(address));
      setSelectedAddress(address);
      dispatch(fetchCart({ silent: true }));
      stayOnSuccessClose.current = true;
      setSuccessMessage('Primary address updated successfully!');
      setShowSuccessModal(true);
    } catch (error) {
      setErrorMessage(error?.message || 'Failed to set primary address. Please try again.');
      setShowErrorModal(true);
    }
  };

  const handleAddNewPayment = () => {
    setShowAddPaymentModal(true);
  };

  const handleAddressSelect = (address) => {
    setSelectedAddress(address);
  };

  const handlePaymentSelect = (payment) => {
    setSelectedPaymentMethod(payment);
  };

  // POST /cart/coupon — the server checks expiry, minimum order, usage limits and products.
  // 422 messages: "The coupon NOPE doesn't exist.", "Add ₹220.00 more to use BIG50 …", "… has expired." …
  const handleApplyCoupon = async (code = couponCode) => {
    const trimmed = (code || '').trim();
    if (!trimmed) {
      setCouponError('Please enter a coupon code');
      return;
    }
    setCouponError('');
    setCouponMessage('');
    try {
      const result = await dispatch(applyCartCoupon(trimmed)).unwrap();
      setCouponCode('');
      setShowAllCoupons(false);
      setCouponMessage(result?.message || `Coupon ${trimmed.toUpperCase()} applied.`);
    } catch (message) {
      setCouponCode(trimmed);
      setCouponError(message);
    }
    // Full bill + updated coupon list ("Add ₹X more…" problems change with the cart)
    dispatch(fetchCart({ silent: true }));
    dispatch(fetchCoupons());
  };

  // DELETE /cart/coupon
  const handleRemoveCoupon = async () => {
    setCouponError('');
    setCouponMessage('');
    try {
      await dispatch(removeCartCoupon()).unwrap();
    } catch (message) {
      setCouponError(message);
    }
    dispatch(fetchCart({ silent: true }));
    dispatch(fetchCoupons());
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    if (stayOnSuccessClose.current) {
      stayOnSuccessClose.current = false;
      return;
    }
    // Clear order data after closing modal
    dispatch(clearOrderData());
    // Navigate to App (BottomTabNavigator) and then to BucketTab
    navigation.navigate('App', { screen: 'BucketTab' });
  };

  const handleErrorModalClose = () => {
    setShowErrorModal(false);
    if (paymentCancelled) {
      setIsSilentRefresh(true);
      
      // Clear order data
      dispatch(clearOrderData());
      
      // Reset payment cancelled flag
      setPaymentCancelled(false);
      
      Promise.all([
        dispatch(fetchCart()),
        dispatch(fetchProfile())
      ]).finally(() => {
        setTimeout(() => {
          setIsSilentRefresh(false);
        }, 200);
      });
      
      // Reset local state to ensure clean slate
      setSuccessMessage('');
      setErrorMessage('');
      setShowSuccessModal(false);
      setShowConfirmPaymentModal(false);
      
      // Reset coupon input
      setCouponCode('');
      setCouponError('');
      
      setSelectedAddress(null);
      setSelectedPaymentMethod(null);
    }
  };

  const handleRetryPaymentVerification = () => {
    setShowErrorModal(false);
    // Retry payment verification with the same data
    if (orderData && selectedAddress && selectedPaymentMethod) {
      const paymentData = {
        razorpay_payment_id: orderData.razorpay_payment_id,
        razorpay_order_id: orderData.razorpay_order_id,
        razorpay_signature: orderData.razorpay_signature,
        user_id: user?.id,
        address_id: selectedAddress?.id,
        total_amount: totalAmount,
        cart_items: cartItems.map(item => ({
          id: item.id,
          cart_id: item.cart_id,
          vegetable_id: item.vegetable_id,
          quantity_kg: item.quantity_kg,
          price_per_kg: item.price_per_kg,
          subtotal: item.subtotal,
          created_at: item.created_at,
          updated_at: item.updated_at,
          vegetable: {
            id: item.vegetable_id,
            farmer_id: item.farmer_id,
            category_id: item.category_id,
            name: item.name,
            description: item.description,
            price_per_kg: item.price_per_kg,
            unit_type: item.unit_type,
            stock_kg: item.stock_kg,
            quantity_available: item.quantity_available,
            status: item.status,
            is_organic: item.is_organic,
            harvest_date: item.harvest_date,
            grade: item.grade,
            is_deleted: item.is_deleted,
            created_at: item.created_at,
            updated_at: item.updated_at,
          }
        })),
        // Coupon is on the server cart; send the server's bill amounts
        ...(coupon && {
          ...(couponData?.coupon_id ? { coupon_id: couponData.coupon_id } : {}),
          coupon_code: coupon.code,
          discount_amount: Number(bill?.discount) || discountAmount || 0,
          final_amount: payableAmount,
        })
      };
      dispatch(verifyRazorpayPayment(paymentData));
    }
  };

  // Helper functions for payment methods
  const getPaymentIcon = (paymentMethod) => {
    switch (paymentMethod) {
      case 'COD':
        return 'cash-outline';
      case 'UPI_AT_DOOR':
        return 'phone-portrait-outline';
      case 'RAZORPAY':
        return 'card-outline';
      default:
        return 'wallet-outline';
    }
  };

  const getPaymentSubtitle = (paymentMethod) => {
    switch (paymentMethod) {
      case 'COD':
        return 'Pay with cash when your order arrives';
      case 'UPI_AT_DOOR':
        return 'Scan & pay via UPI at your doorstep';
      case 'RAZORPAY':
        return 'UPI, cards, net banking & wallets';
      default:
        return '';
    }
  };

  const formatPaymentMethod = (paymentMethod) => {
    switch (paymentMethod) {
      case 'COD':
        return 'Cash on Delivery';
      case 'UPI_AT_DOOR':
        return 'UPI at Door';
      case 'RAZORPAY':
        return 'Online Payment';
      default:
        return paymentMethod;
    }
  };

  const isPlacing = placeOrderLoading || paymentVerificationLoading;
  const canProceed = !!selectedAddress && !!selectedPaymentMethod && !isPlacing;

  const renderSectionHeader = (icon, title, actionLabel, onAction) => (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderLeft}>
        <View style={styles.sectionIcon}>
          <Ionicons name={icon} size={p(16)} color={COLORS.green} />
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {actionLabel ? (
        <TouchableOpacity style={styles.addNewButton} onPress={onAction} activeOpacity={0.8}>
          <Ionicons name="add" size={p(14)} color={COLORS.green} />
          <Text style={styles.addNewButtonText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  const renderRadio = selected => (
    <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
      {selected ? <View style={styles.radioInner} /> : null}
    </View>
  );

  const renderHeader = () => (
    <CustomerHeader
      title="Checkout"
      showBackButton={true}
      onBackPress={handleBackPress}
      showNotification={true}
      navigation={navigation}
      backgroundColor={COLORS.customerHeader}
    />
  );

  if ((loading || placeOrderLoading || paymentVerificationLoading) && !isSilentRefresh) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        <View style={styles.loadingContainer}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={COLORS.green} />
            <Text style={styles.loadingTitle}>
              {placeOrderLoading ? 'Placing your order' :
                paymentVerificationLoading ? 'Verifying payment' :
                  'Loading checkout'}
            </Text>
            <Text style={styles.loadingText}>
              {placeOrderLoading || paymentVerificationLoading
                ? 'Please don\'t close the app or press back.'
                : 'Just a moment...'}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // Check if cart is empty
  if (cartItems.length === 0) {
    return (
      <View style={styles.container}>
        {renderHeader()}
        <View style={styles.emptyCartContainer}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="cart-outline" size={p(44)} color={COLORS.green} />
          </View>
          <Text style={styles.emptyCartTitle}>Your cart is empty</Text>
          <Text style={styles.emptyCartText}>Add some fresh vegetables to your cart to checkout</Text>
          <TouchableOpacity style={styles.shopNowButton} onPress={() => navigation.navigate('Dashboard')} activeOpacity={0.85}>
            <Text style={styles.shopNowButtonText}>Shop now</Text>
            <Ionicons name="arrow-forward" size={p(16)} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderHeader()}

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Address Section */}
        <View style={styles.section}>
          {renderSectionHeader('location-outline', 'Delivery address', 'Add new', handleAddNewAddress)}

          {addresses.length > 0 ? (
            <>
              {addresses.map((addr) => {
                const selected = selectedAddress?.id === addr.id;
                return (
                  <TouchableOpacity
                    key={addr.id}
                    style={[styles.optionCard, selected && styles.optionCardSelected]}
                    onPress={() => handleAddressSelect(addr)}
                    onLongPress={() => handleLongPressAddress(addr)}
                    activeOpacity={0.85}
                  >
                    {renderRadio(selected)}
                    <View style={styles.optionContent}>
                      <View style={styles.labelRow}>
                        <Text style={styles.optionTitle} numberOfLines={1}>{addr.address_label}</Text>
                        {addr.id === profile?.primary_address_id && (
                          <View style={styles.primaryBadge}>
                            <Text style={styles.primaryBadgeText}>Primary</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.addressText}>
                        {[addr.address_line, addr.city, addr.taluka, addr.district, addr.state, addr.country, addr.pincode]
                          .filter(Boolean)
                          .join(', ')}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.editButton}
                      onPress={() => handleEditAddress(addr)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="create-outline" size={p(17)} color={COLORS.textMuted} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
              <Text style={styles.sectionInstruction}>Tip: long press an address to set it as primary</Text>
            </>
          ) : (
            <View style={styles.emptyBlock}>
              <Ionicons name="location-outline" size={p(28)} color={COLORS.textLight} />
              <Text style={styles.emptyBlockText}>No address found</Text>
              <TouchableOpacity style={styles.smallPrimaryButton} onPress={handleAddNewAddress} activeOpacity={0.85}>
                <Ionicons name="add" size={p(16)} color={COLORS.white} />
                <Text style={styles.smallPrimaryButtonText}>Add address</Text>
              </TouchableOpacity>
            </View>
          )}

          {!selectedAddress && addresses.length > 0 && (
            <View style={styles.selectionWarning}>
              <Ionicons name="alert-circle-outline" size={p(16)} color="#B7791F" />
              <Text style={styles.selectionWarningText}>Please select a delivery address to continue</Text>
            </View>
          )}
        </View>

        {/* Payment Section */}
        <View style={styles.section}>
          {renderSectionHeader('wallet-outline', 'Payment method', 'Add new', handleAddNewPayment)}

          {paymentSettings.length > 0 ? (
            paymentSettings.map((payment) => {
              const selected = selectedPaymentMethod?.id === payment.id;
              const active = payment.status === 'active';
              return (
                <TouchableOpacity
                  key={payment.id}
                  style={[
                    styles.optionCard,
                    styles.optionCardCenter,
                    selected && styles.optionCardSelected,
                    !active && styles.disabledPaymentCard,
                  ]}
                  onPress={() => active && handlePaymentSelect(payment)}
                  disabled={!active}
                  activeOpacity={0.85}
                >
                  <View style={[styles.paymentLogo, selected && styles.paymentLogoSelected]}>
                    <Ionicons
                      name={getPaymentIcon(payment.payment_method)}
                      size={p(19)}
                      color={selected ? COLORS.white : COLORS.green}
                    />
                  </View>
                  <View style={styles.optionContent}>
                    <Text style={styles.optionTitle}>{formatPaymentMethod(payment.payment_method)}</Text>
                    {active ? (
                      getPaymentSubtitle(payment.payment_method) ? (
                        <Text style={styles.paymentSubtitle}>{getPaymentSubtitle(payment.payment_method)}</Text>
                      ) : null
                    ) : (
                      <Text style={styles.unavailableText}>Currently unavailable</Text>
                    )}
                  </View>
                  {renderRadio(selected)}
                </TouchableOpacity>
              );
            })
          ) : (
            <View style={styles.emptyBlock}>
              <Ionicons name="card-outline" size={p(28)} color={COLORS.textLight} />
              <Text style={styles.emptyBlockText}>No payment methods available</Text>
            </View>
          )}

          {!selectedPaymentMethod && paymentSettings.length > 0 && (
            <View style={styles.selectionWarning}>
              <Ionicons name="alert-circle-outline" size={p(16)} color="#B7791F" />
              <Text style={styles.selectionWarningText}>Please select a payment method to continue</Text>
            </View>
          )}
        </View>

        {/* Coupon Section: POST/DELETE /cart/coupon, offers from GET /coupons */}
        <View style={styles.section}>
          {/* Tappable header: Apply a coupon (N available) ⌄ */}
          <TouchableOpacity
            style={styles.couponHeader}
            onPress={() => setCouponOpen(v => !v)}
            activeOpacity={0.7}
            disabled={!!coupon}
          >
            <Ionicons name="pricetag-outline" size={p(18)} color={COLORS.green} />
            <Text style={styles.couponHeaderTitle}>
              {coupon ? 'Coupon applied' : 'Apply a coupon'}
              {!coupon && availableCoupons.length > 0 ? (
                <Text style={styles.couponHeaderCount}> ({availableCoupons.length} available)</Text>
              ) : null}
            </Text>
            {!coupon && (
              <Ionicons name={couponOpen ? 'chevron-up' : 'chevron-down'} size={p(18)} color={COLORS.text} />
            )}
          </TouchableOpacity>

          {coupon ? (
            <>
              <View style={[styles.appliedCouponContainer, styles.couponBodyTop]}>
                <Ionicons name="checkmark-circle" size={p(20)} color={COLORS.green} />
                <View style={styles.optionContent}>
                  <Text style={styles.appliedCouponText}>'{coupon.code}' applied</Text>
                  {coupon.label ? <Text style={styles.appliedCouponSub}>{coupon.label}</Text> : null}
                </View>
                <TouchableOpacity onPress={handleRemoveCoupon} activeOpacity={0.7} disabled={couponLoading}>
                  {couponLoading ? (
                    <ActivityIndicator size="small" color={COLORS.red} />
                  ) : (
                    <Text style={styles.removeCouponText}>Remove</Text>
                  )}
                </TouchableOpacity>
              </View>
              {/* Applied but no longer valid for this cart (e.g. "Add ₹X more…") */}
              {coupon.problem ? (
                <View style={styles.couponInfoContainer}>
                  <Ionicons name="alert-circle-outline" size={p(14)} color="#B7791F" />
                  <Text style={[styles.couponInfoText, styles.couponProblemText]}>{coupon.problem}</Text>
                </View>
              ) : null}
            </>
          ) : couponOpen ? (
            <>
              <View style={[styles.couponInputContainer, styles.couponBodyTop, couponError ? styles.couponInputError : null]}>
                <Ionicons name="ticket-outline" size={p(18)} color={COLORS.textLight} />
                <TextInput
                  style={styles.couponInput}
                  placeholder="Enter coupon code"
                  placeholderTextColor={COLORS.textLight}
                  value={couponCode}
                  onChangeText={text => {
                    setCouponCode(text.toUpperCase());
                    if (couponError) setCouponError('');
                  }}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={() => handleApplyCoupon()}
                  editable={!couponLoading}
                />
                <TouchableOpacity
                  style={styles.applyCouponButton}
                  onPress={() => handleApplyCoupon()}
                  disabled={!couponCode.trim() || couponLoading}
                  activeOpacity={0.7}
                >
                  {couponLoading ? (
                    <ActivityIndicator size="small" color={COLORS.green} />
                  ) : (
                    <Text style={[styles.applyCouponButtonText, !couponCode.trim() && styles.applyDisabled]}>Apply</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Available offers (GET /coupons); "problem" explains why one can't be used yet */}
              {(showAllCoupons ? availableCoupons : availableCoupons.slice(0, 3)).map(item => (
                <View key={item.code} style={styles.offerRow}>
                  <View style={styles.flex1}>
                    <Text style={styles.offerCode}>{item.code}</Text>
                    <Text style={styles.offerText}>
                      {[item.label, item.note].filter(Boolean).join(' · ')}
                    </Text>
                    {item.problem ? <Text style={styles.offerProblem}>{item.problem}</Text> : null}
                  </View>
                  <TouchableOpacity
                    onPress={() => handleApplyCoupon(item.code)}
                    disabled={!!item.problem || couponLoading}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.offerApply, (item.problem || couponLoading) && styles.applyDisabled]}>Apply</Text>
                  </TouchableOpacity>
                </View>
              ))}
              {availableCoupons.length > 3 && (
                <TouchableOpacity onPress={() => setShowAllCoupons(v => !v)} activeOpacity={0.7}>
                  <Text style={styles.offerToggle}>
                    {showAllCoupons ? 'Show less' : `View all ${availableCoupons.length} coupons`}
                  </Text>
                </TouchableOpacity>
              )}
            </>
          ) : null}
          {couponError ? <Text style={styles.couponErrorText}>{couponError}</Text> : null}
          {!couponError && couponMessage && coupon ? <Text style={styles.couponSuccessText}>{couponMessage}</Text> : null}
        </View>

        {/* Bill details: from the server bill (GET /cart / POST /cart/coupon) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeaderLeft}>
              <View style={styles.sectionIcon}>
                <Ionicons name="receipt-outline" size={p(16)} color={COLORS.green} />
              </View>
              <Text style={styles.sectionTitle}>Bill details</Text>
            </View>
            <Text style={styles.cartItemsCount}>
              {cartItems.length} item{cartItems.length !== 1 ? 's' : ''}
            </Text>
          </View>

          {cartItems.map((item) => {
            const info = getUnitInfo(withProductInfo(item, vegetables));
            const qty = Number(item.quantity_kg ?? item.quantity) || 0;
            return (
              <View key={item.id} style={styles.cartItemRow}>
                <View style={styles.cartItemDot} />
                <View style={styles.cartItemInfo}>
                  <Text style={styles.cartItemName} numberOfLines={1}>{item.name || item.vegetable?.name}</Text>
                  <Text style={styles.cartItemDetails}>
                    {formatQuantity(qty, info)} × {formatMoney(info.price)} / {info.label}
                  </Text>
                </View>
                <Text style={styles.cartItemSubtotal}>{formatMoney(item.subtotal ?? info.price * qty)}</Text>
              </View>
            );
          })}

          <View style={styles.summaryDivider} />

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Item total</Text>
            <Text style={styles.summaryValue}>
              {bill && num(bill.items_original_total) > num(bill.items_total) ? (
                <Text style={styles.strikeValue}>{bill.items_original_total_label || formatMoney(bill.items_original_total)}  </Text>
              ) : null}
              {bill ? bill.items_total_label || formatMoney(bill.items_total) : formatMoney(totalAmount)}
            </Text>
          </View>
          {bill && num(bill.discount) > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Coupon discount{coupon?.code ? ` (${coupon.code})` : ''}</Text>
              <Text style={styles.discountValue}>{bill.discount_label || `−${formatMoney(bill.discount)}`}</Text>
            </View>
          )}
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Delivery fee</Text>
            {bill && num(bill.delivery_fee) > 0 ? (
              <Text style={styles.summaryValue}>{bill.delivery_fee_label || formatMoney(bill.delivery_fee)}</Text>
            ) : (
              <Text style={styles.freeText}>{bill?.delivery_fee_label || 'FREE'}</Text>
            )}
          </View>
          {bill && num(bill.handling_fee) > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Handling fee</Text>
              <Text style={styles.summaryValue}>{bill.handling_fee_label || formatMoney(bill.handling_fee)}</Text>
            </View>
          )}
          {bill && num(bill.small_cart_fee) > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Small cart fee</Text>
              <Text style={styles.summaryValue}>{bill.small_cart_fee_label || formatMoney(bill.small_cart_fee)}</Text>
            </View>
          )}
          <View style={styles.totalRow}>
            <Text style={styles.grandTotalLabel}>To pay</Text>
            <Text style={styles.grandTotalValue}>{bill?.total_label || formatMoney(payableAmount)}</Text>
          </View>

          {num(savings) > 0 && (
            <View style={styles.savingsBanner}>
              <Ionicons name="sparkles-outline" size={p(15)} color={COLORS.green} />
              <Text style={styles.savingsText}>You save {formatMoney(savings)} on this order</Text>
            </View>
          )}
        </View>

        {/* Delivery Information */}
        <View style={styles.infoStrip}>
          {freeDelivery?.text ? (
            <View style={styles.infoItem}>
              <Ionicons name="bicycle-outline" size={p(16)} color={COLORS.green} />
              <Text style={styles.infoText}>{freeDelivery.text}</Text>
            </View>
          ) : null}
          <View style={styles.infoItem}>
            <Ionicons name="time-outline" size={p(16)} color={COLORS.green} />
            <Text style={styles.infoText}>Estimated delivery: 2-3 business days</Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Payment Bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, p(12)) }]}>
        <View style={styles.totalContainer}>
          <Text style={styles.totalLabel}>
            {selectedPaymentMethod?.payment_method
              ? formatPaymentMethod(selectedPaymentMethod.payment_method)
              : 'Total'}
          </Text>
          <Text style={styles.totalAmount}>{bill?.total_label || formatMoney(payableAmount)}</Text>
        </View>
        <TouchableOpacity
          style={[styles.paymentButton, !canProceed && styles.paymentButtonDisabled]}
          onPress={handlePayment}
          disabled={!canProceed}
          activeOpacity={0.85}
        >
          {isPlacing ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <>
              <Text style={styles.paymentButtonText}>Proceed</Text>
              <Ionicons name="arrow-forward" size={p(17)} color={COLORS.white} />
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => { }} // Prevent closing on outside click
        title="Order Confirmed!"
        message={successMessage}
        buttonText="Continue shopping"
        buttonStyle={{ flex: 1.4 }}
        onButtonPress={handleSuccessModalClose}
        showSecondaryButton={true}
        secondaryButtonText="View Orders"
        onSecondaryButtonPress={() => {
          setShowSuccessModal(false);
          dispatch(clearOrderData());
          navigation.replace('MyOrders');
        }}
        closeOnBackdropPress={false}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={handleErrorModalClose}
        title={paymentVerificationError ? "Payment Verification Failed" : "Error"}
        message={paymentVerificationError ?
          `${errorMessage}\n\nYour payment was successful, but we couldn't verify it. Click 'Retry' to try again or contact support if the issue persists.` :
          errorMessage}
        buttonText={paymentVerificationError ? "Retry" : "OK"}
        onButtonPress={paymentVerificationError ? handleRetryPaymentVerification : handleErrorModalClose}
      />

      {/* Add Payment Method Modal */}
      <ConfirmationModal
        visible={showAddPaymentModal}
        onClose={() => setShowAddPaymentModal(false)}
        title="Coming soon"
        message="Adding new payment methods is coming soon. Please use one of the available methods for now."
        confirmText="OK"
        cancelText=""
        onConfirm={() => setShowAddPaymentModal(false)}
        onCancel={() => setShowAddPaymentModal(false)}
        type="info"
      />

      {/* Set Primary Address Modal */}
      <ConfirmationModal
        visible={showSetPrimaryModal}
        onClose={() => setShowSetPrimaryModal(false)}
        title="Set primary address"
        message={`Use "${addressToSetPrimary?.address_label}" as your primary address?`}
        confirmText="Yes"
        cancelText="No"
        onConfirm={handleSetPrimaryAddress}
        onCancel={() => setShowSetPrimaryModal(false)}
        type="warning"
      />

      {/* Confirm Payment Modal */}
      <ConfirmationModal
        visible={showConfirmPaymentModal}
        onClose={() => setShowConfirmPaymentModal(false)}
        title="Confirm order"
        message={`Place this order for ₹${payableAmount.toFixed(2)} using ${selectedPaymentMethod?.payment_method ? formatPaymentMethod(selectedPaymentMethod.payment_method) : 'the selected payment method'}?`}
        confirmText="Yes, proceed"
        cancelText="No"
        onConfirm={handleConfirmPayment}
        onCancel={() => setShowConfirmPaymentModal(false)}
        type="warning"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { flex: 1, paddingHorizontal: p(14) },
  scrollContent: { paddingTop: p(14), paddingBottom: p(24) },

  // Section card
  section: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: p(12),
  },
  sectionHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: p(8), flex: 1 },
  sectionIcon: {
    width: p(30),
    height: p(30),
    borderRadius: p(9),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: p(15), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  addNewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(2),
    paddingVertical: p(4),
    paddingHorizontal: p(10),
    borderRadius: p(20),
    borderWidth: 1,
    borderColor: '#CDEBD2',
  },
  addNewButtonText: { fontSize: p(12), color: COLORS.green, fontFamily: 'Poppins-SemiBold' },
  sectionInstruction: {
    fontSize: p(11),
    color: COLORS.textLight,
    fontFamily: 'Poppins-Regular',
    marginTop: p(2),
  },

  // Selectable option (address / payment)
  optionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: p(12),
    padding: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    marginBottom: p(8),
  },
  optionCardCenter: { alignItems: 'center' },
  optionCardSelected: { borderColor: COLORS.green, borderWidth: 1.5, backgroundColor: '#F7FBF8' },
  optionContent: { flex: 1 },
  optionTitle: { flexShrink: 1, fontSize: p(14), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: p(6), marginBottom: p(2) },
  primaryBadge: {
    backgroundColor: COLORS.greenLight,
    paddingHorizontal: p(7),
    paddingVertical: p(1),
    borderRadius: p(8),
  },
  primaryBadgeText: { fontSize: p(10), color: COLORS.green, fontFamily: 'Poppins-SemiBold' },
  addressText: { fontSize: p(12), color: COLORS.textMuted, fontFamily: 'Poppins-Regular', lineHeight: p(18) },
  editButton: { paddingTop: p(2) },
  radioOuter: {
    width: p(20),
    height: p(20),
    borderRadius: p(10),
    borderWidth: 2,
    borderColor: '#CFCFCF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: p(1),
  },
  radioOuterSelected: { borderColor: COLORS.green },
  radioInner: { width: p(10), height: p(10), borderRadius: p(5), backgroundColor: COLORS.green },

  // Payment
  paymentLogo: {
    width: p(40),
    height: p(40),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentLogoSelected: { backgroundColor: COLORS.green },
  paymentSubtitle: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular', marginTop: p(1) },
  unavailableText: { fontSize: p(11), color: COLORS.red, fontFamily: 'Poppins-Regular', marginTop: p(1) },
  disabledPaymentCard: { opacity: 0.55, backgroundColor: '#FAFAFA' },

  // Empty blocks
  emptyBlock: { alignItems: 'center', paddingVertical: p(14) },
  emptyBlockText: { fontSize: p(13), color: COLORS.textMuted, fontFamily: 'Poppins-Regular', marginTop: p(6) },
  smallPrimaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    backgroundColor: COLORS.green,
    paddingVertical: p(9),
    paddingHorizontal: p(18),
    borderRadius: p(12),
    marginTop: p(12),
  },
  smallPrimaryButtonText: { color: COLORS.white, fontSize: p(13), fontFamily: 'Poppins-SemiBold' },

  selectionWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    marginTop: p(8),
    backgroundColor: '#FFF8E6',
    paddingVertical: p(8),
    paddingHorizontal: p(10),
    borderRadius: p(10),
  },
  selectionWarningText: { flex: 1, fontSize: p(12), color: '#8A5A00', fontFamily: 'Poppins-Regular' },

  // Coupon
  couponInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
    height: p(48),
    paddingLeft: p(12),
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: '#BFBFBF',
    borderRadius: p(12),
    backgroundColor: '#FAFAFA',
  },
  couponInputError: { borderColor: COLORS.red },
  couponInput: {
    flex: 1,
    fontSize: p(14),
    color: COLORS.text,
    fontFamily: 'Poppins-SemiBold',
    letterSpacing: 0.5,
    paddingVertical: 0,
  },
  applyCouponButton: { paddingHorizontal: p(16), height: '100%', justifyContent: 'center' },
  applyCouponButtonText: { color: COLORS.green, fontSize: p(14), fontFamily: 'Poppins-Bold' },
  applyDisabled: { color: COLORS.textLight },
  appliedCouponContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    backgroundColor: '#F7FBF8',
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: COLORS.green,
    paddingVertical: p(10),
    paddingHorizontal: p(12),
    borderRadius: p(12),
  },
  appliedCouponText: { fontSize: p(13), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  appliedCouponSub: { fontSize: p(11), color: COLORS.green, fontFamily: 'Poppins-Regular' },
  removeCouponText: { fontSize: p(13), color: COLORS.greenDark, fontFamily: 'Poppins-SemiBold', textDecorationLine: 'underline' },
  couponErrorText: { fontSize: p(12), color: COLORS.red, fontFamily: 'Poppins-Regular', marginTop: p(6) },
  couponInfoContainer: { flexDirection: 'row', alignItems: 'center', gap: p(5), marginTop: p(8) },
  couponInfoText: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },

  // Bill details
  cartItemsCount: {
    fontSize: p(11),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-SemiBold',
    backgroundColor: COLORS.bg,
    paddingVertical: p(3),
    paddingHorizontal: p(10),
    borderRadius: p(10),
    overflow: 'hidden',
  },
  cartItemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: p(7), gap: p(10) },
  cartItemDot: { width: p(6), height: p(6), borderRadius: p(3), backgroundColor: COLORS.green },
  cartItemInfo: { flex: 1 },
  cartItemName: { fontSize: p(13), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  cartItemDetails: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },
  cartItemSubtotal: { fontSize: p(13), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  summaryDivider: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#DADADA',
    marginVertical: p(10),
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: p(4),
  },
  summaryLabel: { fontSize: p(13), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },
  summaryValue: { fontSize: p(13), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  freeText: { fontSize: p(13), color: COLORS.green, fontFamily: 'Poppins-Bold' },
  discountValue: { fontSize: p(13), color: COLORS.green, fontFamily: 'Poppins-SemiBold' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: p(8),
    paddingTop: p(10),
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  grandTotalLabel: { fontSize: p(15), color: COLORS.text, fontFamily: 'Poppins-Bold' },
  grandTotalValue: { fontSize: p(16), color: COLORS.text, fontFamily: 'Poppins-Bold' },
  savingsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    marginTop: p(12),
    backgroundColor: COLORS.greenLight,
    paddingVertical: p(8),
    paddingHorizontal: p(12),
    borderRadius: p(10),
  },
  savingsText: { fontSize: p(12), color: COLORS.green, fontFamily: 'Poppins-SemiBold' },

  // Delivery info
  infoStrip: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    paddingVertical: p(10),
    paddingHorizontal: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: p(6),
  },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  infoText: { flex: 1, fontSize: p(12), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },

  // Bottom bar
  bottomBar: {
    backgroundColor: COLORS.white,
    paddingHorizontal: p(16),
    paddingTop: p(12),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: p(12),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  totalContainer: { flex: 1 },
  totalLabel: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },
  totalAmount: { fontSize: p(19), color: COLORS.text, fontFamily: 'Poppins-Bold' },
  paymentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    backgroundColor: COLORS.green,
    height: p(50),
    paddingHorizontal: p(26),
    borderRadius: p(14),
    minWidth: p(150),
  },
  paymentButtonText: { color: COLORS.white, fontSize: p(15), fontFamily: 'Poppins-SemiBold' },
  paymentButtonDisabled: { opacity: 0.5 },

  // Loading
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: p(24) },
  loadingCard: {
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: p(18),
    paddingVertical: p(26),
    paddingHorizontal: p(30),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  loadingTitle: { marginTop: p(14), fontSize: p(15), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  loadingText: { marginTop: p(4), fontSize: p(12), color: COLORS.textMuted, fontFamily: 'Poppins-Regular', textAlign: 'center' },

  // Empty cart
  emptyCartContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: p(32) },
  emptyIconCircle: {
    width: p(92),
    height: p(92),
    borderRadius: p(46),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCartTitle: { fontSize: p(17), color: COLORS.text, fontFamily: 'Poppins-SemiBold', marginTop: p(16) },
  emptyCartText: {
    fontSize: p(13),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
    marginTop: p(6),
    textAlign: 'center',
    lineHeight: p(19),
  },
  shopNowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.green,
    paddingVertical: p(12),
    paddingHorizontal: p(26),
    borderRadius: p(14),
    marginTop: p(22),
  },
  shopNowButtonText: { color: COLORS.white, fontSize: p(14), fontFamily: 'Poppins-SemiBold' },
  flex1: { flex: 1 },
  couponProblemText: { color: '#B7791F' },
  couponSuccessText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green, marginTop: p(6) },
  offerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    paddingHorizontal: p(12),
    paddingVertical: p(10),
    marginTop: p(8),
  },
  offerCode: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.text, letterSpacing: 0.5 },
  offerText: { fontSize: p(11.5), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  offerProblem: { fontSize: p(11), lineHeight: p(15), fontFamily: 'Poppins-Regular', color: '#B7791F', marginTop: p(2) },
  offerApply: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.green },
  offerToggle: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green, marginTop: p(8), alignSelf: 'center' },
  strikeValue: { fontFamily: 'Poppins-Regular', color: COLORS.textLight, textDecorationLine: 'line-through' },
  couponHeader: { flexDirection: 'row', alignItems: 'center', gap: p(10) },
  couponHeaderTitle: { flex: 1, fontSize: p(15), lineHeight: p(21), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  couponHeaderCount: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  couponBodyTop: { marginTop: p(12) },
});

export default CheckoutScreen;
