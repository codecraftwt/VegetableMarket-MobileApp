import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';
import { useDispatch, useSelector } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import SkeletonLoader from '../../../components/SkeletonLoader';
import ProductCard from '../../../components/ProductCard';
import CategoryTile from '../../../components/CategoryTile';
import BlinkitHeader from '../../../components/BlinkitHeader';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fetchVegetables, fetchVegetableCategories } from '../../../redux/slices/vegetablesSlice';
import { fetchPopularItems, fetchWishlist, loadGuestWishlist } from '../../../redux/slices/wishlistSlice';
import { addToCart, fetchCart, addItemToCart } from '../../../redux/slices/cartSlice';

const H_PAD = p(14);
const GRID_GAP = p(10);

const SectionHeader = ({ title, subtitle, onSeeAll }) => (
  <View style={styles.sectionHeader}>
    <View style={styles.flex1}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
    {onSeeAll && (
      <TouchableOpacity onPress={onSeeAll} hitSlop={8}>
        <Text style={styles.seeAll}>See All</Text>
      </TouchableOpacity>
    )}
  </View>
);

const HeroBanner = memo(({ onShopNow }) => (
  <View style={styles.hero}>
    {/* Gradient as a background layer: content inside LinearGradient mis-measures on iOS (new arch) */}
    <LinearGradient colors={['#FCE38A', COLORS.yellow]} style={StyleSheet.absoluteFill} />
    <View style={styles.heroText}>
      <Text style={styles.heroEyebrow}>FARM FRESH</Text>
      <Text style={styles.heroTitle}>Fresh from farm,{'\n'}at your door.</Text>
      <Text style={styles.heroSubtitle}>Handpicked produce from local farmers</Text>
      <TouchableOpacity style={styles.heroButton} onPress={onShopNow} activeOpacity={0.85}>
        <Text style={styles.heroButtonText}>Shop now</Text>
        <Ionicons name="chevron-forward" size={p(14)} color={COLORS.white} />
      </TouchableOpacity>
    </View>
    <Image source={require('../../../assets/vegiee1.png')} style={styles.heroImage} />
  </View>
));

const ValueStrip = memo(() => (
  <View style={styles.valueStrip}>
    {[
      ['Farm', 'direct'],
      ['Fresh', 'quality'],
      ['Best', 'prices'],
    ].map(([title, sub], i) => (
      <View key={title} style={[styles.valueItem, i > 0 && styles.valueDivider]}>
        <Text style={styles.valueTitle}>{title}</Text>
        <Text style={styles.valueSub}>{sub}</Text>
      </View>
    ))}
  </View>
));

const DashboardScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { width } = useWindowDimensions();
  const { vegetables, categories, loading, categoriesLoading } = useSelector(state => state.vegetables);
  const { popularItems, popularLoading } = useSelector(state => state.wishlist);
  const { isLoggedIn } = useSelector(state => state.auth);

  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const tileWidth = (width - H_PAD * 2 - GRID_GAP * 3) / 4;

  const loadData = useCallback(() => {
    dispatch(fetchVegetables());
    dispatch(fetchVegetableCategories());
    dispatch(fetchPopularItems());
    dispatch(fetchCart());
    dispatch(fetchWishlist());
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      if (isLoggedIn) {
        dispatch(fetchWishlist());
      } else {
        dispatch(loadGuestWishlist());
      }
    }, [dispatch, isLoggedIn]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    loadData();
    setTimeout(() => setRefreshing(false), 800);
  }, [loadData]);

  // Popular items enriched with full vegetable data; fall back to latest vegetables
  const freshPicks = useMemo(() => {
    const popular = popularItems.map(item => {
      const vegetable = item.vegetable || item;
      const complete = vegetables.find(v => v.id === vegetable.id);
      return (
        complete || {
          ...vegetable,
          category: vegetable.category || { id: 1, name: 'General' },
          farmer: vegetable.farmer || { id: 1, name: 'Farmer Information Not Available', phone: '' },
        }
      );
    });
    return popular.length > 0 ? popular : vegetables.slice(0, 10);
  }, [popularItems, vegetables]);

  const goToAllProducts = useCallback(() => navigation.navigate('App', { screen: 'BucketTab' }), [navigation]);
  const goToCategories = useCallback(() => navigation.navigate('App', { screen: 'CategoriesTab' }), [navigation]);
  const handleCategoryPress = useCallback(category => navigation.navigate('CategoryProducts', { category }), [navigation]);
  const handleProductPress = useCallback(item => navigation.navigate('ProductDetail', { product: item }), [navigation]);

  const handleAddToCart = useCallback(
    async item => {
      try {
        dispatch(addItemToCart({ vegetable_id: item.id, quantity: 1, vegetable: item }));
        setSuccessMessage(`${item.name} added to cart successfully!`);
        setShowSuccessModal(true);
        dispatch(addToCart({ vegetable_id: item.id, quantity: 1 }))
          .unwrap()
          .then(() => dispatch(fetchCart()))
          .catch(error => console.error('Add to cart API error:', error));
      } catch (error) {
        setErrorMessage(error.message || error.error || 'Failed to add item to cart. Please try again.');
        setShowErrorModal(true);
      }
    },
    [dispatch],
  );

  const isProductsLoading = (popularLoading || loading) && freshPicks.length === 0;

  return (
    <View style={styles.container}>
      <BlinkitHeader navigation={navigation} />

      <ScrollView
        style={styles.flex1}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.green]} />}
      >
        <HeroBanner onShopNow={goToAllProducts} />
        <ValueStrip />

        {/* Shop by category */}
        <View style={styles.section}>
          <SectionHeader title="Shop by category" onSeeAll={goToCategories} />
          <View style={styles.grid}>
            {categoriesLoading
              ? [1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                  <View key={i} style={{ width: tileWidth, marginBottom: p(14) }}>
                    <SkeletonLoader type="card" width={tileWidth} height={tileWidth} />
                    <SkeletonLoader type="text" width={tileWidth * 0.8} height={p(10)} style={styles.skelText} />
                  </View>
                ))
              : categories.slice(0, 8).map(category => (
                  <CategoryTile key={category.id} category={category} width={tileWidth} onPress={handleCategoryPress} />
                ))}
          </View>
        </View>

        {/* Fresh picks */}
        <View style={styles.section}>
          <SectionHeader title="Fresh picks for you" subtitle="Farm-fresh quality, delivered fast" onSeeAll={goToAllProducts} />
          {isProductsLoading ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {[1, 2, 3].map(i => (
                <View key={i} style={styles.skelCard}>
                  <SkeletonLoader type="card" width={p(146)} height={p(124)} />
                  <SkeletonLoader type="text" width={p(110)} height={p(14)} style={styles.skelText} />
                  <SkeletonLoader type="text" width={p(70)} height={p(12)} style={styles.skelText} />
                </View>
              ))}
            </ScrollView>
          ) : freshPicks.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {freshPicks.map(item => (
                <ProductCard
                  key={item.id}
                  item={item}
                  onPress={() => handleProductPress(item)}
                  onAddToCart={handleAddToCart}
                  navigation={navigation}
                />
              ))}
            </ScrollView>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="basket-outline" size={p(44)} color="#ccc" />
              <Text style={styles.emptyStateText}>No products available</Text>
            </View>
          )}
        </View>

        {/* Farmer promise banner */}
        <View style={styles.promo}>
          <LinearGradient colors={['#0F9D2B', COLORS.greenDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <Text style={styles.promoEyebrow}>100% FRESH</Text>
          <Text style={styles.promoTitle}>Directly sourced{'\n'}from local farmers.</Text>
          <Text style={styles.promoSub}>Better for you. Better for farmers.</Text>
        </View>
      </ScrollView>

      <SuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Added to Cart!"
        message={successMessage}
        buttonText="Ok"
        onButtonPress={() => setShowSuccessModal(false)}
        showSecondaryButton={true}
        secondaryButtonText="View Cart"
        onSecondaryButtonPress={() => {
          setShowSuccessModal(false);
          navigation.navigate('App', { screen: 'CartTab' });
        }}
      />

      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error"
        message={errorMessage}
        buttonText="OK"
        onButtonPress={() => setShowErrorModal(false)}
        showRetry={true}
        onRetry={() => setShowErrorModal(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  flex1: { flex: 1 },

  // Hero
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: H_PAD,
    paddingVertical: p(18),
    overflow: 'hidden',
  },
  heroText: { flex: 1, minWidth: 0, paddingRight: p(10) },
  heroEyebrow: { fontSize: p(10), letterSpacing: 1, color: COLORS.green, fontFamily: 'Poppins-Bold' },
  heroTitle: { fontSize: p(22), lineHeight: p(28), color: COLORS.text, fontFamily: 'Poppins-Bold', marginTop: p(4) },
  heroSubtitle: { fontSize: p(11), color: '#4A4A4A', fontFamily: 'Poppins-SemiBold', marginTop: p(4) },
  heroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: COLORS.green,
    borderRadius: p(8),
    height: p(38),
    paddingHorizontal: p(14),
    marginTop: p(14),
  },
  heroButtonText: { color: COLORS.white, fontSize: p(12), fontFamily: 'Poppins-Bold', marginRight: p(4) },
  heroImage: { width: p(120), height: p(120), borderRadius: p(16) },

  // Value strip
  valueStrip: {
    flexDirection: 'row',
    marginHorizontal: H_PAD,
    paddingVertical: p(12),
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  valueItem: { flex: 1, alignItems: 'center' },
  valueDivider: { borderLeftWidth: 1, borderLeftColor: COLORS.border },
  valueTitle: { fontSize: p(13), color: COLORS.green, fontFamily: 'Poppins-Bold' },
  valueSub: { fontSize: p(10), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },

  // Sections
  section: { paddingHorizontal: H_PAD, marginTop: p(18) },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: p(12) },
  sectionTitle: { fontSize: p(19), color: COLORS.text, fontFamily: 'Poppins-Bold' },
  sectionSubtitle: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular', marginTop: -p(2) },
  seeAll: { fontSize: p(12), color: COLORS.green, fontFamily: 'Poppins-Bold', marginBottom: p(4) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GRID_GAP },

  skelText: { marginTop: p(6) },
  skelCard: {
    width: p(162),
    padding: p(8),
    marginRight: p(10),
    borderRadius: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyState: { alignItems: 'center', paddingVertical: p(24) },
  emptyStateText: { marginTop: p(8), fontSize: p(13), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },

  // Promo
  promo: {
    marginHorizontal: H_PAD,
    marginTop: p(22),
    marginBottom: p(24),
    borderRadius: p(16),
    padding: p(20),
    overflow: 'hidden',
  },
  promoEyebrow: { fontSize: p(10), letterSpacing: 1, color: '#CFF5D6', fontFamily: 'Poppins-Bold' },
  promoTitle: { fontSize: p(20), lineHeight: p(26), color: COLORS.white, fontFamily: 'Poppins-Bold', marginTop: p(6) },
  promoSub: { fontSize: p(11), color: '#E6F7E9', fontFamily: 'Poppins-Regular', marginTop: p(6) },
});

export default DashboardScreen;
