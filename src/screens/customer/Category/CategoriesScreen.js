import React, { useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, BackHandler, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useDispatch, useSelector } from 'react-redux';
import BlinkitHeader from '../../../components/BlinkitHeader';
import CategoryTile from '../../../components/CategoryTile';
import SkeletonLoader from '../../../components/SkeletonLoader';
import { fetchVegetableCategories } from '../../../redux/slices/vegetablesSlice';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';

const H_PAD = p(14);
const GAP = p(10);

const CategoriesScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { width } = useWindowDimensions();
  const { categories, categoriesLoading } = useSelector(state => state.vegetables);
  const cardWidth = (width - H_PAD * 2 - GAP) / 2;

  useEffect(() => {
    if (!categories?.length) {
      dispatch(fetchVegetableCategories());
    }
  }, [dispatch, categories?.length]);

  const handlePress = useCallback(
    category => navigation.navigate('CategoryProducts', { category }),
    [navigation],
  );

  // Return to the tab this screen was opened from (Home or All Products)
  const from = route?.params?.from || 'BucketTab';
  const handleBack = useCallback(() => navigation.navigate(from), [navigation, from]);

  // Phone back button does the same as the on-screen one
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack]),
  );

  return (
    <View style={styles.container}>
      <BlinkitHeader navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.titleRow}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            hitSlop={8}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={p(20)} color={COLORS.green} />
          </TouchableOpacity>
          <View style={styles.titleText}>
            <Text style={styles.title}>All categories</Text>
            <Text style={styles.subtitle}>Everything you need, fresh from local farms</Text>
          </View>
        </View>

        <View style={styles.grid}>
          {categoriesLoading && !categories?.length
            ? [1, 2, 3, 4, 5, 6].map(i => (
                <SkeletonLoader key={i} type="card" width={cardWidth} height={p(68)} style={styles.skeleton} />
              ))
            : categories.map(category => (
                <CategoryTile
                  key={category.id}
                  category={category}
                  variant="row"
                  width={cardWidth}
                  onPress={handlePress}
                />
              ))}
        </View>

        {!categoriesLoading && !categories?.length && (
          <Text style={styles.empty}>No categories available right now.</Text>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  content: { paddingHorizontal: H_PAD, paddingTop: p(18), paddingBottom: p(24) },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: p(12), marginBottom: p(16) },
  backButton: {
    width: p(38),
    height: p(38),
    borderRadius: p(19),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: { flex: 1 },
  title: { fontSize: p(20), color: COLORS.text, fontFamily: 'Poppins-Bold' },
  subtitle: { fontSize: p(12), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP },
  skeleton: { marginBottom: p(10), borderRadius: p(12) },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontFamily: 'Poppins-Regular', marginTop: p(24) },
});

export default CategoriesScreen;
