import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import { SuccessModal, ErrorModal, ConfirmationModal } from '../../../components';
import ProductCard from '../../../components/ProductCard';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import { fetchWishlist, removeWishlistItem } from '../../../redux/slices/wishlistSlice';
import { addToCart, addItemToCart, clearCartErrors, fetchCart } from '../../../redux/slices/cartSlice';
import { fetchVegetables } from '../../../redux/slices/vegetablesSlice';
import { getUnitInfo } from '../../../utils/unitPricing';
import { showAlert } from '../../../components/AppAlert';

const WishlistScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const wishlistState = useSelector(state => state.wishlist);
  const cartState = useSelector(state => state.cart);
  const { items, loading, error, removeLoading, removeError } = wishlistState;
  const { addLoading, addError } = cartState;

  // Modal states
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [itemToRemove, setItemToRemove] = useState(null);
  
  // Helper function to extract error message from various error structures
  const extractErrorMessage = useCallback((error) => {
    if (!error) {
      return 'Failed to add item to cart. Please try again.';
    }
    
    // If it's a string, return it directly
    if (typeof error === 'string') {
      return error;
    }
    
    // If it's an object, try to extract message
    if (typeof error === 'object') {
      // Check for message property (most common)
      if (error.message && typeof error.message === 'string') {
        return error.message;
      }
      
      // Check for error property
      if (error.error && typeof error.error === 'string') {
        return error.error;
      }
      
      // Check for data.message (nested structure)
      if (error.data && error.data.message && typeof error.data.message === 'string') {
        return error.data.message;
      }
      
      // If it's an object but no clear message, return default
      return 'This product is temporarily out of stock. Please check back later.';
    }
    
    // Fallback
    return 'This product is temporarily out of stock. Please check back later.';
  }, []);
  
  const { isLoggedIn } = useSelector(state => state.auth);
  const { vegetables } = useSelector(state => state.vegetables || { vegetables: [] });

  // Fetch wishlist and vegetables when component mounts and when logged in status changes
  useEffect(() => {
    dispatch(fetchWishlist());
    // Also fetch vegetables to ensure we have complete product data for merging
    if (!vegetables || vegetables.length === 0) {
      dispatch(fetchVegetables());
    }
  }, [dispatch, isLoggedIn]);

  // Refresh wishlist when screen comes into focus to ensure fresh data
  useFocusEffect(
    React.useCallback(() => {
      dispatch(fetchWishlist());
    }, [dispatch])
  );

  // Handle remove error
  useEffect(() => {
    if (removeError) {
      const errorMsg = extractErrorMessage(removeError);
      setErrorMessage(errorMsg);
      setShowErrorModal(true);
    }
  }, [removeError, extractErrorMessage]);

  // Handle cart add error
  useEffect(() => {
    if (addError) {
      // Clear the error immediately to prevent it from showing in Dashboard or other screens
      dispatch(clearCartErrors());
    }
  }, [addError, dispatch]);

  const handleBackPress = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const handleRemoveItem = useCallback((item) => {
    setItemToRemove(item);
    setShowConfirmModal(true);
  }, []);

  const handleConfirmRemove = useCallback(async () => {
    if (!itemToRemove) return;

    try {
      // DELETE /wishlist/{id}: id is the vegetable_id (not the wishlist row id)
      await dispatch(removeWishlistItem(itemToRemove.vegetable_id ?? itemToRemove.id)).unwrap();
          
      // Refresh wishlist to get updated data (especially important for guest mode)
      dispatch(fetchWishlist());
      
      setShowConfirmModal(false);
      setItemToRemove(null);
      setSuccessMessage('Item removed from wishlist!');
      setShowSuccessModal(true);
    } catch (error) {
      console.error('Remove wishlist item error:', error);
      const errorMsg = extractErrorMessage(error);
      setErrorMessage(errorMsg);
      setShowErrorModal(true);
    }
  }, [itemToRemove, dispatch, extractErrorMessage]);

  const handleCancelRemove = useCallback(() => {
    setShowConfirmModal(false);
    setItemToRemove(null);
  }, []);

  const handleProductPress = useCallback((item) => {
    // Navigate to product detail screen
     navigation.navigate('ProductDetail', { product: item });
  }, [navigation]);

  const handleAddToCart = useCallback(async (item) => {
    try {
      // Add item to cart with default quantity of 1
      const cartData = {
        vegetable_id: item.id,
        quantity: getUnitInfo(item).min
      };

      // First add to local state for immediate UI update
      dispatch(addItemToCart({
        vegetable_id: item.id,
        quantity: getUnitInfo(item).min,
        vegetable: item
      }));

      // Then sync with server
      await dispatch(addToCart(cartData)).unwrap();
      
      setSuccessMessage(`${item.name} added to cart!`);
      setShowSuccessModal(true);
    } catch (error) {
      // console.error('Add to cart error:', error);
      // console.error('Add to cart error type:', typeof error);
      // console.error('Add to cart error keys:', error ? Object.keys(error) : 'null');
      
      // Extract error message using helper function
      const errorMsg = extractErrorMessage(error);
      
      // Revert the optimistic update by fetching fresh cart data from server
      // This will sync the cart state and remove any optimistically added items
      dispatch(fetchCart());
      
      // Clear cart error immediately to prevent it from showing in other screens
      dispatch(clearCartErrors());
      
      // Show alert instead of modal for out of stock errors
      showAlert(
        'The product is out of stock.',
        errorMsg,
        [{ text: 'OK', style: 'default' }]
      );
    }
  }, [dispatch, extractErrorMessage]);

  const handleRemoveFromWishlist = useCallback((item) => {
    handleRemoveItem(item);
  }, [handleRemoveItem]);

  const EmptyState = useMemo(() => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Icon name="heart" size={p(36)} color={COLORS.green} />
      </View>
      <Text style={styles.emptyTitle}>Your Wishlist is Empty</Text>
      <Text style={styles.emptySubtitle}>
        Start adding items to your wishlist by tapping the heart icon on any product.
      </Text>
      <TouchableOpacity 
        style={styles.browseButton}
        onPress={() => navigation.navigate('App', { screen: 'HomeTab' })}
      >
        <Icon name="search" size={p(15)} color={COLORS.white} />
        <Text style={styles.browseButtonText}>Browse Products</Text>
      </TouchableOpacity>
    </View>
  ), [navigation]);

  return (
    <View style={styles.container}>
      <CustomerHeader 
        title="My Wishlist"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={false}
        backgroundColor={COLORS.customerHeader}
      />
      
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.green} />
          <Text style={styles.loadingText}>Loading wishlist...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Icon name="exclamation-triangle" size={p(44)} color={COLORS.red} />
          <Text style={styles.errorText}>Failed to load wishlist</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => dispatch(fetchWishlist())}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : items.length === 0 ? (
        EmptyState
      ) : (
        <ScrollView 
          style={styles.content} 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.itemsList}>
            {items.map((item) => {
              // Normalize item ID - could be id or vegetable_id
              const itemId = item.id || item.vegetable_id;
              
              // Try to get complete vegetable data from vegetables list if available
              // This ensures we have complete product data with images
              const completeItem = vegetables && vegetables.length > 0 
                ? vegetables.find(v => {
                    const vId = v.id;
                    return vId === itemId || 
                           vId === item.id || 
                           vId === item.vegetable_id ||
                           vId === parseInt(itemId) ||
                           vId === parseInt(item.id) ||
                           vId === parseInt(item.vegetable_id);
                  })
                : null;
              
              // Merge wishlist item with complete vegetable data
              // Use complete vegetable data as base for complete structure, then override with wishlist item data
              const mergedItem = completeItem ? {
                ...completeItem, // Complete vegetable data as base
                ...item, // Wishlist item data takes precedence for wishlist-specific fields
                // Ensure IDs are set correctly
                id: itemId || completeItem.id,
                vegetable_id: item.vegetable_id || item.id || completeItem.id,
                // Ensure images are properly structured
                images: item.images && item.images.length > 0 
                  ? item.images 
                  : (completeItem.images || []),
              } : {
                ...item,
                // Ensure IDs are set
                id: itemId,
                vegetable_id: item.vegetable_id || item.id,
              };
              
              // Ensure merged item has at least basic required fields
              if (!mergedItem.name) {
                mergedItem.name = 'Unknown Product';
              }
              if (!mergedItem.price_per_kg && !mergedItem.price) {
                mergedItem.price_per_kg = 0;
              }
              
              return (
                <View key={mergedItem.id || item.id || itemId} style={styles.productCardContainer}>
                  <ProductCard
                    item={mergedItem}
                    onPress={() => handleProductPress(mergedItem)}
                    onAddToCart={handleAddToCart}
                    showAddToCart={true}
                    showWishlist={true}
                    showDeleteButton={true}
                    onDelete={handleRemoveFromWishlist}
                    isDeleteLoading={removeLoading && (itemToRemove?.id === mergedItem.id || itemToRemove?.id === itemId)}
                    isAddToCartLoading={addLoading}
                    size="medium"
                    navigation={navigation}
                  />
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Success!"
        message={successMessage}
        buttonText="Continue"
        onButtonPress={() => setShowSuccessModal(false)}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error"
        message={errorMessage}
        buttonText="OK"
        onButtonPress={() => setShowErrorModal(false)}
      />

      {/* Confirm Remove Modal */}
      <ConfirmationModal
        visible={showConfirmModal}
        onClose={handleCancelRemove}
        title="Remove from Wishlist"
        message={`Are you sure you want to remove "${itemToRemove?.name}" from your wishlist?`}
        confirmText="Remove"
        cancelText="Cancel"
        onConfirm={handleConfirmRemove}
        onCancel={handleCancelRemove}
        type="warning"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  content: {
    flex: 1,
    paddingHorizontal: p(14),
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: p(16),
  },
  
  // Items List
  itemsList: {
    marginTop: p(16),
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  productCardContainer: {
    position: 'relative',
    width: p(162),
    marginBottom: p(8),
  },
  removeButton: {
    position: 'absolute',
    top: p(8),
    right: p(8),
    backgroundColor: '#fff',
    borderRadius: p(16),
    width: p(32),
    height: p(32),
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
    zIndex: 10,
  },
  removeButtonDisabled: {
    opacity: 0.6,
  },

  // Empty State
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: p(32),
  },
  emptyIconCircle: {
    width: p(88),
    height: p(88),
    borderRadius: p(44),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: p(18),
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    marginTop: p(16),
    marginBottom: p(4),
  },
  emptySubtitle: {
    fontSize: p(12),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
    textAlign: 'center',
    lineHeight: p(18),
    marginBottom: p(20),
  },
  browseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.green,
    paddingVertical: p(11),
    paddingHorizontal: p(24),
    borderRadius: p(10),
    gap: p(8),
  },
  browseButtonText: {
    color: COLORS.white,
    fontSize: p(13),
    fontFamily: 'Poppins-Bold',
  },

  // Loading and Error States
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  loadingText: {
    marginTop: p(14),
    fontSize: p(13),
    color: COLORS.text,
    fontFamily: 'Poppins-SemiBold',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: p(16),
  },
  errorText: {
    marginTop: p(14),
    fontSize: p(13),
    color: COLORS.red,
    fontFamily: 'Poppins-SemiBold',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: p(16),
    backgroundColor: COLORS.green,
    paddingVertical: p(10),
    paddingHorizontal: p(24),
    borderRadius: p(10),
  },
  retryButtonText: {
    color: COLORS.white,
    fontSize: p(13),
    fontFamily: 'Poppins-Bold',
  },
});

export default WishlistScreen;
