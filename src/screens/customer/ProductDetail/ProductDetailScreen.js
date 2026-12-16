import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Linking,
  Platform,
} from 'react-native';
import SkeletonLoader from '../../../components/SkeletonLoader';
import CustomerHeader from '../../../components/CustomerHeader';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../../utils/Responsive';
import { COLORS, IMAGE_BASE_URL } from '../../../utils/theme';
import { getUnitInfo, formatQuantity, formatMoney, formatAmount, clampQuantity } from '../../../utils/unitPricing';
import { fontSizes } from '../../../utils/fonts';
import ProductCard from '../../../components/ProductCard';
import { useSelector, useDispatch } from 'react-redux';
import { fetchVegetables } from '../../../redux/slices/vegetablesSlice';
import { addToCart, addItemToCart } from '../../../redux/slices/cartSlice';
import { toggleWishlistItem, fetchWishlist } from '../../../redux/slices/wishlistSlice';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import { showAlert } from '../../../components/AppAlert';

const ProductDetailScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { vegetables, loading: vegetablesLoading } = useSelector(state => state.vegetables);
  const { addLoading } = useSelector(state => state.cart);
  const { items: wishlistItems, itemStatus, loading: wishlistLoading, toggleLoading } = useSelector(state => state.wishlist);

  const [quantity, setQuantity] = useState(1);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showWishlistSuccessModal, setShowWishlistSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [wishlistMessage, setWishlistMessage] = useState('');
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  // Get product data from navigation params or use default
  const product = route.params?.product || {
    id: 1,
    name: 'Fresh Orange',
    price: '₹2.99',
    unit: 'KG',
    rating: 4.0,
    image: require('../../../assets/vegebg.png'),
    description: 'Orange is a vibrant and juicy citrus fruit, known for its refreshing flavor and bright color. With a tangy savory sweetness, it adds a burst of freshness to both sweet and savory dishes. The peel of an orange is often used in cooking and baking to impart a zesty',
    category: {
      id: 1,
      name: 'Fruits'
    },
    farmer: {
      id: 1,
      name: 'John Smith',
      phone: '+91 9876543210'
    }
  };

  // Try to find complete product data from vegetables list if current product is incomplete
  const completeProduct = React.useMemo(() => {
    // Always try to find the complete product from vegetables list first
    const foundProduct = vegetables.find(item => item.id === product.id);
    if (foundProduct) {
      return foundProduct;
    }

    // If not found in vegetables list, check if current product has complete data
    // (sold by a farmer, or by a warehouse `seller`)
    if (product.category && (product.farmer || product.seller)) {
      return product;
    }

    // If current product is incomplete, enhance it with better fallbacks
    return {
      ...product,
      category: product.category || { id: 1, name: 'General' },
      farmer: product.farmer || (product.seller ? null : { id: 1, name: 'Farmer Information Not Available', phone: '' })
    };
  }, [product, vegetables]);

  // Fetch vegetables and wishlist when component mounts
  useEffect(() => {
    dispatch(fetchVegetables());
    dispatch(fetchWishlist());
  }, [dispatch]);

  // Force re-render when vegetables are loaded to update completeProduct
  useEffect(() => {
    if (vegetables.length > 0 && (!product.category || !product.farmer)) {
    }
  }, [vegetables, product]);

  // Unit / price info from the API (price_per_kg, discount_price, unit.step, unit.step_label…)
  const unitInfo = React.useMemo(() => getUnitInfo(completeProduct), [completeProduct]);

  // Reset image index and quantity (to the smallest step, e.g. ½ dozen) when product changes
  useEffect(() => {
    setCurrentImageIndex(0);
    setQuantity(unitInfo.min);
  }, [completeProduct?.id, unitInfo.min]);

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleNotificationPress = () => {
  };

  // Step by the product's sell step (e.g. ½ dozen), within [min, quantity_available]
  const handleQuantityChange = (type) => {
    setQuantity(prev => clampQuantity(prev + (type === 'increase' ? unitInfo.step : -unitInfo.step), unitInfo));
  };
  const canDecrease = quantity > unitInfo.min;
  const canIncrease = !(unitInfo.available > 0) || quantity + unitInfo.step <= unitInfo.available + 1e-9;

  const handleAddToCart = async () => {
    // Check if the product is out of stock
    if (isOutOfStock()) {
      showAlert(
        'Product Unavailable',
        'This product is out of stock. Please check back later.',
        [{ text: 'OK', style: 'default' }]
      );
      return;
    }

    try {
      // Update cart state immediately for badge
      dispatch(addItemToCart({
        vegetable_id: completeProduct.id,
        quantity: quantity,
        vegetable: completeProduct
      }));

      // Show success modal immediately
      setSuccessMessage(`${formatQuantity(quantity, unitInfo)} of ${completeProduct.name} (${getTotalPrice()}) added to cart successfully!`);
      setShowSuccessModal(true);

      // Make API call in background
      dispatch(addToCart({
        vegetable_id: completeProduct.id,
        quantity: quantity
      })).unwrap().then(() => {
      }).catch((error) => {
        console.error('ProductDetailScreen: Add to cart API error:', error);
      });
    } catch (error) {
      // Show error modal
      setErrorMessage(error.message || 'Failed to add item to cart. Please try again.');
      setShowErrorModal(true);
    }
  };

  // Check if product is in wishlist
  const isInWishlist = React.useMemo(() => {
    if (Object.prototype.hasOwnProperty.call(itemStatus || {}, completeProduct.id)) {
      return itemStatus[completeProduct.id];
    }
    return wishlistItems?.some(
      item => item.id === completeProduct.id || item.vegetable_id === completeProduct.id
    ) || false;
  }, [completeProduct.id, itemStatus, wishlistItems]);

  const handleWishlistToggle = async () => {
    try {
      const result = await dispatch(toggleWishlistItem({
        vegetableId: completeProduct.id,
        vegetable: completeProduct
      })).unwrap();

      if (result.wishlisted) {
        setWishlistMessage(`${completeProduct.name} added to wishlist!`);
      } else {
        setWishlistMessage(`${completeProduct.name} removed from wishlist!`);
      }
      setShowWishlistSuccessModal(true);
    } catch (error) {
      console.error('Wishlist toggle error:', error);
      setErrorMessage(error.message || 'Failed to update wishlist. Please try again.');
      setShowErrorModal(true);
    }
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
  };

  const handleWishlistSuccessModalClose = () => {
    setShowWishlistSuccessModal(false);
  };

  const handleErrorModalClose = () => {
    setShowErrorModal(false);
  };

  const handleViewCart = () => {
    setShowSuccessModal(false);
    navigation.navigate('App', { screen: 'CartTab' });
  };

  const handleViewWishlist = () => {
    setShowWishlistSuccessModal(false);
    navigation.navigate('Wishlist');
  };

  const RelatedProducts = () => {
    const relatedItems = vegetables
      .filter(item =>
        item.id !== completeProduct.id &&
        (item.category?.id === completeProduct.category?.id ||
          item.category?.name?.toLowerCase() === completeProduct.category?.name?.toLowerCase())
      )
      .slice(0, 8);

    const handleRelatedProductPress = (item) => {
      navigation.navigate('ProductDetail', { product: item });
    };

    const handleRelatedAddToCart = async (item) => {
      // Check if the product is out of stock
      const quantityAvailable = item?.quantity_available;
      const isOutOfStock = (
        quantityAvailable === 0 ||
        quantityAvailable === null ||
        quantityAvailable === undefined ||
        String(quantityAvailable) === '0'
      );

      if (isOutOfStock) {
        showAlert(
          'Product Unavailable',
          'This product is out of stock. Please check back later.',
          [{ text: 'OK', style: 'default' }]
        );
        return;
      }

      try {
        // Smallest sell step for this product (e.g. ½ dozen), not always 1 unit
        const addQty = getUnitInfo(item).min;
        dispatch(addItemToCart({
          vegetable_id: item.id,
          quantity: addQty,
          vegetable: item
        }));

        // Show success modal immediately
        setSuccessMessage(`${item.name} added to cart successfully!`);
        setShowSuccessModal(true);

        // Make API call in background
        dispatch(addToCart({
          vegetable_id: item.id,
          quantity: addQty
        })).unwrap().then(() => {
        }).catch((error) => {
          console.error('Related product add to cart API error:', error);
        });
      } catch (error) {
        console.error('Related product add to cart error:', error);
        setErrorMessage(error.message || 'Failed to add item to cart. Please try again.');
        setShowErrorModal(true);
      }
    };

    // Always show the related products section, even if empty
    return (
      <View style={styles.relatedSection}>
        <Text style={styles.relatedTitle}>Related Products</Text>
        {relatedItems.length === 0 ? (
          <View style={styles.noRelatedProducts}>
            <Text style={styles.noRelatedText}>No related products found</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {relatedItems.map((item) => (
              <ProductCard
                key={item.id}
                item={item}
                onPress={() => handleRelatedProductPress(item)}
                onAddToCart={handleRelatedAddToCart}
                showWishlist={true}
                size="medium"
                navigation={navigation}
              />
            ))}
          </ScrollView>
        )}
      </View>
    );
  };

  // Helper function to get product images
  const getProductImages = () => {
    if (completeProduct?.images && completeProduct.images.length > 0) {
      // Main image first; encode file names (they contain spaces)
      return [...completeProduct.images]
        .sort((a, b) => (b.is_main ? 1 : 0) - (a.is_main ? 1 : 0))
        .map(img => ({ uri: encodeURI(`${IMAGE_BASE_URL}${img.image_path}`) }));
    }
    return [completeProduct.image || require('../../../assets/vegebg.png')];
  };

  // Helper function to get current product image
  const getProductImage = () => {
    const images = getProductImages();
    return images[currentImageIndex] || images[0];
  };

  // Handle image press to change current image
  const handleImagePress = (index) => {
    setCurrentImageIndex(index);
  };

  // Helper function to get product price
  // Total = selling price per unit (discount_price, else price_per_kg) × quantity in units
  const getTotalPrice = () => formatMoney(unitInfo.price * quantity);

  // Helper function to get product unit
  const getProductUnit = () => {
    return completeProduct?.unit_type || completeProduct?.unit || 'kg';
  };

  // Helper function to get product description
  const getProductDescription = () => {
    return completeProduct?.description || 'No description available for this product.';
  };

  const isOutOfStock = () => {
    const quantityAvailable = completeProduct?.quantity_available;
    return (
      quantityAvailable === 0 ||
      quantityAvailable === null ||
      quantityAvailable === undefined ||
      String(quantityAvailable) === '0'
    );
  };

  const handlePhonePress = () => {
    if (completeProduct?.farmer?.phone) {
      const phoneNumber = `tel:${completeProduct.farmer.phone}`;
      Linking.canOpenURL(phoneNumber)
        .then((supported) => {
          if (supported) {
            return Linking.openURL(phoneNumber);
          } else {
            showAlert('Error', 'Phone dialer not available on this device');
          }
        })
        .catch((err) => {
          console.error('Error opening phone dialer:', err);
          showAlert('Error', 'Failed to open phone dialer');
        });
    }
  };

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Details"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
        backgroundColor={COLORS.customerHeader}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {vegetablesLoading ? (
          <>
            {/* Skeleton loader for product image */}
            <View style={styles.imageSection}>
              <SkeletonLoader type="banner" width="100%" height={p(250)} borderRadius={p(20)} />
            </View>

            {/* Skeleton loader for product information */}
            <View style={styles.productCard}>
              {/* Product Name Skeleton */}
              <SkeletonLoader type="text" width="80%" height={p(24)} style={styles.skeletonProductName} />

              {/* Star Rating Skeleton */}
              <View style={styles.skeletonStarRating}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <SkeletonLoader key={star} type="category" width={p(16)} height={p(16)} borderRadius={p(8)} />
                ))}
              </View>

              {/* Price and Quantity Skeleton */}
              <View style={styles.priceQuantityRow}>
                <SkeletonLoader type="text" width="40%" height={p(20)} />
                <View style={styles.quantitySelector}>
                  <SkeletonLoader type="category" width={p(40)} height={p(40)} borderRadius={p(20)} />
                  <SkeletonLoader type="text" width={p(60)} height={p(16)} style={styles.skeletonQuantityText} />
                  <SkeletonLoader type="category" width={p(40)} height={p(40)} borderRadius={p(20)} />
                </View>
              </View>

              {/* Product Details Skeleton */}
              <View style={styles.detailsSection}>
                <SkeletonLoader type="text" width="50%" height={p(20)} style={styles.skeletonDetailsTitle} />
                <SkeletonLoader type="text" width="100%" height={p(16)} style={styles.skeletonDetailsText} />
                <SkeletonLoader type="text" width="90%" height={p(16)} style={styles.skeletonDetailsText} />
                <SkeletonLoader type="text" width="70%" height={p(16)} style={styles.skeletonDetailsText} />
              </View>

              {/* Farmer Information Skeleton */}
              <View style={styles.farmerSection}>
                <SkeletonLoader type="text" width="60%" height={p(20)} style={styles.skeletonFarmerTitle} />
                <View style={styles.skeletonFarmerInfo}>
                  <SkeletonLoader type="category" width={p(16)} height={p(16)} borderRadius={p(8)} />
                  <SkeletonLoader type="text" width="50%" height={p(16)} style={styles.skeletonFarmerName} />
                  <SkeletonLoader type="category" width={p(14)} height={p(14)} borderRadius={p(7)} />
                </View>
                <View style={styles.skeletonFarmerInfo}>
                  <SkeletonLoader type="category" width={p(16)} height={p(16)} borderRadius={p(8)} />
                  <SkeletonLoader type="text" width="40%" height={p(16)} />
                </View>
              </View>

              {/* Related Products Skeleton */}
              <View style={styles.relatedSection}>
                <SkeletonLoader type="text" width="50%" height={p(20)} style={styles.skeletonRelatedTitle} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {[1, 2, 3, 4].map((item) => (
                    <View key={item} style={styles.skeletonRelatedProduct}>
                      <SkeletonLoader type="card" width={p(160)} height={p(120)} style={styles.skeletonRelatedImage} />
                      <SkeletonLoader type="text" width="80%" height={p(16)} style={styles.skeletonRelatedName} />
                      <SkeletonLoader type="text" width="60%" height={p(12)} style={styles.skeletonRelatedRating} />
                      <SkeletonLoader type="text" width="70%" height={p(16)} style={styles.skeletonRelatedPrice} />
                    </View>
                  ))}
                </ScrollView>
              </View>
            </View>
          </>
        ) : (
          <>
            {/* Product Image Section */}
            <View style={styles.imageSection}>
              <View style={styles.mainImageContainer}>
                <Image source={getProductImage()} style={styles.productImage} />
                {/* Top Row: Wishlist (left) and Image Counter (right) */}
                <View style={styles.topRowContainer}>
                  {/* Wishlist Heart Icon - Top Left */}
                  <TouchableOpacity
                    style={styles.wishlistButton}
                    onPress={handleWishlistToggle}
                    disabled={wishlistLoading || toggleLoading}
                  >
                    <Icon
                      name={isInWishlist ? "heart" : "heart-o"}
                      size={18}
                      color={isInWishlist ? "#dc3545" : "#fff"}
                    />
                  </TouchableOpacity>
                  {/* Image Counter - Top Right */}
                  {getProductImages().length > 1 && (
                    <View style={styles.imageCounter}>
                      <Text style={styles.imageCounterText}>
                        {currentImageIndex + 1} / {getProductImages().length}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              
              {/* Thumbnail Images */}
              {getProductImages().length > 1 && (
                <ScrollView 
                  horizontal 
                  showsHorizontalScrollIndicator={false}
                  style={styles.thumbnailContainer}
                  contentContainerStyle={styles.thumbnailContent}
                >
                  {getProductImages().map((image, index) => (
                    <TouchableOpacity
                      key={image.uri || index}
                      style={[
                        styles.thumbnail,
                        index === currentImageIndex && styles.activeThumbnail
                      ]}
                      onPress={() => handleImagePress(index)}
                      activeOpacity={0.7}
                    >
                      <Image
                        source={image}
                        style={styles.thumbnailImage}
                        resizeMode="cover"
                      />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* Product Information Card */}
            <View style={styles.productCard}>
              <Text style={styles.productName}>{completeProduct?.name || 'Unknown Product'}</Text>
              {completeProduct?.seller?.name ? (
                <Text style={styles.soldBy}>
                  Sold by <Text style={styles.soldByName}>{completeProduct.seller.name}</Text>
                  {completeProduct.seller.location ? ` · ${completeProduct.seller.location}` : ''}
                </Text>
              ) : null}

              {/* Price box: price per sell step, MRP, unit note, stock, quantity */}
              <View style={styles.priceBox}>
                <View style={styles.priceTopRow}>
                  <View style={styles.priceRow}>
                    {unitInfo.stepMrp ? <Text style={styles.mrpText}>{formatMoney(unitInfo.stepMrp)}</Text> : null}
                    <Text style={styles.stepPrice}>{formatMoney(unitInfo.stepPrice)}</Text>
                  </View>
                  {unitInfo.savePerUnit > 0 && (
                    <View style={styles.saveBadge}>
                      <Text style={styles.saveBadgeText}>Save {formatMoney(unitInfo.savePerUnit)} / {unitInfo.label}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.perText}>
                  per {unitInfo.stepLabel}
                  {unitInfo.step !== 1 ? ` (${formatMoney(unitInfo.price)} / ${unitInfo.label})` : ''}
                </Text>
                {unitInfo.note ? <Text style={styles.unitNote}>{unitInfo.note}</Text> : null}
                <Text style={styles.taxNote}>(Inclusive of all taxes)</Text>

                <View style={styles.stockRow}>
                  <Icon name={isOutOfStock() ? 'times' : 'check'} size={12} color={isOutOfStock() ? COLORS.red : COLORS.green} />
                  <Text style={[styles.stockText, isOutOfStock() && styles.stockTextOut]}>
                    {isOutOfStock()
                      ? 'Out of stock'
                      : `In stock — ${formatAmount(unitInfo.available)} ${unitInfo.label} available`}
                  </Text>
                </View>

                <View style={styles.priceDivider} />

                <View style={styles.qtyRow}>
                  <Text style={styles.qtyLabel}>Quantity</Text>
                  <View style={styles.quantitySelector}>
                    <TouchableOpacity
                      style={[styles.quantityButton, !canDecrease && styles.quantityButtonDisabled]}
                      onPress={() => handleQuantityChange('decrease')}
                      disabled={!canDecrease}
                    >
                      <Icon name="minus" size={14} color="#666" />
                    </TouchableOpacity>
                    <Text style={styles.quantityText} numberOfLines={1}>{formatQuantity(quantity, unitInfo)}</Text>
                    <TouchableOpacity
                      style={[styles.quantityButton, !canIncrease && styles.quantityButtonDisabled]}
                      onPress={() => handleQuantityChange('increase')}
                      disabled={!canIncrease}
                    >
                      <Icon name="plus" size={14} color={COLORS.green} />
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.qtyTotal}>{getTotalPrice()}</Text>
                </View>
              </View>

              {/* Product Details */}
              <View style={styles.detailsSection}>
                <Text style={styles.detailsTitle}>Product Details</Text>
                <Text style={styles.detailsText}>
                  {getProductDescription()}
                </Text>
                {completeProduct?.shelf_life ? (
                  <Text style={styles.metaLine}>
                    <Text style={styles.metaLabel}>Shelf life: </Text>{completeProduct.shelf_life}
                  </Text>
                ) : null}
                {completeProduct?.storage_tips ? (
                  <Text style={styles.metaLine}>
                    <Text style={styles.metaLabel}>Storage: </Text>{completeProduct.storage_tips}
                  </Text>
                ) : null}
              </View>

              {/* Seller: a farmer, or a warehouse (farmer is null → show the seller from the API) */}
              <View style={styles.farmerSection}>
                <Text style={styles.farmerTitle}>
                  {!completeProduct?.farmer && completeProduct?.seller ? 'Seller Information' : 'Farmer Information'}
                </Text>
                {!completeProduct?.farmer && completeProduct?.seller ? (
                  <>
                    <View style={styles.farmerInfo}>
                      <Icon name="building" size={15} color={COLORS.green} style={styles.farmerIcon} />
                      <Text style={styles.farmerName}>{completeProduct.seller.name}</Text>
                    </View>
                    {completeProduct.warehouse?.address_line || completeProduct.seller.location ? (
                      <View style={styles.farmerInfo}>
                        <Icon name="map-marker" size={16} color={COLORS.green} style={styles.farmerIcon} />
                        <Text style={styles.sellerAddress}>
                          {completeProduct.warehouse?.address_line || completeProduct.seller.location}
                        </Text>
                      </View>
                    ) : null}
                  </>
                ) : completeProduct?.farmer ? (
                  <>
                    <TouchableOpacity
                      style={styles.farmerInfo}
                      onPress={() => navigation.navigate('FarmerProfile', {
                        farmerId: completeProduct.farmer.id,
                        farmerName: completeProduct.farmer.name
                      })}
                    >
                      <Icon name="user" size={16} color={COLORS.green} style={styles.farmerIcon} />
                      <Text style={styles.farmerName}>{completeProduct.farmer.name}</Text>
                      <Icon name="chevron-right" size={14} color={COLORS.green} style={styles.farmerChevron} />
                    </TouchableOpacity>
                    {completeProduct.farmer.phone && (
                      <View style={styles.farmerInfo}>
                        <Icon name="phone" size={16} color={COLORS.green} style={styles.farmerIcon} />
                        <TouchableOpacity onPress={handlePhonePress}>
                          <Text style={styles.farmerPhone}>{completeProduct.farmer.phone}</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </>
                ) : (
                  <View style={styles.noFarmerInfo}>
                    <Icon name="user" size={16} color="#999" style={styles.farmerIcon} />
                    <Text style={styles.noFarmerText}>
                      {completeProduct.farmer?.name === 'Farmer Information Not Available'
                        ? 'Farmer information not available'
                        : 'Loading farmer information...'}
                    </Text>
                  </View>
                )}
              </View>

              {/* Related Products */}
              <RelatedProducts />
            </View>
          </>
        )}
      </ScrollView>

      {/* Bottom Fixed Bar */}
      <View style={styles.bottomBar}>
        <View style={styles.totalSection}>
          <Text style={styles.totalLabel}>Total Price</Text>
          <Text style={styles.totalPrice}>{getTotalPrice()}</Text>
        </View>
        <TouchableOpacity
          style={[styles.addToCartButton, (addLoading || isOutOfStock()) && styles.addToCartButtonDisabled]}
          onPress={handleAddToCart}
          disabled={addLoading || isOutOfStock()}
        >
          {addLoading ? (
            <SkeletonLoader type="text" width={p(80)} height={p(16)} borderRadius={p(8)} />
          ) : (
            <Text style={styles.addToCartText}>
              {isOutOfStock() ? 'Out of Stock' : 'Add to Cart'}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        title="Added to Cart!"
        message={successMessage}
        buttonText="OK"
        onButtonPress={handleSuccessModalClose}
        showSecondaryButton={true}
        secondaryButtonText="View Cart"
        onSecondaryButtonPress={handleViewCart}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={handleErrorModalClose}
        title="Add to Cart Failed"
        message={errorMessage}
        buttonText="OK"
        onButtonPress={handleErrorModalClose}
        showRetry={true}
        onRetry={handleAddToCart}
      />

      {/* Wishlist Success Modal */}
      <SuccessModal
        visible={showWishlistSuccessModal}
        onClose={handleWishlistSuccessModalClose}
        title="Wishlist Updated!"
        message={wishlistMessage}
        buttonText="OK"
        onButtonPress={handleWishlistSuccessModalClose}
        showSecondaryButton={true}
        secondaryButtonText="View Wishlist"
        onSecondaryButtonPress={handleViewWishlist}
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
  },
  // Product Image Section
  imageSection: {
    backgroundColor: COLORS.bg,
    padding: p(16),
    paddingBottom: p(26),
    marginBottom: p(0),
    position: 'relative',
  },
  mainImageContainer: {
    position: 'relative',
    marginBottom: p(12),
  },
  productImage: {
    width: '100%',
    height: p(250),
    borderRadius: p(8),
    resizeMode: 'cover',
  },
  topRowContainer: {
    position: 'absolute',
    top: p(10),
    left: p(10),
    right: p(10),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wishlistButton: {
    width: p(32),
    height: p(32),
    borderRadius: p(16),
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  imageCounter: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: p(8),
    paddingVertical: p(4),
    borderRadius: p(12),
  },
  imageCounterText: {
    color: '#fff',
    fontSize: fontSizes.xs,
    fontFamily: 'Poppins-SemiBold',
  },
  thumbnailContainer: {
    marginTop: p(6),
    height: p(60),
  },
  thumbnailContent: {
    paddingHorizontal: p(6),
    paddingVertical: p(5),
    minWidth: '100%',
  },
  thumbnail: {
    marginRight: p(10),
    borderRadius: p(6),
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  activeThumbnail: {
    borderWidth: 2,
    borderColor: COLORS.green,
  },
  thumbnailImage: {
    width: p(50),
    height: p(50),
    borderRadius: p(6),
    backgroundColor: COLORS.bg,
  },

  // Product Information Card
  productCard: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: p(18),
    borderTopRightRadius: p(18),
    padding: p(16),
    marginTop: p(-16),
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  productName: {
    fontSize: p(20),
    color: COLORS.text,
    marginBottom: p(8),
    fontFamily: 'Poppins-Bold',
  },
  starRating: {
    flexDirection: 'row',
    marginBottom: p(12),
    gap: p(3),
  },

  // Price and Quantity Row
  priceQuantityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: p(16),
  },
  productPrice: {
    fontSize: p(18),
    color: COLORS.green,
    fontFamily: 'Poppins-Bold',
  },
  soldBy: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: -p(4), marginBottom: p(12) },
  soldByName: { fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  priceBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(14),
    padding: p(12),
    marginBottom: p(16),
    backgroundColor: COLORS.white,
  },
  priceTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: p(8) },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: p(8) },
  mrpText: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textLight, textDecorationLine: 'line-through' },
  stepPrice: { fontSize: p(22), lineHeight: p(28), fontFamily: 'Poppins-Bold', color: COLORS.text },
  saveBadge: { backgroundColor: COLORS.red, borderRadius: p(12), paddingHorizontal: p(9), paddingVertical: p(3) },
  saveBadgeText: { fontSize: p(10.5), lineHeight: p(15), fontFamily: 'Poppins-SemiBold', color: COLORS.white },
  perText: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.text, marginTop: p(2) },
  unitNote: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.text },
  taxNote: { fontSize: p(10.5), lineHeight: p(15), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(2) },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: p(6), marginTop: p(10) },
  stockText: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  stockTextOut: { color: COLORS.red },
  priceDivider: { height: 1, backgroundColor: COLORS.border, marginVertical: p(10) },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  qtyLabel: { fontSize: p(12.5), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  qtyTotal: { flex: 1, textAlign: 'right', fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  quantityButtonDisabled: { opacity: 0.4 },
  metaLine: { fontSize: p(12), lineHeight: p(18), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(6) },
  metaLabel: { fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  sellerAddress: { flex: 1, fontSize: p(12.5), lineHeight: p(18), fontFamily: 'Poppins-Regular', color: COLORS.text },
  quantitySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.greenLight,
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: '#D6EEDB',
    paddingHorizontal: p(6),
    paddingVertical: p(4),
  },
  quantityButton: {
    width: p(30),
    height: p(30),
    borderRadius: p(8),
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  quantityText: {
    fontSize: p(13),
    color: COLORS.text,
    marginHorizontal: p(12),
    fontFamily: 'Poppins-Bold',
  },

  // Product Details Section
  detailsSection: {
    marginBottom: p(18),
  },
  detailsTitle: {
    fontSize: p(15),
    color: COLORS.text,
    marginBottom: p(6),
    fontFamily: 'Poppins-Bold',
  },
  detailsText: {
    fontSize: p(13),
    color: COLORS.textMuted,
    lineHeight: p(20),
    fontFamily: 'Poppins-Regular',
  },
  readMoreText: {
    color: COLORS.green,
    fontFamily: 'Poppins-SemiBold',
  },

  // Farmer Section
  farmerSection: {
    marginBottom: p(20),
    backgroundColor: COLORS.bg,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(14),
  },
  farmerTitle: {
    fontSize: p(15),
    color: COLORS.text,
    marginBottom: p(8),
    fontFamily: 'Poppins-Bold',
  },
  farmerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: p(6),
  },
  farmerIcon: {
    marginRight: p(8),
  },
  farmerName: {
    fontSize: p(13),
    color: COLORS.green,
    fontFamily: 'Poppins-Bold',
    flex: 1,
  },
  farmerChevron: {
    marginLeft: p(8),
  },
  farmerPhone: {
    fontSize: p(13),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
  },
  noFarmerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: p(6),
  },
  noFarmerText: {
    fontSize: p(13),
    color: COLORS.textLight,
    fontFamily: 'Poppins-Regular',
    fontStyle: 'italic',
  },

  // Related Products Section
  relatedSection: {
    marginBottom: p(16),
  },
  relatedTitle: {
    fontSize: p(15),
    color: COLORS.text,
    marginBottom: p(12),
    fontFamily: 'Poppins-Bold',
  },
  noRelatedProducts: {
    padding: p(20),
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
  },
  noRelatedText: {
    fontSize: p(13),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
    fontStyle: 'italic',
  },

  // Bottom Fixed Bar
  bottomBar: {
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: p(16),
    paddingVertical: p(12),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginBottom: Platform.OS === 'android' ? 44 : 0,
  },
  totalSection: {
    flex: 1,
  },
  totalLabel: {
    fontSize: p(11),
    color: COLORS.textMuted,
    marginBottom: p(2),
    fontFamily: 'Poppins-Regular',
  },
  totalPrice: {
    fontSize: p(18),
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
  },
  addToCartButton: {
    backgroundColor: COLORS.green,
    paddingHorizontal: p(24),
    paddingVertical: p(11),
    borderRadius: p(10),
  },
  addToCartButtonDisabled: {
    backgroundColor: COLORS.textLight,
    opacity: 0.6
  },
  addToCartText: {
    color: COLORS.white,
    fontSize: p(14),
    fontFamily: 'Poppins-Bold',
  },

  // Skeleton Loader Styles
  skeletonProductName: {
    marginBottom: p(8),
  },
  skeletonStarRating: {
    flexDirection: 'row',
    marginBottom: p(12),
    gap: p(3),
  },
  skeletonQuantityText: {
    marginHorizontal: p(12),
  },
  skeletonDetailsTitle: {
    marginBottom: p(8),
  },
  skeletonDetailsText: {
    marginBottom: p(6),
  },
  skeletonFarmerTitle: {
    marginBottom: p(8),
  },
  skeletonFarmerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: p(6),
  },
  skeletonFarmerName: {
    marginLeft: p(8),
    flex: 1,
  },
  skeletonRelatedTitle: {
    marginBottom: p(12),
  },
  skeletonRelatedProduct: {
    marginRight: p(12),
    width: p(160),
  },
  skeletonRelatedImage: {
    marginBottom: p(8),
  },
  skeletonRelatedName: {
    marginBottom: p(4),
  },
  skeletonRelatedRating: {
    marginBottom: p(4),
  },
  skeletonRelatedPrice: {
    marginTop: p(4),
  },
  outOfStockText: {
    color: '#f44336',
    fontFamily: 'Poppins-Bold',
    marginTop: 8,
  },
  inStockText: {
    color: '#4caf50',
    fontFamily: 'Poppins-Bold',
    marginTop: 8,
  },
  stockStatusText: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    marginTop: 8,
  }
});

export default ProductDetailScreen;
