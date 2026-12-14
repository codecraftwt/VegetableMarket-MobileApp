import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import SkeletonLoader from '../../../components/SkeletonLoader';
import BlinkitHeader from '../../../components/BlinkitHeader';
import Icon from 'react-native-vector-icons/FontAwesome';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import ProductCard from '../../../components/ProductCard';
import CategoryItem from '../../../components/CategoryItem';
import { useDispatch, useSelector } from 'react-redux';
import { fetchVegetables, fetchVegetableCategories } from '../../../redux/slices/vegetablesSlice';
import { addToCart, fetchCart, addItemToCart } from '../../../redux/slices/cartSlice';
import { fetchWishlist, loadGuestWishlist } from '../../../redux/slices/wishlistSlice';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import { useFocusEffect } from '@react-navigation/native';
import { getUnitInfo } from '../../../utils/unitPricing';

const BucketScreen = ({ navigation, route }) => {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const dispatch = useDispatch();
  const { vegetables, categories, loading, categoriesLoading } = useSelector(state => state.vegetables);
  const { isLoggedIn } = useSelector(state => state.auth);
  // const { addLoading } = useSelector(state => state.cart);
  const wishlistState = useSelector(state => state.wishlist);

  // Fetch data when component mounts
  useEffect(() => {
    dispatch(fetchVegetables());
    dispatch(fetchVegetableCategories());
    dispatch(fetchCart());
  }, [dispatch]);

  // Handle route parameters for search
  useEffect(() => {
    if (route?.params) {
      if (route.params.searchQuery) {
        setTimeout(() => {
          setSearchQuery(route.params.searchQuery);
        }, 50);
      }
      if (route.params.selectedCategory) {
        setTimeout(() => {
          setSelectedCategory(route.params.selectedCategory);
        }, 50);
      }
    }
  }, [route?.params]);

  // Reset selected category to 'all' when screen comes into focus (but preserve search query)
  useFocusEffect(
    React.useCallback(() => {
      // Always clear search state when screen comes into focus
      setSelectedCategory('all');
      setSearchQuery('');
      
      // Refresh wishlist state to ensure UI is up to date
      if (isLoggedIn) {
        dispatch(fetchWishlist());
      } else {
        dispatch(loadGuestWishlist());
      }
    }, [dispatch]) // Remove wishlistState.loading from dependencies to prevent infinite loop
  );

  // Cleanup effect when component unmounts
  useEffect(() => {
    return () => {
      setSearchQuery('');
      setSelectedCategory('all');
    };
  }, []);

  const handleNotificationPress = () => {
    console.log('Bucket notification pressed');
  };

  const handleAddToCart = async (item) => {
    try {      
      // Update cart state immediately for badge
      dispatch(addItemToCart({
        vegetable_id: item.id,
        quantity: getUnitInfo(item).min,
        vegetable: item
      }));

      // Show success modal immediately
      setSuccessMessage(`${item.name} added to cart successfully!`);
      setShowSuccessModal(true);

      // Make API call in background
      dispatch(addToCart({ 
        vegetable_id: item.id, 
        quantity: getUnitInfo(item).min 
      })).unwrap().then(() => {
        // Refresh cart data after successful API call
        dispatch(fetchCart());
      }).catch((error) => {
        console.error('BucketScreen: Add to cart API error:', error);
        // Optionally show error modal for API failures
      });
    } catch (error) {
      // Show error modal
      setErrorMessage(error.message || 'Failed to add item to cart. Please try again.');
      setShowErrorModal(true);
    }
  };

  const handleCategoryPress = category => {
    setSelectedCategory(category.id);
    navigation.navigate('CategoryProducts', { category });
  };

  // Filter vegetables by selected category and search query
  const filteredVegetables = vegetables.filter(item => {
    // If there's a search query, show all products that match the search
    if (searchQuery) {
      const matches = item.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category?.name?.toLowerCase().includes(searchQuery.toLowerCase());
      if (matches) {
        console.log('BucketScreen: Product matches search:', item.name, 'for query:', searchQuery);
      }
      return matches;
    }
    
    // If no search query, filter by category
    const categoryMatch = selectedCategory === 'all' || 
      item.category?.id === selectedCategory || 
      item.category?.name?.toLowerCase() === categories.find(c => c.id === selectedCategory)?.name?.toLowerCase();
    
    return categoryMatch;
  });

  const handleProductPress = useCallback((item) => {
    navigation.navigate('ProductDetail', { product: item });
  }, [navigation]);

  const renderCategoriesSection = () => {
    if (categoriesLoading) {
      return (
        <View style={styles.categoriesContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Categories</Text>
          </View>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesScrollContent}
          >
            {[1, 2, 3, 4, 5].map((item) => (
              <SkeletonLoader key={item} type="card" width={p(96)} height={p(42)} style={styles.skeletonChip} />
            ))}
          </ScrollView>
        </View>
      );
    }

    return (
      <View style={styles.categoriesContainer}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Categories</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('App', { screen: 'CategoriesTab', params: { from: 'BucketTab' } })}
            style={styles.allCategoriesButton}
            hitSlop={8}
            activeOpacity={0.7}
          >
            <Text style={styles.allCategoriesText}>All categories</Text>
            <Ionicons name="chevron-forward" size={p(13)} color={COLORS.green} />
          </TouchableOpacity>
        </View>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesScrollContent}
        >
          <CategoryItem
            category={{ id: 'all', name: 'All' }}
            isSelected={selectedCategory === 'all'}
            onPress={() => setSelectedCategory('all')}
          />
          {categories.map(category => (
            <CategoryItem
              key={category.id}
              category={category}
              isSelected={selectedCategory === category.id}
              onPress={() => handleCategoryPress(category)}
            />
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderVegetablesSection = () => {
    if (loading) {
      return (
        <View style={styles.vegetablesContainer}>
          <Text style={styles.sectionTitle}>
            {selectedCategory === 'all'
              ? 'All Products'
              : `${categories.find(c => c.id === selectedCategory)?.name} Products`}
          </Text>
          <View style={styles.vegetablesGrid}>
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <View key={item} style={styles.productCardWrapper}>
                <View style={styles.skeletonCard}>
                  <SkeletonLoader type="card" width="100%" height={p(120)} style={styles.skeletonImage} />
                  <SkeletonLoader type="text" width="80%" height={p(16)} style={styles.skeletonTitle} />
                  <SkeletonLoader type="text" width="60%" height={p(12)} style={styles.skeletonRating} />
                  <SkeletonLoader type="text" width="70%" height={p(16)} style={styles.skeletonPrice} />
                </View>
              </View>
            ))}
          </View>
        </View>
      );
    }

    return (
      <View style={styles.vegetablesContainer}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {searchQuery 
              ? `Search Results for "${searchQuery}" (${filteredVegetables.length})`
              : selectedCategory === 'all'
                ? 'All Products'
                : `${categories.find(c => c.id === selectedCategory)?.name} Products`}
          </Text>
          <TouchableOpacity 
            style={styles.filterButton}
            onPress={() => navigation.navigate('Filter')}
            activeOpacity={0.7}
          >
            <Icon name="filter" size={p(18)} color={COLORS.green} />
          </TouchableOpacity>
        </View>
        {filteredVegetables.length > 0 ? (
          <ScrollView 
            style={styles.productsScrollView}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.productsScrollContent}
          >
            <View style={styles.vegetablesGrid}>
              {filteredVegetables.map(item => (
                <View key={item.id} style={styles.productCardWrapper}>
                  <ProductCard
                    item={item}
                    onPress={() => handleProductPress(item)}
                    onAddToCart={handleAddToCart}
                    showWishlist={true}
                    size="medium"
                    navigation={navigation}
                    isHighlighted={searchQuery && (
                      item.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      item.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      item.category?.name?.toLowerCase().includes(searchQuery.toLowerCase())
                    )}
                  />
                </View>
              ))}
            </View>
          </ScrollView>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Icon name="shopping-bag" size={p(36)} color={COLORS.green} />
            </View>
            <Text style={styles.emptyStateTitle}>
              {searchQuery ? 'Product Not Available' : 'No Products Found'}
            </Text>
            <Text style={styles.emptyStateSubtitle}>
              {searchQuery 
                ? `"${searchQuery}" is not available. Try searching for a different product.`
                : 'No products available in this category at the moment'
              }
            </Text>
          </View>
        )}
      </View>
    );
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
  };

  const handleErrorModalClose = () => {
    setShowErrorModal(false);
  };

  const handleViewCart = () => {
    setShowSuccessModal(false);
    // Navigate to App (BottomTabNavigator) and then to CartTab
    navigation.navigate('App', { screen: 'CartTab' });
  };

  return (
    <View style={styles.container}>
      <BlinkitHeader navigation={navigation} />

      <View style={styles.content}>
        {!searchQuery && renderCategoriesSection()}
        {renderVegetablesSection()}
      </View>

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

  // Categories Styles
  categoriesContainer: {
    marginTop: p(14),
  },
  categoriesScrollContent: {
    gap: p(10),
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
  allCategoriesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(2),
    paddingVertical: p(5),
    paddingLeft: p(12),
    paddingRight: p(8),
    borderRadius: p(16),
    backgroundColor: COLORS.greenLight,
  },
  allCategoriesText: {
    fontSize: p(12),
    color: COLORS.green,
    fontFamily: 'Poppins-SemiBold',
  },
  filterButton: {
    padding: p(8),
    backgroundColor: COLORS.greenLight,
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: '#D6EEDB',
    marginLeft: p(12),
  },
  // Skeleton Loader Styles
  skeletonChip: {
    borderRadius: p(21),
  },
  skeletonCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    padding: p(10),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skeletonImage: {
    marginBottom: p(12),
  },
  skeletonTitle: {
    marginBottom: p(4),
  },
  skeletonRating: {
    marginBottom: p(6),
  },
  skeletonPrice: {
    marginTop: p(6),
  },

  // Vegetables Styles
  vegetablesContainer: {
    marginVertical: p(16),
    paddingBottom: p(150),
  },
  vegetablesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  productCardWrapper: {
    width: p(162),
    marginBottom: p(8),
  },
  productsScrollView: {
    // Add any specific styles for the ScrollView if needed
  },
  productsScrollContent: {
    // Add any specific styles for the ScrollView content if needed
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: p(48),
    marginTop: p(16),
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
    marginTop: p(16),
    fontFamily: 'Poppins-Bold',
  },
  emptyStateSubtitle: {
    fontSize: p(12),
    color: COLORS.textMuted,
    marginTop: p(4),
    textAlign: 'center',
    paddingHorizontal: p(16),
    fontFamily: 'Poppins-Regular',
  },
});

export default BucketScreen;