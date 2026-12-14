import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
} from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import { 
  fetchFilteredVegetables, 
  resetFilters 
} from '../../../redux/slices/filterSlice';
import { fetchVegetableCategories } from '../../../redux/slices/vegetablesSlice';
import { addToCart, addItemToCart, clearCartErrors } from '../../../redux/slices/cartSlice';
import SkeletonLoader from '../../../components/SkeletonLoader';
import ProductCard from '../../../components/ProductCard';
import { SuccessModal, ErrorModal } from '../../../components';
import { getUnitInfo } from '../../../utils/unitPricing';

const FilterScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { 
    vegetables, 
    loading, 
    currentFilters, 
    pagination 
  } = useSelector(state => state.filter);
  const { categories } = useSelector(state => state.vegetables);
  const { addError } = useSelector(state => state.cart);

  // Local state for form inputs
  const [searchQuery, setSearchQuery] = useState(currentFilters.search || '');
  const [priceMin, setPriceMin] = useState(currentFilters.price_min?.toString() || '');
  const [priceMax, setPriceMax] = useState(currentFilters.price_max?.toString() || '');
  const [selectedCategory, setSelectedCategory] = useState(currentFilters.category_id || '');
  const [selectedLocation, setSelectedLocation] = useState(currentFilters.location || '');
  const [isOrganic, setIsOrganic] = useState(currentFilters.organic === 1);

  // Modal states
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Fetch categories when component mounts
  useEffect(() => {
    dispatch(fetchVegetableCategories());
  }, [dispatch]);

  // Handle cart add error
  useEffect(() => {
    if (addError) {
      setErrorMessage(addError);
      setShowErrorModal(true);
      dispatch(clearCartErrors());
    }
  }, [addError, dispatch]);

  // Load initial products when component mounts
  useEffect(() => {
    dispatch(fetchFilteredVegetables({ page: 1, per_page: 12 }));
  }, [dispatch]);

  // Apply filters immediately for category, location, and organic changes
  useEffect(() => {
    const filters = {
      search: searchQuery,
      price_min: priceMin ? parseFloat(priceMin) : undefined,
      price_max: priceMax ? parseFloat(priceMax) : undefined,
      category_id: selectedCategory || undefined,
      location: selectedLocation || undefined,
      organic: isOrganic ? 1 : undefined,
      page: 1,
      per_page: 12,
    };

    // Remove undefined values
    const cleanFilters = Object.fromEntries(
      Object.entries(filters).filter(([_, value]) => value !== undefined && value !== '')
    );

    if (Object.keys(cleanFilters).length > 0) {
      dispatch(fetchFilteredVegetables(cleanFilters));
    }
  }, [dispatch, selectedCategory, selectedLocation, isOrganic]);

  const handleBackPress = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const handleApplyFilters = useCallback(() => {
    // Apply search and price filters when Apply button is clicked
    const filters = {
      search: searchQuery,
      price_min: priceMin ? parseFloat(priceMin) : undefined,
      price_max: priceMax ? parseFloat(priceMax) : undefined,
      category_id: selectedCategory || undefined,
      location: selectedLocation || undefined,
      organic: isOrganic ? 1 : undefined,
      page: 1,
      per_page: 12,
    };

    // Remove undefined values
    const cleanFilters = Object.fromEntries(
      Object.entries(filters).filter(([_, value]) => value !== undefined && value !== '')
    );

    dispatch(fetchFilteredVegetables(cleanFilters));
  }, [dispatch, searchQuery, priceMin, priceMax, selectedCategory, selectedLocation, isOrganic]);

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setPriceMin('');
    setPriceMax('');
    setSelectedCategory('');
    setSelectedLocation('');
    setIsOrganic(false);
    dispatch(resetFilters());
  }, [dispatch]);

  const handleCategorySelect = useCallback((categoryId) => {
    setSelectedCategory(categoryId === selectedCategory ? '' : categoryId);
  }, [selectedCategory]);

  const handleLocationSelect = useCallback((location) => {
    setSelectedLocation(location === selectedLocation ? '' : location);
  }, [selectedLocation]);

  // Refs for TextInputs
  const searchInputRef = React.useRef(null);
  const priceMinInputRef = React.useRef(null);
  const priceMaxInputRef = React.useRef(null);

  // Simple handlers for TextInput - no automatic search
  const handleSearchChange = (text) => {
    setSearchQuery(text);
  };

  const handlePriceMinChange = (text) => {
    // Only allow numeric values and decimal point
    const numericValue = text.replace(/[^0-9.]/g, '');
    // Prevent multiple decimal points
    const parts = numericValue.split('.');
    if (parts.length > 2) {
      setPriceMin(parts[0] + '.' + parts.slice(1).join(''));
    } else {
      setPriceMin(numericValue);
    }
  };

  const handlePriceMaxChange = (text) => {
    // Only allow numeric values and decimal point
    const numericValue = text.replace(/[^0-9.]/g, '');
    // Prevent multiple decimal points
    const parts = numericValue.split('.');
    if (parts.length > 2) {
      setPriceMax(parts[0] + '.' + parts.slice(1).join(''));
    } else {
      setPriceMax(numericValue);
    }
  };

  const locations = ['kolhapur', 'mumbai', 'pune', 'delhi', 'bangalore'];

  const FilterSection = ({ title, children }) => (
    <View style={styles.filterSection}>
      <Text style={styles.filterSectionTitle}>{title}</Text>
      {children}
    </View>
  );

  const PriceRangeInput = () => (
    <View style={styles.priceRangeContainer}>
      <View style={styles.priceInputContainer}>
        <Text style={styles.priceLabel}>Min Price</Text>
        <TextInput
          style={styles.priceInput}
          placeholder="0"
          value={priceMin}
          onChangeText={handlePriceMinChange}
          keyboardType="numeric"
          placeholderTextColor="#999"
          returnKeyType="done"
          blurOnSubmit={false}
        />
      </View>
      <View style={styles.priceInputContainer}>
        <Text style={styles.priceLabel}>Max Price</Text>
        <TextInput
          style={styles.priceInput}
          placeholder="1000"
          value={priceMax}
          onChangeText={handlePriceMaxChange}
          keyboardType="numeric"
          placeholderTextColor="#999"
          returnKeyType="done"
          blurOnSubmit={false}
        />
      </View>
    </View>
  );

  const CategorySelector = () => (
    <View style={styles.selectorContainer}>
      {categories.map(category => (
        <TouchableOpacity
          key={category.id}
          style={[
            styles.selectorItem,
            selectedCategory === category.id && styles.selectorItemSelected
          ]}
          onPress={() => handleCategorySelect(category.id)}
        >
          <Text style={[
            styles.selectorItemText,
            selectedCategory === category.id && styles.selectorItemTextSelected
          ]}>
            {category.name}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const LocationSelector = () => (
    <View style={styles.selectorContainer}>
      {locations.map(location => (
        <TouchableOpacity
          key={location}
          style={[
            styles.selectorItem,
            selectedLocation === location && styles.selectorItemSelected
          ]}
          onPress={() => handleLocationSelect(location)}
        >
          <Text style={[
            styles.selectorItemText,
            selectedLocation === location && styles.selectorItemTextSelected
          ]}>
            {location.charAt(0).toUpperCase() + location.slice(1)}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const ResultsSection = () => {
    if (loading) {
      return (
        <View style={styles.resultsContainer}>
          <Text style={styles.resultsTitle}>Filtered Results</Text>
          <View style={styles.productsGrid}>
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
      <View style={styles.resultsContainer}>
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsTitle}>
            Filtered Results ({pagination.total})
          </Text>
          <Text style={styles.resultsSubtitle}>
            Showing {pagination.from}-{pagination.to} of {pagination.total} products
          </Text>
        </View>
        
        {vegetables.length > 0 ? (
          <View style={styles.productsGrid}>
            {vegetables.map(item => (
              <View key={item.id} style={styles.productCardWrapper}>
                <ProductCard
                  item={item}
                  onPress={() => navigation.navigate('ProductDetail', { product: item })}
                  onAddToCart={async (item) => {
                    try {                      
                      // Update cart state immediately for badge
                      dispatch(addItemToCart({
                        vegetable_id: item.id,
                        quantity: getUnitInfo(item).min,
                        vegetable: item
                      }));

                      // Make API call in background
                      dispatch(addToCart({ 
                        vegetable_id: item.id, 
                        quantity: getUnitInfo(item).min 
                      })).unwrap().then(() => {
                        setSuccessMessage(`${item.name} added to cart!`);
                        setShowSuccessModal(true);
                      }).catch((error) => {
                        console.error('FilterScreen: Add to cart API error:', error);
                        setErrorMessage(error.message || 'Failed to add item to cart');
                        setShowErrorModal(true);
                      });
                    } catch (error) {
                      console.error('FilterScreen: Add to cart error:', error);
                      setErrorMessage(error.message || 'Failed to add item to cart');
                      setShowErrorModal(true);
                    }
                  }}
                  showWishlist={true}
                  size="medium"
                  navigation={navigation}
                />
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Icon name="search" size={p(34)} color={COLORS.green} />
            </View>
            <Text style={styles.emptyStateTitle}>No Products Found</Text>
            <Text style={styles.emptyStateSubtitle}>
              Try adjusting your filters to see more results
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <CustomerHeader 
        title="Filter Products"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={false}
        navigation={navigation}
        backgroundColor={COLORS.customerHeader}
      />
      
      <ScrollView 
        style={styles.content} 
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
      >
        {/* Search */}
        <View style={[styles.filterSection, { marginTop: p(14) }]}>
          <Text style={styles.filterSectionTitle}>Search</Text>
          <View style={styles.searchContainer}>
            <Icon name="search" size={p(16)} color={COLORS.textMuted} style={styles.searchIcon} />
            <TextInput
              ref={searchInputRef}
              key="search-input"
              style={styles.searchInput}
              placeholder="Search products..."
              placeholderTextColor="#999"
              value={searchQuery}
              onChangeText={handleSearchChange}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              blurOnSubmit={false}
              multiline={false}
              numberOfLines={1}
            />
          </View>
        </View>

        {/* Price Range */}
        <View style={styles.filterSection}>
          <Text style={styles.filterSectionTitle}>Price Range</Text>
          <View style={styles.priceRangeContainer}>
            <View style={styles.priceInputContainer}>
              <Text style={styles.priceLabel}>Min Price</Text>
              <TextInput
                ref={priceMinInputRef}
                key="price-min-input"
                style={styles.priceInput}
                placeholder="0.00"
                value={priceMin}
                onChangeText={handlePriceMinChange}
                keyboardType="numeric"
                placeholderTextColor="#999"
                returnKeyType="done"
                blurOnSubmit={false}
                multiline={false}
                numberOfLines={1}
              />
            </View>
            <View style={styles.priceInputContainer}>
              <Text style={styles.priceLabel}>Max Price</Text>
              <TextInput
                ref={priceMaxInputRef}
                key="price-max-input"
                style={styles.priceInput}
                placeholder="1000.00"
                value={priceMax}
                onChangeText={handlePriceMaxChange}
                keyboardType="numeric"
                placeholderTextColor="#999"
                returnKeyType="done"
                blurOnSubmit={false}
                multiline={false}
                numberOfLines={1}
              />
            </View>
          </View>
        </View>

        {/* Category */}
        <FilterSection title="Category">
          <CategorySelector />
        </FilterSection>

        {/* Location */}
        <FilterSection title="Location">
          <LocationSelector />
        </FilterSection>

        {/* Organic */}
        <FilterSection title="Organic Products">
          <View style={styles.switchContainer}>
            <Text style={styles.switchLabel}>Show only organic products</Text>
            <Switch
              value={isOrganic}
              onValueChange={setIsOrganic}
              trackColor={{ false: COLORS.border, true: COLORS.green }}
              thumbColor={isOrganic ? COLORS.white : '#f4f3f4'}
            />
          </View>
        </FilterSection>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={styles.clearButton}
            onPress={handleClearFilters}
          >
            {/* <Icon name="times" size={16} color="#dc3545" /> */}
            <Text style={styles.clearButtonText}>Clear All</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.applyButton}
            onPress={handleApplyFilters}
          >
            {/* <Icon name="search" size={16} color="#fff" /> */}
            <Text style={styles.applyButtonText}> Apply Filter</Text>
          </TouchableOpacity>
        </View>

        {/* Results */}
        <ResultsSection />
      </ScrollView>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Success!"
        message={successMessage}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error"
        message={errorMessage}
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

  // Filter Sections
  filterSection: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterSectionTitle: {
    fontSize: p(15),
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    marginBottom: p(10),
  },

  // Search
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: p(10),
    paddingHorizontal: p(12),
    height: p(42),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchIcon: {
    marginRight: p(8),
  },
  searchInput: {
    flex: 1,
    fontSize: p(13),
    color: COLORS.text,
    fontFamily: 'Poppins-Regular',
    paddingVertical: 0,
  },

  // Price Range
  priceRangeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  priceInputContainer: {
    flex: 1,
    marginHorizontal: p(4),
  },
  priceLabel: {
    fontSize: p(12),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-SemiBold',
    marginBottom: p(4),
  },
  priceInput: {
    backgroundColor: COLORS.bg,
    borderRadius: p(10),
    paddingHorizontal: p(12),
    paddingVertical: p(8),
    borderWidth: 1,
    borderColor: COLORS.border,
    fontSize: p(13),
    color: COLORS.text,
    fontFamily: 'Poppins-Regular',
  },

  // Selectors
  selectorContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: p(8),
  },
  selectorItem: {
    backgroundColor: COLORS.bg,
    borderRadius: p(20),
    paddingHorizontal: p(14),
    paddingVertical: p(7),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  selectorItemSelected: {
    backgroundColor: COLORS.greenLight,
    borderColor: COLORS.green,
  },
  selectorItemText: {
    fontSize: p(12),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-SemiBold',
  },
  selectorItemTextSelected: {
    color: COLORS.green,
  },

  // Switch
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  switchLabel: {
    fontSize: p(13),
    color: COLORS.text,
    fontFamily: 'Poppins-Regular',
    flex: 1,
  },

  // Action Buttons
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: p(14),
    gap: p(10),
  },
  clearButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    borderRadius: p(10),
    paddingVertical: p(11),
    borderWidth: 1,
    borderColor: COLORS.red,
    gap: p(8),
  },
  clearButtonText: {
    fontSize: p(13),
    color: COLORS.red,
    fontFamily: 'Poppins-Bold',
  },
  applyButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.green,
    borderRadius: p(10),
    paddingVertical: p(11),
    gap: p(8),
  },
  applyButtonText: {
    fontSize: p(13),
    color: COLORS.white,
    fontFamily: 'Poppins-Bold',
  },

  // Results
  resultsContainer: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(20),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  resultsHeader: {
    marginBottom: p(14),
  },
  resultsTitle: {
    fontSize: p(15),
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    marginBottom: p(2),
  },
  resultsSubtitle: {
    fontSize: p(12),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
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

  // Skeleton
  skeletonCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    padding: p(10),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skeletonImage: {
    marginBottom: p(8),
  },
  skeletonTitle: {
    marginBottom: p(4),
  },
  skeletonRating: {
    marginBottom: p(4),
  },
  skeletonPrice: {
    marginBottom: p(4),
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: p(32),
  },
  emptyIconCircle: {
    width: p(76),
    height: p(76),
    borderRadius: p(38),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateTitle: {
    fontSize: p(16),
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    marginTop: p(14),
    marginBottom: p(4),
  },
  emptyStateSubtitle: {
    fontSize: p(12),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
    textAlign: 'center',
  },
});

export default FilterScreen;
