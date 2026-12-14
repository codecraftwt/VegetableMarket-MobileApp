import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import SkeletonLoader from '../../../components/SkeletonLoader';
import BlinkitHeader from '../../../components/BlinkitHeader';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../../utils/theme';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../../utils/Responsive';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import { fetchCart, updateCartQuantity, clearCartErrors, removeFromCart, removeItemFromCart, updateItemQuantity } from '../../../redux/slices/cartSlice';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import ConfirmationModal from '../../../components/ConfirmationModal';
import { IMAGE_BASE_URL } from '../../../utils/theme';
import { getUnitInfo, formatQuantity, formatMoney, clampQuantity, withProductInfo } from '../../../utils/unitPricing';
import { fetchVegetables } from '../../../redux/slices/vegetablesSlice';

// Cart items lack the unit details (step, pcs, MRP): fill them from GET /vegetables by vegetable_id.
// Set on every render from the vegetables in the store.
let catalog = [];
const productOf = item => withProductInfo(item, catalog);
const qtyOf = item => Number(item.quantity_kg ?? item.quantity ?? 0) || 0;
// Selling price per unit (discount_price when lower than price_per_kg) × quantity
const lineTotalOf = (item, qty = qtyOf(item)) => getUnitInfo(productOf(item)).price * qty;
const sumItems = items => items.reduce((sum, item) => sum + lineTotalOf(item), 0);

const CartScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const {
    cartItems: reduxCartItems,
    totalAmount: reduxTotalAmount,
    loading,
    bill,
    savings,
    freeDelivery,
    coupon,
  } = useSelector(state => state.cart);
  const isLoggedIn = useSelector(state => state.auth.isLoggedIn);
  const vegetables = useSelector(state => state.vegetables.vegetables);
  catalog = vegetables || [];
  // Product list supplies the unit details for cart items
  useEffect(() => {
    if (!vegetables || vegetables.length === 0) dispatch(fetchVegetables());
  }, [dispatch, vegetables]);
  // True after a local (optimistic) change until GET /cart returns a fresh bill
  const [billStale, setBillStale] = useState(false);
  useEffect(() => { setBillStale(false); }, [bill]);
  // Re-read the cart (bill, savings, fees) from the server without the loading skeleton
  const refreshBill = () => { if (isLoggedIn) dispatch(fetchCart({ silent: true })); };

  // Local state for immediate updates
  const [localCartItems, setLocalCartItems] = useState([]);
  const [localTotalAmount, setLocalTotalAmount] = useState(0);
  const [forceUpdate, setForceUpdate] = useState(0);
  const [isInitialized, setIsInitialized] = useState(false);

  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [itemToRemove, setItemToRemove] = useState(null);
  const [removingItems, setRemovingItems] = useState(new Set());
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch cart when component mounts and when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      dispatch(fetchCart());
      dispatch(clearCartErrors());

      // Reset local state to ensure fresh data
      setLocalCartItems([]);
      setLocalTotalAmount(0);
      setRemovingItems(new Set()); // Reset removing items state
      setForceUpdate(0);
      setIsInitialized(false); // Reset initialization flag
    }, [dispatch])
  );
  // Manual refresh function for when we need to sync with server
  // const refreshCart = () => {
  //   setIsRefreshing(true);
  //   dispatch(fetchCart());
  // };


  // Handle cleanup when screen loses focus
  useFocusEffect(
    React.useCallback(() => {
      return () => {
        dispatch(clearCartErrors());
      };
    }, [dispatch])
  );

  // Update local state when Redux state changes
  useEffect(() => {
    // Always sync local state with Redux state when Redux changes
    setLocalCartItems([...reduxCartItems]); // Create new array reference
    setLocalTotalAmount(reduxTotalAmount);
    setForceUpdate(prev => prev + 1); // Force re-render

    // Reset refreshing state when data is updated
    if (isRefreshing) {
      setIsRefreshing(false);
    }

    if (reduxCartItems.length > 0 || reduxTotalAmount > 0) {
      setIsInitialized(true); // Mark as initialized
    } else if (!loading && reduxCartItems.length === 0 && reduxTotalAmount === 0) {
      // Only mark as initialized if we're not loading and have confirmed empty cart
      setIsInitialized(true);
    }
  }, [reduxCartItems, reduxTotalAmount, loading, isRefreshing]);

  // Debug: Monitor local cart state changes
  useEffect(() => {
    localCartItems.forEach((item, index) => {
      console.log('CartScreen: Full item object:', JSON.stringify(item, null, 2));
    });
  }, [localCartItems, localTotalAmount]);

  const handleNotificationPress = () => {
    console.log('Cart notification pressed');
  };

  const handleBackPress = () => {
    navigation.goBack();
  };

  // direction: +1 / -1 → one sell step (e.g. ½ dozen), within [unit.min, quantity_available]
  const handleQuantityChange = async (itemId, direction) => {
    const currentItem = localCartItems.find(item => item.id === itemId);
    if (!currentItem) return;

    const info = getUnitInfo(productOf(currentItem));
    const currentQuantity = qtyOf(currentItem);
    const newQuantity = clampQuantity(currentQuantity + direction * info.step, info);
    if (newQuantity === currentQuantity) return;
    setBillStale(true);

    // Store previous quantity and state for rollback in case of error
    const previousQuantity = currentQuantity;
    const previousLocalCartItems = [...localCartItems];
    const previousLocalTotalAmount = localTotalAmount;

    // Update Redux state immediately for badge update
    dispatch(updateItemQuantity({ itemId, quantity: newQuantity }));

    // Update local state immediately for instant feedback (optimistic update)
    const updatedLocalCartItems = localCartItems.map(item =>
      item.id === itemId
        ? { ...item, quantity_kg: newQuantity }
        : item
    );

    // Calculate new total amount
    const newLocalTotalAmount = sumItems(updatedLocalCartItems);

    // Update local state immediately - this will trigger re-render
    setLocalCartItems([...updatedLocalCartItems]); // Create new array reference
    setLocalTotalAmount(newLocalTotalAmount);
    setForceUpdate(prev => prev + 1); // Force re-render

    // Add small delay to prevent rapid successive clicks
    await new Promise(resolve => setTimeout(resolve, 25));

    try {
      await dispatch(updateCartQuantity({ id: itemId, quantity: newQuantity })).unwrap();
      refreshBill();
    } catch (error) {
      console.error('CartScreen: Quantity update error:', error);

      // Revert Redux state to previous quantity
      dispatch(updateItemQuantity({ itemId, quantity: previousQuantity }));

      // Revert local state to previous values
      setLocalCartItems([...previousLocalCartItems]);
      setLocalTotalAmount(previousLocalTotalAmount);
      setForceUpdate(prev => prev + 1);
      // Show specific error message from API
      setBillStale(false);
      const errorMsg = (typeof error === 'string' ? error : error?.message) || 'Failed to update quantity. Please try again.';
      setErrorMessage(errorMsg);
      setShowErrorModal(true);
    }
  };

  const handleRemoveItem = (item) => {
    setItemToRemove(item);
    setShowConfirmationModal(true);
  };

  const confirmRemoveItem = async () => {
    if (!itemToRemove) return;
    // Mark this item as being removed
    setRemovingItems(prev => new Set(prev).add(itemToRemove.id));

    // Update Redux state immediately for badge update
    dispatch(removeItemFromCart(itemToRemove.id));

    // Update local state immediately for instant feedback (optimistic update)
    const updatedLocalCartItems = localCartItems.filter(item => item.id !== itemToRemove.id);
    const newLocalTotalAmount = sumItems(updatedLocalCartItems);
    setBillStale(true);
    // Update local state immediately
    setLocalCartItems([...updatedLocalCartItems]);
    setLocalTotalAmount(newLocalTotalAmount);
    setForceUpdate(prev => prev + 1);

    // Clear the item to remove and close modal
    setItemToRemove(null);
    setShowConfirmationModal(false);

    // Show success modal immediately
    setSuccessMessage(`${itemToRemove.name} removed from cart successfully!`);
    setShowSuccessModal(true);

    try {
      // Make API call in background
      await dispatch(removeFromCart(itemToRemove.id)).unwrap();
      refreshBill();
    } catch (error) {
      console.error('CartScreen: Remove from cart API error:', error);
    } finally {
      // Remove this item from removing set
      setRemovingItems(prev => {
        const newSet = new Set(prev);
        newSet.delete(itemToRemove.id);
        return newSet;
      });
    }
  };

  const handleCheckout = () => {
    if (localCartItems.length === 0) {
      setErrorMessage('Please add items to your cart before checkout.');
      setShowErrorModal(true);
      return;
    }
    navigation.navigate('Checkout', { totalPrice: localTotalAmount });
  };

  // Cart Item Component
  const CartItem = ({ item }) => {
    const product = productOf(item);
    const info = getUnitInfo(product);
    const qty = qtyOf(item);
    const canDecrease = qty > info.min;
    const canIncrease = !(info.available > 0) || qty + info.step <= info.available + 1e-9;

    const getProductImage = () => {
      const images = Array.isArray(product.images) ? product.images : [];
      const main = images.find(img => img?.is_main) || images[0];
      if (main?.image_path) return { uri: encodeURI(`${IMAGE_BASE_URL}${main.image_path}`) };
      if (typeof main === 'string') return { uri: main.startsWith('http') ? main : encodeURI(`${IMAGE_BASE_URL}${main}`) };
      const veg = Array.isArray(product.veg_images) ? product.veg_images[0] : null;
      if (typeof veg === 'string') return { uri: veg.startsWith('http') ? veg : encodeURI(`${IMAGE_BASE_URL}${veg}`) };
      if (veg?.image_path) return { uri: encodeURI(`${IMAGE_BASE_URL}${veg.image_path}`) };
      return require('../../../assets/vegebg.png');
    };

    const isItemRemoving = removingItems.has(item.id);

    return (
      <View style={styles.cartItemCard}>
        <Image source={getProductImage()} style={styles.itemImage} />

        {/* Name · price per unit (MRP struck) · Remove */}
        <View style={styles.itemInfo}>
          <Text style={styles.itemName} numberOfLines={1}>{product.name}</Text>
          <Text style={styles.itemPrice}>
            {formatMoney(info.price)} / {info.label}
            {info.mrp ? <Text style={styles.itemMrp}> {formatMoney(info.mrp)}</Text> : null}
          </Text>
          <TouchableOpacity onPress={() => handleRemoveItem(item)} disabled={isItemRemoving} hitSlop={8} activeOpacity={0.7}>
            <Text style={[styles.removeText, isItemRemoving && styles.removeTextDisabled]}>
              {isItemRemoving ? 'Removing…' : 'Remove'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Stepper · line total */}
        <View style={styles.itemRight}>
          <View style={styles.quantitySelector}>
            <TouchableOpacity style={styles.quantityButton} onPress={() => handleQuantityChange(item.id, -1)} disabled={!canDecrease} hitSlop={6}>
              <Icon name="minus" size={12} color={canDecrease ? COLORS.greenDark : '#ccc'} />
            </TouchableOpacity>
            <Text style={styles.quantityText} numberOfLines={1}>{formatQuantity(qty, info)}</Text>
            <TouchableOpacity style={styles.quantityButton} onPress={() => handleQuantityChange(item.id, 1)} disabled={!canIncrease} hitSlop={6}>
              <Icon name="plus" size={12} color={canIncrease ? COLORS.greenDark : '#ccc'} />
            </TouchableOpacity>
          </View>
          <Text style={styles.itemLineTotal}>
            {formatMoney(item.subtotal != null && !billStale ? item.subtotal : lineTotalOf(item, qty))}
          </Text>
        </View>
      </View>
    );
  };

  // Bill: from GET /cart → data.bill (server labels), or computed locally for a guest cart /
  // while a change is waiting for the server
  const useServerBill = !!bill && !billStale;
  const num = v => Number(v) || 0;
  const localItemsTotal = sumItems(localCartItems);
  const localItemsMrp = localCartItems.reduce((sum, item) => {
    const info = getUnitInfo(productOf(item));
    return sum + (info.mrp || info.price) * qtyOf(item);
  }, 0);
  const billView = useServerBill
    ? {
        itemsTotal: bill.items_total_label || formatMoney(bill.items_total),
        itemsOriginal: num(bill.items_original_total) > num(bill.items_total)
          ? bill.items_original_total_label || formatMoney(bill.items_original_total)
          : null,
        itemsSaved: num(bill.items_saved) > 0 ? bill.items_saved_label || `Saved ${formatMoney(bill.items_saved)}` : null,
        discount: num(bill.discount) > 0 ? bill.discount_label || `−${formatMoney(bill.discount)}` : null,
        deliveryFee: bill.delivery_fee_label || (num(bill.delivery_fee) > 0 ? formatMoney(bill.delivery_fee) : 'Free'),
        deliveryFree: num(bill.delivery_fee) === 0,
        deliveryWaived: bill.delivery_fee_waived,
        handlingFee: num(bill.handling_fee) > 0 ? bill.handling_fee_label || formatMoney(bill.handling_fee) : null,
        smallCartFee: num(bill.small_cart_fee) > 0 ? bill.small_cart_fee_label || formatMoney(bill.small_cart_fee) : null,
        total: bill.total_label || formatMoney(bill.total),
        savings: num(savings),
      }
    : {
        itemsTotal: formatMoney(localItemsTotal),
        itemsOriginal: localItemsMrp > localItemsTotal ? formatMoney(localItemsMrp) : null,
        itemsSaved: localItemsMrp > localItemsTotal ? `Saved ${formatMoney(localItemsMrp - localItemsTotal)}` : null,
        discount: null,
        deliveryFee: null, // fees are added by the server
        handlingFee: null,
        smallCartFee: null,
        total: formatMoney(localItemsTotal),
        savings: localItemsMrp - localItemsTotal,
      };

  // Empty Cart View
  const EmptyCart = () => (
    <View style={styles.emptyCartContainer}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name="bag-handle-outline" size={p(40)} color={COLORS.green} />
      </View>
      <Text style={styles.emptyCartTitle}>Your cart is empty</Text>
      <Text style={styles.emptyCartSubtitle}>Add items to get started</Text>
      <TouchableOpacity style={styles.shopNowButton} onPress={() => navigation.navigate('App', { screen: 'HomeTab' })}>
        <Text style={styles.shopNowText}>Start shopping</Text>
      </TouchableOpacity>
    </View>
  );

  // Cart with Items View
  const CartWithItems = () => (
    <>
      {/* Cart Items */}
      <View style={styles.cartItemsSection}>
        <Text style={styles.sectionTitle}>Cart Items</Text>
        {localCartItems.map(item => (
          <CartItem key={item.id} item={item} />
        ))}
      </View>

      {/* Bill details */}
      <View style={styles.priceBreakdownSection}>
        <Text style={styles.sectionTitle}>Bill details</Text>
        <View style={styles.priceRow}>
          <View style={styles.billLabelRow}>
            <Text style={styles.priceLabel}>Items total</Text>
            {billView.itemsSaved ? (
              <View style={styles.savedPill}>
                <Text style={styles.savedPillText}>{billView.itemsSaved}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.priceValue}>
            {billView.itemsOriginal ? <Text style={styles.strikeValue}>{billView.itemsOriginal}  </Text> : null}
            {billView.itemsTotal}
          </Text>
        </View>
        {billView.discount ? (
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Coupon{coupon?.code ? ` (${coupon.code})` : " discount"}</Text>
            <Text style={[styles.priceValue, styles.greenValue]}>{billView.discount}</Text>
          </View>
        ) : null}
        {billView.deliveryFee ? (
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Delivery fee</Text>
            <Text style={[styles.priceValue, billView.deliveryFree && styles.greenValue]}>{billView.deliveryFee}</Text>
          </View>
        ) : null}
        {billView.handlingFee ? (
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Handling fee</Text>
            <Text style={styles.priceValue}>{billView.handlingFee}</Text>
          </View>
        ) : null}
        {billView.smallCartFee ? (
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Small cart fee</Text>
            <Text style={styles.priceValue}>{billView.smallCartFee}</Text>
          </View>
        ) : null}
        <View style={[styles.priceRow, styles.finalTotalRow]}>
          <Text style={styles.finalTotalLabel}>To pay</Text>
          <Text style={styles.finalTotalValue}>{billView.total}</Text>
        </View>
        {useServerBill && freeDelivery?.text ? (
          <Text style={styles.billHint}>{freeDelivery.text}</Text>
        ) : null}
        {!useServerBill && isLoggedIn ? (
          <Text style={styles.billHint}>Updating bill…</Text>
        ) : !isLoggedIn ? (
          <Text style={styles.billHint}>Delivery and other fees are added at checkout.</Text>
        ) : null}
        {billView.savings > 0 ? (
          <View style={styles.youSave}>
            <Text style={styles.youSaveText}>You save {formatMoney(billView.savings)} on this order</Text>
          </View>
        ) : null}
      </View>
    </>
  );

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    setSuccessMessage('');
    // No need to refresh cart - local state is already updated
  };

  const handleErrorModalClose = () => {
    setShowErrorModal(false);
  };

  const handleConfirmationModalClose = () => {
    setShowConfirmationModal(false);
    setItemToRemove(null);
  };

  // Show loading state while initializing or if still loading
  if (loading || !isInitialized) {
    return (
      <View style={styles.container}>
      <BlinkitHeader navigation={navigation} />
      <Text style={styles.pageTitle}>My cart</Text>
        <View style={styles.content}>
          {/* Skeleton loader for cart items */}
          <View style={styles.cartItemsSection}>
            <Text style={styles.sectionTitle}>Cart Items</Text>
            {[1, 2, 3].map((item) => (
              <View key={item} style={styles.skeletonCartItem}>
                <View style={styles.skeletonItemLeft}>
                  <SkeletonLoader type="category" width={p(60)} height={p(60)} borderRadius={p(30)} />
                  <View style={styles.skeletonItemInfo}>
                    <SkeletonLoader type="text" width="80%" height={p(16)} style={styles.skeletonItemName} />
                    <SkeletonLoader type="text" width="60%" height={p(12)} style={styles.skeletonItemCategory} />
                    <SkeletonLoader type="text" width="70%" height={p(16)} style={styles.skeletonItemPrice} />
                  </View>
                </View>
                <View style={styles.skeletonItemRight}>
                  <View style={styles.skeletonQuantitySelector}>
                    <SkeletonLoader type="category" width={p(35)} height={p(35)} borderRadius={p(17.5)} />
                    <SkeletonLoader type="text" width={p(40)} height={p(12)} style={styles.skeletonQuantityText} />
                    <SkeletonLoader type="category" width={p(35)} height={p(35)} borderRadius={p(17.5)} />
                  </View>
                  <SkeletonLoader type="category" width={p(24)} height={p(24)} borderRadius={p(12)} />
                </View>
              </View>
            ))}
          </View>

          {/* Skeleton loader for price breakdown */}
          <View style={styles.skeletonPriceBreakdown}>
            <Text style={styles.sectionTitle}>Price Details</Text>
            {[1, 2, 3, 4].map((item) => (
              <View key={item} style={styles.skeletonPriceRow}>
                <SkeletonLoader type="text" width="40%" height={p(16)} />
                <SkeletonLoader type="text" width="30%" height={p(16)} />
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <BlinkitHeader navigation={navigation} />
      <Text style={styles.pageTitle}>My cart</Text>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {localCartItems.length === 0 ? <EmptyCart /> : <CartWithItems />}
      </ScrollView>

      {/* Bottom Checkout Bar */}
      {localCartItems.length > 0 && (
        <View style={styles.bottomBar}>
          <View style={styles.totalSection}>
            <Text style={styles.totalLabel}>Total Price</Text>
            <Text style={styles.totalPrice}>{billView.total}</Text>
          </View>
          <TouchableOpacity style={styles.checkoutButton} onPress={handleCheckout}>
            <Text style={styles.checkoutButtonText}>Checkout</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        title="Success!"
        message={successMessage}
        buttonText="OK"
        onButtonPress={handleSuccessModalClose}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={handleErrorModalClose}
        title="Error"
        message={errorMessage}
        buttonText="OK"
        onButtonPress={handleErrorModalClose}
        showRetry={true}
        onRetry={() => setShowErrorModal(false)}
      />

      {/* Confirmation Modal */}
      <ConfirmationModal
        visible={showConfirmationModal}
        onClose={handleConfirmationModalClose}
        title="Remove Item"
        message={`Are you sure you want to remove ${itemToRemove?.name} from your cart?`}
        confirmText="Remove"
        cancelText="Cancel"
        onConfirm={confirmRemoveItem}
        onCancel={handleConfirmationModalClose}
        confirmButtonStyle="destructive"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  pageTitle: {
    fontSize: p(22),
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    paddingHorizontal: p(14),
    paddingTop: p(16),
    paddingBottom: p(4),
  },
  content: {
    flex: 1,
    paddingHorizontal: p(16),
  },

  // Empty Cart Styles
  emptyCartContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: p(64),
  },
  emptyIconCircle: {
    width: p(88),
    height: p(88),
    borderRadius: p(44),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCartTitle: {
    fontSize: p(18),
    color: COLORS.text,
    marginTop: p(18),
    fontFamily: 'Poppins-Bold',
  },
  emptyCartSubtitle: {
    fontSize: p(12),
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(2),
    marginBottom: p(20),
    fontFamily: 'Poppins-Regular',
  },
  shopNowButton: {
    backgroundColor: COLORS.green,
    paddingHorizontal: p(28),
    paddingVertical: p(11),
    borderRadius: p(8),
  },
  shopNowText: {
    color: COLORS.white,
    fontSize: p(13),
    fontFamily: 'Poppins-Bold',
  },

  // Section Styles
  sectionTitle: {
    fontSize: fontSizes.base,
    color: '#1a1a1a',
    marginBottom: p(12),
    fontFamily: 'Poppins-Bold',
  },

  // Cart Items Section
  cartItemsSection: {
    marginBottom: p(20),
    marginTop: p(8),
  },

  // Cart Item Card
  cartItemCard: {
    backgroundColor: '#fff',
    borderRadius: p(12),
    padding: p(12),
    marginBottom: p(12),
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  itemImage: {
    width: p(56),
    height: p(56),
    borderRadius: p(10),
    backgroundColor: '#F7F7F7',
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
  },
  removeText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, textDecorationLine: 'underline', marginTop: p(4) },
  removeTextDisabled: { color: COLORS.textLight },
  itemName: {
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Bold',
    marginBottom: p(2),
  },
  itemCategory: {
    fontSize: fontSizes.xs,
    color: '#666',
    fontFamily: 'Poppins-Regular',
    marginBottom: p(2),
  },
  itemPrice: {
    fontSize: p(12),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
  },
  itemRight: {
    alignItems: 'flex-end',
  },
  quantitySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.greenDark,
    borderRadius: p(10),
    paddingHorizontal: p(2),
    paddingVertical: p(2),
    marginBottom: p(8),
  },
  quantityButton: {
    width: p(26),
    height: p(26),
    borderRadius: p(13),
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityText: {
    fontSize: p(11.5),
    color: COLORS.text,
    marginHorizontal: p(4),
    fontFamily: 'Poppins-SemiBold',
  },
  quantityTextLimit: {
    color: '#F44336', // Red color for limits
  },
  removeButton: {
    padding: p(6),
  },
  disabledButton: {
    opacity: 0.5,
    backgroundColor: '#f0f0f0',
  },

  // Promo Code Section
  promoSection: {
    marginBottom: p(20),
  },
  promoInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(12),
  },
  promoInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: p(8),
    paddingHorizontal: p(16),
    paddingVertical: p(12),
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Regular',
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  applyButton: {
    backgroundColor: '#0C831F',
    paddingHorizontal: p(20),
    paddingVertical: p(12),
    borderRadius: p(8),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  applyButtonText: {
    color: '#fff',
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-Bold',
  },

  // Price Breakdown Section
  priceBreakdownSection: {
    backgroundColor: '#fff',
    borderRadius: p(8),
    padding: p(16),
    marginBottom: p(20),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: p(10),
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
  finalTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
    paddingTop: p(10),
    marginTop: p(6),
  },
  finalTotalLabel: {
    fontSize: fontSizes.base,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Bold',
  },
  finalTotalValue: {
    fontSize: fontSizes.base,
    color: '#0C831F',
    fontFamily: 'Poppins-Bold',
  },

  // Bottom Bar
  bottomBar: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: p(16),
    paddingVertical: p(12),
    borderTopWidth: 1,
    borderTopColor: '#e9ecef',
  },
  totalSection: {
    flex: 1,
  },
  totalLabel: {
    fontSize: fontSizes.xs,
    color: '#666',
    marginBottom: p(4),
    fontFamily: 'Poppins-Regular',
  },
  totalPrice: {
    fontSize: fontSizes.base,
    color: '#0C831F',
    fontFamily: 'Poppins-Bold',
  },
  checkoutButton: {
    backgroundColor: '#0C831F',
    paddingHorizontal: p(24),
    paddingVertical: p(8),
    borderRadius: p(8),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  checkoutButtonText: {
    color: '#fff',
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-Bold',
  },

  // Skeleton Loader Styles
  skeletonCartItem: {
    backgroundColor: '#fff',
    borderRadius: p(8),
    padding: p(12),
    marginBottom: p(12),
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  skeletonItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  skeletonItemInfo: {
    flex: 1,
    marginLeft: p(12),
  },
  skeletonItemName: {
    marginBottom: p(2),
  },
  skeletonItemCategory: {
    marginBottom: p(2),
  },
  skeletonItemPrice: {
    marginTop: p(4),
  },
  skeletonItemRight: {
    alignItems: 'center',
  },
  skeletonQuantitySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: p(8),
    paddingHorizontal: p(4),
    marginBottom: p(8),
    gap: p(10),
  },
  skeletonQuantityText: {
    marginHorizontal: p(10),
  },
  skeletonPriceBreakdown: {
    backgroundColor: '#fff',
    borderRadius: p(8),
    padding: p(16),
    marginBottom: p(20),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  skeletonPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: p(10),
  },
  itemMrp: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textLight, textDecorationLine: 'line-through' },
  itemLineTotal: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  billLabelRow: { flexDirection: 'row', alignItems: 'center', gap: p(6), flexShrink: 1 },
  savedPill: { backgroundColor: COLORS.greenLight, borderRadius: p(8), paddingHorizontal: p(7), paddingVertical: p(1) },
  savedPillText: { fontSize: p(10.5), lineHeight: p(15), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  strikeValue: { fontFamily: 'Poppins-Regular', color: COLORS.textLight, textDecorationLine: 'line-through' },
  greenValue: { color: COLORS.green, fontFamily: 'Poppins-SemiBold' },
  billHint: { fontSize: p(11), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(8) },
  youSave: { backgroundColor: COLORS.greenLight, borderRadius: p(10), paddingVertical: p(8), alignItems: 'center', marginTop: p(10) },
  youSaveText: { fontSize: p(12.5), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
});

export default CartScreen;
