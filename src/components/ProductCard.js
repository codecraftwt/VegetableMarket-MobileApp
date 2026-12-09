import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import Icon from 'react-native-vector-icons/FontAwesome';
import Ionicons from 'react-native-vector-icons/Ionicons';
import SuccessModal from './SuccessModal';
import ErrorModal from './ErrorModal';
import { p } from '../utils/Responsive';
import { COLORS, IMAGE_BASE_URL } from '../utils/theme';
import { addToCart } from '../redux/slices/cartSlice';
import { toggleWishlistItem } from '../redux/slices/wishlistSlice';

// Constants
const DEFAULT_IMAGE = require('../assets/vegebg.png');
const MODAL_TITLES = {
  WISHLIST_UPDATED: 'Wishlist Updated!',
  ADDED_TO_CART: 'Added to Cart!',
  ADD_TO_CART_FAILED: 'Add to Cart Failed',
};
const ALERT_TITLES = {
  PRODUCT_UNAVAILABLE: 'Out of Stock',
  ADD_TO_CART_FAILED: 'Add to Cart Failed',
};
const CARD_SIZES = {
  small: { width: 130, imageHeight: 100 },
  medium: { width: 162, imageHeight: 124 },
  large: { width: 200, imageHeight: 160 },
};

const ProductCard = ({
  item,
  onPress,
  onAddToCart,
  showAddToCart = true,
  showWishlist = true,
  showDeleteButton = false,
  onDelete,
  isDeleteLoading = false,
  size = 'medium',
  navigation,
  isHighlighted = false,
}) => {
  const dispatch = useDispatch();
  const { items: wishlistItems, itemStatus } = useSelector(state => state.wishlist);

  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [successTitle, setSuccessTitle] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isTogglingWishlist, setIsTogglingWishlist] = useState(false);

  const productImage = useMemo(() => {
    if (item?.images?.length > 0) {
      return { uri: `${IMAGE_BASE_URL}${item.images[0].image_path}` };
    }
    return DEFAULT_IMAGE;
  }, [item?.images]);

  const priceValue = useMemo(
    () => parseFloat(item?.price_per_kg ?? item?.price ?? 0) || 0,
    [item?.price_per_kg, item?.price],
  );

  // Show MRP / discount only when the API actually provides a higher MRP
  const mrpValue = useMemo(() => {
    const mrp = parseFloat(item?.mrp ?? item?.original_price ?? item?.market_price);
    return mrp && mrp > priceValue ? mrp : null;
  }, [item?.mrp, item?.original_price, item?.market_price, priceValue]);

  const discountPercent = mrpValue ? Math.round(((mrpValue - priceValue) / mrpValue) * 100) : 0;
  const priceDisplay = `₹${Number.isInteger(priceValue) ? priceValue : priceValue.toFixed(2)}`;

  const productUnit = useMemo(() => {
    return item?.unit_type || item?.unit || 'kg';
  }, [item?.unit_type, item?.unit]);

  const isOutOfStock = useMemo(() => {
    const quantityAvailable = item?.quantity_available;
    return (
      quantityAvailable === 0 ||
      quantityAvailable === null ||
      quantityAvailable === undefined ||
      String(quantityAvailable) === '0'
    );
  }, [item?.quantity_available]);

  const isInWishlist = useMemo(() => {
    if (itemStatus?.hasOwnProperty(item?.id)) {
      return itemStatus[item.id];
    }
    return wishlistItems.some(wishlistItem => wishlistItem.id === item?.id);
  }, [item?.id, itemStatus, wishlistItems]);

  // Helper function to extract error message from various error structures
  const extractErrorMessage = useCallback((error) => {
    if (!error) {
      return 'Failed to add item to cart. Please try again.';
    }
    if (typeof error === 'string') {
      return error;
    }
    if (typeof error === 'object') {
      if (error?.message && typeof error.message === 'string') {
        return error.message;
      }
      if (error?.error && typeof error.error === 'string') {
        return error.error;
      }
      if (error?.data?.message && typeof error.data.message === 'string') {
        return error.data.message;
      }
    }
    return 'This product is temporarily out of stock. Please check back later.';
  }, []);

  const handleWishlistToggle = useCallback(async (e) => {
    e.stopPropagation();
    try {
      setIsTogglingWishlist(true);
      const result = await dispatch(toggleWishlistItem({
        vegetableId: item.id,
        vegetable: item,
      })).unwrap();

      setSuccessTitle(MODAL_TITLES.WISHLIST_UPDATED);
      setSuccessMessage(
        result.wishlisted
          ? `${item.name} added to wishlist!`
          : `${item.name} removed from wishlist!`
      );
      setShowSuccessModal(true);
    } catch (error) {
      setErrorMessage(extractErrorMessage(error));
      setShowErrorModal(true);
    } finally {
      setIsTogglingWishlist(false);
    }
  }, [dispatch, item, extractErrorMessage]);

  const handleAddToCart = useCallback(async (e) => {
    e?.stopPropagation?.();

    if (isOutOfStock) {
      Alert.alert(
        ALERT_TITLES.PRODUCT_UNAVAILABLE,
        'This product is currently out of stock. Please check back later.',
        [{ text: 'OK', style: 'default' }]
      );
      return;
    }

    if (onAddToCart) {
      try {
        setIsAddingToCart(true);
        await onAddToCart(item);
      } catch (error) {
        console.error('ProductCard: Add to cart error:', error);
      } finally {
        setIsAddingToCart(false);
      }
    } else {
      try {
        setIsAddingToCart(true);
        await dispatch(addToCart({ vegetable_id: item.id, quantity: 1 })).unwrap();
        setSuccessTitle(MODAL_TITLES.ADDED_TO_CART);
        setSuccessMessage(`${item.name} added to cart successfully!`);
        setShowSuccessModal(true);
      } catch (error) {
        console.error('ProductCard: Add to cart error:', error);
        Alert.alert(
          ALERT_TITLES.ADD_TO_CART_FAILED,
          extractErrorMessage(error),
          [{ text: 'OK', style: 'default' }]
        );
      } finally {
        setIsAddingToCart(false);
      }
    }
  }, [isOutOfStock, onAddToCart, item, dispatch, extractErrorMessage]);

  const handleSuccessModalClose = useCallback(() => setShowSuccessModal(false), []);
  const handleErrorModalClose = useCallback(() => setShowErrorModal(false), []);

  const handleViewWishlist = useCallback(() => {
    setShowSuccessModal(false);
    navigation?.navigate('Wishlist');
  }, [navigation]);

  const handleViewCart = useCallback(() => {
    setShowSuccessModal(false);
    navigation?.navigate('App', { screen: 'CartTab' });
  }, [navigation]);

  const cardDimensions = useMemo(() => {
    const sizeConfig = CARD_SIZES[size] || CARD_SIZES.medium;
    return { width: p(sizeConfig.width), imageHeight: p(sizeConfig.imageHeight) };
  }, [size]);

  return (
    <>
      <TouchableOpacity
        style={[styles.productCard, { width: cardDimensions.width }, isHighlighted && styles.highlightedCard]}
        onPress={onPress}
        activeOpacity={0.85}
      >
        {/* Product Image */}
        <View style={[styles.imageContainer, { height: cardDimensions.imageHeight }]}>
          <Image source={productImage} style={styles.productImage} defaultSource={DEFAULT_IMAGE} />

          {discountPercent > 0 && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountText}>{discountPercent}% OFF</Text>
            </View>
          )}

          {showWishlist && (
            <TouchableOpacity
              style={[styles.wishlistButton, isTogglingWishlist && styles.wishlistButtonDisabled]}
              onPress={handleWishlistToggle}
              disabled={isTogglingWishlist}
            >
              {isTogglingWishlist ? (
                <ActivityIndicator size={12} color={COLORS.red} />
              ) : (
                <Ionicons
                  name={isInWishlist ? 'heart' : 'heart-outline'}
                  size={p(16)}
                  color={isInWishlist ? COLORS.red : COLORS.text}
                />
              )}
            </TouchableOpacity>
          )}

          {isOutOfStock && (
            <View style={styles.outOfStockOverlay}>
              <Text style={styles.outOfStockText}>Out of stock</Text>
            </View>
          )}
        </View>

        {/* Name */}
        <View style={styles.productNameContainer}>
          <Text style={styles.productName} numberOfLines={2}>
            {item?.name || 'Unknown Product'}
          </Text>
          {showDeleteButton && (
            <TouchableOpacity
              style={[styles.deleteButton, isDeleteLoading && styles.deleteButtonDisabled]}
              onPress={(e) => {
                e.stopPropagation();
                onDelete && onDelete(item);
              }}
              disabled={isDeleteLoading}
            >
              {isDeleteLoading ? (
                <ActivityIndicator size={14} color={COLORS.red} />
              ) : (
                <Icon name="trash" size={14} color={COLORS.red} />
              )}
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.unitText}>per {productUnit}</Text>

        {/* Price + ADD */}
        <View style={styles.footerRow}>
          <View style={styles.priceBlock}>
            <Text style={styles.productPrice}>{priceDisplay}</Text>
            {mrpValue ? <Text style={styles.mrpText}>₹{mrpValue.toFixed(0)}</Text> : null}
          </View>
          {showAddToCart && (
            <TouchableOpacity
              style={[styles.addButton, isOutOfStock && styles.addButtonDisabled]}
              onPress={handleAddToCart}
              disabled={isAddingToCart}
              activeOpacity={0.7}
            >
              {isAddingToCart ? (
                <ActivityIndicator size={14} color={COLORS.green} />
              ) : (
                <Text style={[styles.addButtonText, isOutOfStock && styles.addButtonTextDisabled]}>
                  ADD
                </Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>

      <SuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        title={successTitle}
        message={successMessage}
        buttonText="OK"
        onButtonPress={handleSuccessModalClose}
        showSecondaryButton={true}
        secondaryButtonText={successTitle === MODAL_TITLES.WISHLIST_UPDATED ? 'View Wishlist' : 'View Cart'}
        onSecondaryButtonPress={successTitle === MODAL_TITLES.WISHLIST_UPDATED ? handleViewWishlist : handleViewCart}
      />

      <ErrorModal
        visible={showErrorModal}
        onClose={handleErrorModalClose}
        title={MODAL_TITLES.ADD_TO_CART_FAILED}
        message={errorMessage}
        buttonText="OK"
        onButtonPress={handleErrorModalClose}
        showRetry={true}
        onRetry={handleAddToCart}
      />
    </>
  );
};

const styles = StyleSheet.create({
  productCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    padding: p(8),
    marginRight: p(10),
    marginBottom: p(6),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  highlightedCard: {
    borderColor: COLORS.green,
    borderWidth: 1.5,
    backgroundColor: '#F6FFF7',
  },
  imageContainer: {
    width: '100%',
    borderRadius: p(10),
    overflow: 'hidden',
    backgroundColor: '#F7F7F7',
  },
  productImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  discountBadge: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: COLORS.blue,
    paddingHorizontal: p(6),
    paddingVertical: p(2),
    borderBottomRightRadius: p(8),
  },
  discountText: { color: COLORS.white, fontSize: p(10), fontFamily: 'Poppins-Bold' },
  wishlistButton: {
    position: 'absolute',
    top: p(6),
    right: p(6),
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: p(15),
    width: p(30),
    height: p(30),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  wishlistButtonDisabled: { opacity: 0.6 },
  outOfStockOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingVertical: p(3),
    alignItems: 'center',
  },
  outOfStockText: { color: COLORS.white, fontSize: p(10), fontFamily: 'Poppins-SemiBold' },
  productNameContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: p(8),
    minHeight: p(36),
  },
  productName: {
    flex: 1,
    fontSize: p(13),
    lineHeight: p(18),
    color: COLORS.text,
    fontFamily: 'Poppins-SemiBold',
  },
  deleteButton: { marginLeft: p(6), padding: p(2) },
  deleteButtonDisabled: { opacity: 0.6 },
  unitText: {
    fontSize: p(11),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
    marginTop: p(2),
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: p(8),
  },
  priceBlock: { flexShrink: 1, marginRight: p(4) },
  productPrice: { fontSize: p(13), color: COLORS.text, fontFamily: 'Poppins-Bold' },
  mrpText: {
    fontSize: p(10),
    color: COLORS.textLight,
    fontFamily: 'Poppins-Regular',
    textDecorationLine: 'line-through',
  },
  addButton: {
    minWidth: p(60),
    height: p(32),
    borderRadius: p(8),
    borderWidth: 1,
    borderColor: COLORS.green,
    backgroundColor: '#F7FFF8',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: p(10),
  },
  addButtonDisabled: { borderColor: '#CFCFCF', backgroundColor: '#F5F5F5' },
  addButtonText: { color: COLORS.green, fontSize: p(13), fontFamily: 'Poppins-Bold' },
  addButtonTextDisabled: { color: '#A0A0A0' },
});

export default ProductCard;
