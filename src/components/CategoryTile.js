import React, { memo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../utils/Responsive';
import { COLORS, getCategoryVisual } from '../utils/theme';

const Thumb = ({ category, size }) => {
  const visual = getCategoryVisual(category);
  return (
    <View style={[styles.thumb, { width: size, height: size, backgroundColor: visual.bg }]}>
      {visual.image ? (
        <Image source={visual.image} style={styles.thumbImage} />
      ) : (
        <MaterialCommunityIcons name={visual.icon} size={size * 0.48} color={visual.color} />
      )}
    </View>
  );
};

// variant: 'grid' (Home 4-column tile) | 'row' (Categories tab card)
const CategoryTile = ({ category, onPress, variant = 'grid', width }) => {
  if (variant === 'row') {
    return (
      <TouchableOpacity style={[styles.rowCard, { width }]} onPress={() => onPress(category)} activeOpacity={0.8}>
        <Thumb category={category} size={p(50)} />
        <Text style={styles.rowName} numberOfLines={2}>{category?.name}</Text>
        <Ionicons name="chevron-forward" size={p(16)} color={COLORS.textLight} />
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity style={[styles.gridItem, { width }]} onPress={() => onPress(category)} activeOpacity={0.8}>
      <Thumb category={category} size={width} />
      <Text style={styles.gridName} numberOfLines={2}>{category?.name}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  thumb: {
    borderRadius: p(12),
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  gridItem: { alignItems: 'center', marginBottom: p(14) },
  gridName: {
    marginTop: p(6),
    fontSize: p(11),
    lineHeight: p(14),
    color: COLORS.text,
    fontFamily: 'Poppins-SemiBold',
    textAlign: 'center',
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(8),
    marginBottom: p(10),
  },
  rowName: {
    flex: 1,
    marginHorizontal: p(10),
    fontSize: p(12),
    color: COLORS.text,
    fontFamily: 'Poppins-SemiBold',
  },
});

export default memo(CategoryTile);
