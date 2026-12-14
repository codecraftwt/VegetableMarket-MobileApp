import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Platform
} from 'react-native';
import SkeletonLoader from '../../../components/SkeletonLoader';
import CustomerHeader from '../../../components/CustomerHeader';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import ProductCard from '../../../components/ProductCard';
import { useDispatch, useSelector } from 'react-redux';
import { fetchVegetables } from '../../../redux/slices/vegetablesSlice';
import { addToCart } from '../../../redux/slices/cartSlice';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import { getUnitInfo } from '../../../utils/unitPricing';

const CategoryProductsScreen = ({ navigation, route }) => {
  const { category } = route.params;
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const dispatch = useDispatch();
  const { vegetables, loading } = useSelector(state => state.vegetables);
  // const { addLoading } = useSelector(state => state.cart);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch vegetables when component mounts
  useEffect(() => {
    dispatch(fetchVegetables());
  }, [dispatch]);

  // Filter products by category and search query
  const filteredProducts = (() => {
    let products = vegetables;
    
    // Filter by category if not "all"
    if (category.id !== 'all') {
      products = products.filter(product => 
        product.category?.id === category.id || 
        product.category?.name?.toLowerCase() === category.name?.toLowerCase()
      );
    }
    
    // Filter by search query
    if (searchQuery.trim()) {
      products = products.filter(product => 
        product.name?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    return products;
  })();

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleProductPress = (item) => {
    navigation.navigate('ProductDetail', { product: item });
  };

  const handleAddToCart = async (item) => {
    try {
      await dispatch(addToCart({ 
        vegetable_id: item.id, 
        quantity: getUnitInfo(item).min 
      })).unwrap();
      
      // Show success modal
      setSuccessMessage(`${item.name} added to cart successfully!`);
      setShowSuccessModal(true);
    } catch (error) {
      // Show error modal
      setErrorMessage(error.message || 'Failed to add item to cart. Please try again.');
      setShowErrorModal(true);
    }
  };

  const handleSearch = (text) => {
    setSearchQuery(text);
  };

  const clearSearch = () => {
    setSearchQuery('');
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
  };

  const handleErrorModalClose = () => {
    setShowErrorModal(false);
  };

  const handleViewCart = () => {
    setShowSuccessModal(false);
    navigation.navigate('App', { screen: 'CartTab' });
  };

  return (
    <View style={styles.container}>
      <CustomerHeader 
        title={category.name}
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={true}
        navigation={navigation}
        backgroundColor={COLORS.customerHeader}
      />
      
      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Icon name="search" size={p(16)} color={COLORS.textMuted} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder={`Search in ${category.name}...`}
              placeholderTextColor={COLORS.textLight}
              onChangeText={handleSearch}
              value={searchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={clearSearch} style={styles.clearButton}>
                <Icon name="times-circle" size={p(18)} color={COLORS.textLight} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Products Grid */}
        <View style={styles.productsSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {searchQuery.trim() 
                ? `Search Results (${filteredProducts.length})` 
                : (category.id === 'all' ? 'All Products' : `${category.name} Products`)
              }
            </Text>
            <TouchableOpacity 
              style={styles.filterButton}
              onPress={() => navigation.navigate('Filter')}
              activeOpacity={0.7}
            >
              <Icon name="filter" size={p(18)} color={COLORS.green} />
            </TouchableOpacity>
          </View>
          
          {loading ? (
            <View style={styles.skeletonContainer}>
              {/* Skeleton loader for products grid */}
              <View style={styles.productsGrid}>
                {[1, 2, 3, 4, 5, 6].map((item) => (
                  <View key={item} style={styles.productCardWrapper}>
                    <View style={styles.skeletonProductCard}>
                      <SkeletonLoader type="card" width="100%" height={p(120)} style={styles.skeletonProductImage} />
                      <SkeletonLoader type="text" width="80%" height={p(16)} style={styles.skeletonProductName} />
                      <SkeletonLoader type="text" width="60%" height={p(12)} style={styles.skeletonProductRating} />
                      <SkeletonLoader type="text" width="70%" height={p(16)} style={styles.skeletonProductPrice} />
                      <SkeletonLoader type="category" width="100%" height={p(35)} borderRadius={p(17.5)} style={styles.skeletonAddButton} />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ) : filteredProducts.length > 0 ? (
            <View style={styles.productsGrid}>
              {filteredProducts.map(item => (
                <View key={item.id} style={styles.productCardWrapper}>
                  <ProductCard
                    item={item}
                    onPress={() => handleProductPress(item)}
                    onAddToCart={handleAddToCart}
                    size="medium"
                    navigation={navigation}
                  />
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconCircle}>
                <Icon name="shopping-bag" size={p(36)} color={COLORS.green} />
              </View>
              <Text style={styles.emptyStateTitle}>No Products Found</Text>
              <Text style={styles.emptyStateSubtitle}>
                {searchQuery.trim() 
                  ? 'No products match your search criteria'
                  : 'No products available in this category at the moment'
                }
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        title="Added to Cart!"
        message={successMessage}
        buttonText="Ok"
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
        onRetry={() => setShowErrorModal(false)}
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
    paddingBottom: p(20),
  },

  // Search Bar
  searchContainer: {
    marginTop: p(14),
    marginBottom: p(14),
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: p(10),
    paddingHorizontal: p(12),
    height: p(44),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchIcon: {
    marginRight: p(10),
  },
  searchInput: {
    flex: 1,
    fontSize: p(13),
    color: COLORS.text,
    fontFamily: 'Poppins-Regular',
    paddingVertical: 0,
  },
  clearButton: {
    padding: p(4),
    marginLeft: p(6),
  },

  // Products Section
  productsSection: {
    marginBottom: p(16),
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: p(12),
  },
  sectionTitle: {
    fontSize: p(16),
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    flex: 1,
  },
  filterButton: {
    padding: p(8),
    backgroundColor: COLORS.greenLight,
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: '#D6EEDB',
    marginLeft: p(12),
  },
  productsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  productCardWrapper: {
    width: p(162),
    marginBottom: p(8),
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: p(48),
  },
  emptyIconCircle: {
    width: p(84),
    height: p(84),
    borderRadius: p(42),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateTitle: {
    fontSize: p(17),
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    marginTop: p(16),
    marginBottom: p(4),
  },
  emptyStateSubtitle: {
    fontSize: p(12),
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: p(18),
    fontFamily: 'Poppins-Regular',
  },
  // Skeleton Loader Styles
  skeletonContainer: {
    marginBottom: p(16),
  },
  skeletonProductCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    padding: p(10),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skeletonProductImage: {
    marginBottom: p(12),
  },
  skeletonProductName: {
    marginBottom: p(2),
  },
  skeletonProductRating: {
    marginBottom: p(2),
  },
  skeletonProductPrice: {
    marginBottom: p(8),
  },
  skeletonAddButton: {
    marginTop: p(4),
  },
});

export default CategoryProductsScreen;
