import React, { useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import BlinkitHeader from '../../../components/BlinkitHeader';
import CategoryTile from '../../../components/CategoryTile';
import SkeletonLoader from '../../../components/SkeletonLoader';
import { fetchVegetableCategories } from '../../../redux/slices/vegetablesSlice';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';

const H_PAD = p(14);
const GAP = p(10);

const CategoriesScreen = ({ navigation }) => {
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

  return (
    <View style={styles.container}>
      <BlinkitHeader navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>All categories</Text>
        <Text style={styles.subtitle}>Everything you need, fresh from local farms</Text>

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
  title: { fontSize: p(22), color: COLORS.text, fontFamily: 'Poppins-Bold' },
  subtitle: { fontSize: p(12), color: COLORS.textMuted, fontFamily: 'Poppins-Regular', marginBottom: p(16) },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP },
  skeleton: { marginBottom: p(10), borderRadius: p(12) },
  empty: { textAlign: 'center', color: COLORS.textMuted, fontFamily: 'Poppins-Regular', marginTop: p(24) },
});

export default CategoriesScreen;
