import React, { memo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { p } from '../utils/Responsive';
import { COLORS, getCategoryVisual } from '../utils/theme';

// Category filter chip: tinted icon + name, filled green when selected
const CategoryItem = ({ category, isSelected = false, onPress }) => {
  const visual = getCategoryVisual(category);
  const icon = category?.id === 'all' ? 'view-grid' : visual.icon;

  return (
    <TouchableOpacity
      style={[styles.chip, isSelected && styles.chipSelected]}
      onPress={() => onPress(category)}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
    >
      <View style={[styles.iconCircle, { backgroundColor: isSelected ? 'rgba(255,255,255,0.2)' : visual.bg }]}>
        {visual.image ? (
          <Image source={visual.image} style={styles.image} />
        ) : (
          <MaterialCommunityIcons name={icon} size={p(17)} color={isSelected ? COLORS.white : visual.color} />
        )}
      </View>
      <Text style={[styles.name, isSelected && styles.nameSelected]} numberOfLines={1}>
        {category?.name || 'Unknown'}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
    height: p(42),
    paddingLeft: p(6),
    paddingRight: p(14),
    borderRadius: p(21),
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  chipSelected: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  iconCircle: {
    width: p(30),
    height: p(30),
    borderRadius: p(15),
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%', resizeMode: 'cover' },
  name: { fontSize: p(13), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  nameSelected: { color: COLORS.white },
});

export default memo(CategoryItem);
