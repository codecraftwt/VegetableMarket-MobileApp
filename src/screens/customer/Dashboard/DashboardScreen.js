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
import { getUnitInfo } from '../../../utils/unitPricing';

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
    {/* Gradient + soft right-side produce image matching the mint-green banner UI */}
    <LinearGradient colors={[COLORS.customerHeader, COLORS.customerHeroTop]} style={StyleSheet.absoluteFill} />
    <Image source={require('../../../assets/vegiee1.png')} style={styles.heroImage} resizeMode="cover" />
    <LinearGradient
      colors={['#DFF6E6', '#DFF6E6', 'rgba(223, 246, 230, 0.45)', 'rgba(223, 246, 230, 0)']}
      locations={[0, 0.42, 0.68, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={StyleSheet.absoluteFill}
    />
    <View style={styles.heroText}>
      <Text style={styles.heroEyebrow}>FARM FRESH</Text>
      <Text style={styles.heroTitle}>Fresh from farm,{'\n'}at your door.</Text>
      <Text style={styles.heroSubtitle}>Handpicked produce from local farmers</Text>
      <TouchableOpacity style={styles.heroButton} onPress={onShopNow} activeOpacity={0.85}>
        <Text style={styles.heroButtonText}>Shop now</Text>
        <Ionicons name="chevron-forward" size={p(14)} color={COLORS.white} />
      </TouchableOpacity>
    </View>
  </View>
));

const ValueStrip = memo(() => (
  <View style={styles.valueStrip}>
    {[
      ['leaf-outline', 'Farm direct'],
      ['nutrition-outline', 'Fresh quality'],
      ['pricetag-outline', 'Best prices'],
    ].map(([icon, label]) => (
      <View key={label} style={styles.valueItem}>
        <View style={styles.valueIcon}>
          <Ionicons name={icon} size={p(14)} color={COLORS.green} />
        </View>
        <Text style={styles.valueTitle} numberOfLines={1}>{label}</Text>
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

  // Best sellers (GET popular-items, ranked by sales) enriched with full vegetable data; fall back to latest vegetables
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
  const goToCategories = useCallback(() => navigation.navigate('App', { screen: 'CategoriesTab', params: { from: 'HomeTab' } }), [navigation]);
  const handleCategoryPress = useCallback(category => navigation.navigate('CategoryProducts', { category }), [navigation]);
  const handleProductPress = useCallback(item => navigation.navigate('ProductDetail', { product: item }), [navigation]);

  const categorySpotlights = useMemo(() => {
    const fruitsCategory = categories.find(c => /fruit/i.test(c?.name || ''));
    const vegCategory = categories.find(c => /veg/i.test(c?.name || ''));
    const fruitCount = vegetables.filter(v => /fruit/i.test(v?.category?.name || '')).length;
    const vegCount = vegetables.filter(v => /veg/i.test(v?.category?.name || '')).length;

    return [
      {
        key: 'fruits',
        eyebrow: 'Fresh & Juicy',
        title: 'Seasonal\nFruits',
        countLabel: fruitCount > 0 ? `${fruitCount} items` : 'Fresh picks',
        ctaLabel: 'Shop',
        ctaColor: '#C63D2F',
        bgColors: ['#FFF6F4', '#FCEAE6'],
        borderColor: '#F6D7D0',
        image: require('../../../assets/vegiee1.png'),
        onPress: () => (fruitsCategory ? handleCategoryPress(fruitsCategory) : goToAllProducts()),
      },
      {
        key: 'vegetables',
        eyebrow: 'Farm Fresh',
        title: 'Everyday\nVeggies',
        countLabel: vegCount > 0 ? `${vegCount} items` : 'Daily staples',
        ctaLabel: 'Shop',
        ctaColor: COLORS.green,
        bgColors: ['#F2FBF4', '#E1F5E7'],
        borderColor: '#D3EEDC',
        image: require('../../../assets/vegebg.png'),
        onPress: () => (vegCategory ? handleCategoryPress(vegCategory) : goToAllProducts()),
      },
    ];
  }, [categories, vegetables, handleCategoryPress, goToAllProducts]);

  const handleAddToCart = useCallback(
    async item => {
      try {
        dispatch(addItemToCart({ vegetable_id: item.id, quantity: getUnitInfo(item).min, vegetable: item }));
        setSuccessMessage(`${item.name} added to cart successfully!`);
        setShowSuccessModal(true);
        dispatch(addToCart({ vegetable_id: item.id, quantity: getUnitInfo(item).min }))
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

  const { vegCategory, fruitsCategory, vegItems, fruitItems, offerItems } = useMemo(() => {
    const fCat = categories.find(c => /fruit/i.test(c?.name || ''));
    const vCat = categories.find(c => /veg/i.test(c?.name || ''));
    const vItems = vegetables.filter(v => /veg/i.test(v?.category?.name || ''));
    const fItems = vegetables.filter(v => /fruit/i.test(v?.category?.name || ''));
    // On offer: products from GET /vegetables whose discount_price is below the MRP (price_per_kg),
    // in the API's order (newest first, like the website's "On Offer" tab)
    const offers = vegetables.filter(v => getUnitInfo(v).savePerUnit > 0).slice(0, 10);

    return {
      vegCategory: vCat,
      fruitsCategory: fCat,
      vegItems: vItems.slice(0, 10),
      fruitItems: fItems.slice(0, 10),
      offerItems: offers,
    };
  }, [categories, vegetables]);

  const renderProductCarousel = useCallback(
    (items, emptyText = 'No products available') =>
      isProductsLoading ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {[1, 2, 3].map(i => (
            <View key={i} style={styles.skelCard}>
              <SkeletonLoader type="card" width={p(146)} height={p(124)} />
              <SkeletonLoader type="text" width={p(110)} height={p(14)} style={styles.skelText} />
              <SkeletonLoader type="text" width={p(70)} height={p(12)} style={styles.skelText} />
            </View>
          ))}
        </ScrollView>
      ) : items.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {items.map(item => (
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
          <Text style={styles.emptyStateText}>{emptyText}</Text>
        </View>
      ),
    [isProductsLoading, handleProductPress, handleAddToCart, navigation],
  );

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
            {categoriesLoading ? (
              [1, 2, 3, 4].map(i => (
                <View key={i} style={{ width: tileWidth, marginBottom: p(14) }}>
                  <SkeletonLoader type="card" width={tileWidth} height={tileWidth} />
                  <SkeletonLoader type="text" width={tileWidth * 0.8} height={p(10)} style={styles.skelText} />
                </View>
              ))
            ) : categories.length > 2 ? (
              categories.slice(0, 8).map(category => (
                <CategoryTile key={category.id} category={category} width={tileWidth} onPress={handleCategoryPress} />
              ))
            ) : null}
          </View>

          {/* Blinkit-style 2-column mobile category cards */}
          {!categoriesLoading && (
            <View style={styles.spotlightRow}>
              {categorySpotlights.map(card => (
                <TouchableOpacity
                  key={card.key}
                  style={[styles.spotlightCard, { borderColor: card.borderColor }]}
                  onPress={card.onPress}
                  activeOpacity={0.88}
                >
                  <LinearGradient
                    colors={card.bgColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.spotlightTop}>
                    <Text style={styles.spotlightEyebrow}>{card.eyebrow}</Text>
                    <Text style={styles.spotlightTitle} numberOfLines={2}>{card.title}</Text>
                    <View style={styles.spotlightCountPill}>
                      <Text style={styles.spotlightCountText}>{card.countLabel}</Text>
                    </View>
                  </View>
                  <View style={styles.spotlightBottom}>
                    <View style={[styles.spotlightCta, { backgroundColor: card.ctaColor }]}>
                      <Text style={styles.spotlightCtaText}>{card.ctaLabel}</Text>
                      <Ionicons name="chevron-forward" size={p(11)} color={COLORS.white} />
                    </View>
                    <Image source={card.image} style={styles.spotlightImage} resizeMode="cover" />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Best sellers (GET popular-items) */}
        <View style={styles.section}>
          <SectionHeader title="Best sellers" subtitle="Most-loved by our customers" onSeeAll={goToAllProducts} />
          {renderProductCarousel(freshPicks)}
        </View>

        {/* Everyday Vegetables */}
        {(isProductsLoading || vegItems.length > 0) && (
          <View style={styles.section}>
            <SectionHeader
              title="Everyday Vegetables"
              subtitle="Crisp greens & daily kitchen staples"
              onSeeAll={() => (vegCategory ? handleCategoryPress(vegCategory) : goToAllProducts())}
            />
            {renderProductCarousel(vegItems)}
          </View>
        )}

        {/* Seasonal Fruits */}
        {(isProductsLoading || fruitItems.length > 0) && (
          <View style={styles.section}>
            <SectionHeader
              title="Seasonal Fruits"
              subtitle="Sweet, ripe fruits picked fresh"
              onSeeAll={() => (fruitsCategory ? handleCategoryPress(fruitsCategory) : goToAllProducts())}
            />
            {renderProductCarousel(fruitItems)}
          </View>
        )}

        {/* On Offer: discounted products from GET /vegetables */}
        {(isProductsLoading || offerItems.length > 0) && (
          <View style={styles.section}>
            <SectionHeader
              title="On Offer"
              subtitle="Save more on fresh picks today"
              onSeeAll={goToAllProducts}
            />
            {renderProductCarousel(offerItems)}
          </View>
        )}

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
    paddingTop: p(8),
    paddingBottom: p(20),
    overflow: 'hidden',
  },
  heroText: { flex: 1, minWidth: 0, maxWidth: '72%', zIndex: 1 },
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
  heroImage: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '60%',
    height: '100%',
    opacity: 0.5,
  },

  // Value strip
  valueStrip: {
    flexDirection: 'row',
    gap: p(8),
    marginHorizontal: H_PAD,
    marginTop: p(14),
  },
  valueItem: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1FAF3',
    borderRadius: p(18),
    paddingVertical: p(7),
    paddingHorizontal: p(6),
  },
  valueIcon: {
    width: p(22),
    height: p(22),
    borderRadius: p(11),
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(5),
  },
  valueTitle: { flexShrink: 1, fontSize: p(10.5), color: COLORS.greenDark, fontFamily: 'Poppins-SemiBold' },

  // Sections
  section: { paddingHorizontal: H_PAD, marginTop: p(18) },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: p(12) },
  sectionTitle: { fontSize: p(19), color: COLORS.text, fontFamily: 'Poppins-Bold' },
  sectionSubtitle: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular', marginTop: -p(2) },
  // paddingTop centres "See All" on the title line (not the subtitle)
  seeAll: { fontSize: p(12), color: COLORS.green, fontFamily: 'Poppins-Bold', paddingTop: p(6) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GRID_GAP },
  spotlightRow: { flexDirection: 'row', gap: p(10), marginTop: p(2) },
  spotlightCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: p(14),
    borderWidth: 1,
    padding: p(12),
    overflow: 'hidden',
    justifyContent: 'space-between',
    minHeight: p(148),
  },
  spotlightTop: { zIndex: 1 },
  spotlightEyebrow: { fontSize: p(10), color: COLORS.green, fontFamily: 'Poppins-SemiBold' },
  spotlightTitle: { fontSize: p(15), lineHeight: p(19), color: COLORS.text, fontFamily: 'Poppins-Bold', marginTop: p(2) },
  spotlightCountPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: p(10),
    paddingHorizontal: p(8),
    paddingVertical: p(2),
    marginTop: p(6),
  },
  spotlightCountText: { fontSize: p(10), color: COLORS.textMuted, fontFamily: 'Poppins-SemiBold' },
  spotlightBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: p(10),
  },
  spotlightCta: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: p(16),
    paddingHorizontal: p(10),
    height: p(28),
  },
  spotlightCtaText: { color: COLORS.white, fontSize: p(11), fontFamily: 'Poppins-Bold', marginRight: p(2) },
  spotlightImage: {
    width: p(54),
    height: p(54),
    borderRadius: p(10),
  },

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
