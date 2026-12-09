import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

/**
 * Shared bottom tab look for all roles (customer, farmer, delivery):
 * active tab = filled green icon on a light-green pill + bold green label.
 *
 * icons: { RouteName: [activeIcon, inactiveIcon] }
 * renderIcon(routeName, focused, color, size): optional custom icon (e.g. cart with badge)
 */
export const makeTabScreenOptions = ({ insets, icons, renderIcon }) => ({ route }) => ({
  tabBarIcon: ({ focused, color }) => {
    const size = p(21);
    const custom = renderIcon ? renderIcon(route.name, focused, color, size) : null;
    const [active, inactive] = icons[route.name] || ['ellipse', 'ellipse-outline'];
    return (
      <View style={[styles.iconPill, focused && styles.iconPillActive]}>
        {custom || <Icon name={focused ? active : inactive} size={size} color={color} />}
      </View>
    );
  },
  tabBarLabel: ({ focused, color, children }) => (
    <Text style={[styles.label, { color }, focused && styles.labelActive]} numberOfLines={1}>
      {children}
    </Text>
  ),
  tabBarActiveTintColor: COLORS.green,
  tabBarInactiveTintColor: '#8A8A8A',
  tabBarStyle: {
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: p(6),
    paddingHorizontal: p(8),
    height: p(64) + insets.bottom,
  },
  tabBarItemStyle: { paddingVertical: p(2) },
  headerShown: false,
});

const styles = StyleSheet.create({
  iconPill: {
    width: p(52),
    height: p(30),
    borderRadius: p(15),
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: { backgroundColor: COLORS.greenLight },
  label: { fontSize: p(11), fontFamily: 'Poppins-Regular', marginTop: p(2) },
  labelActive: { fontFamily: 'Poppins-Bold' },
});
