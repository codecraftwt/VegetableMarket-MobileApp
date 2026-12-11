import React, { useEffect } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, Text, StyleSheet } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { fetchCart, loadGuestCart } from '../redux/slices/cartSlice';
import { fetchWishlist, loadGuestWishlist } from '../redux/slices/wishlistSlice';
import { fetchProfile } from '../redux/slices/profileSlice';
import ProfileScreen from '../screens/customer/Profile/ProfileScreen';
import DashboardScreen from '../screens/customer/Dashboard/DashboardScreen';
import CartScreen from '../screens/customer/Cart/CartScreen';
import BucketScreen from '../screens/customer/Bucket/BucketScreen';
import CategoriesScreen from '../screens/customer/Category/CategoriesScreen';
import { COLORS } from '../utils/theme';
import Icon from 'react-native-vector-icons/Ionicons';
import { p } from '../utils/Responsive';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import { makeTabScreenOptions } from './tabBarTheme';

const Tab = createBottomTabNavigator();

// [active, inactive] icon per tab
const TAB_ICONS = {
  HomeTab: ['home', 'home-outline'],
  BucketTab: ['grid', 'grid-outline'],
  CartTab: ['cart', 'cart-outline'],
  ProfileTab: ['person', 'person-outline'],
};

// Custom Cart Icon with Badge
const CartIconWithBadge = ({ focused, color, size }) => {
  const cartItems = useSelector(state => state.cart.cartItems);
  // Count the number of items in cart, not the total quantity
  const displayCount = cartItems.length;

  return (
    <View style={styles.iconContainer}>
      <Icon 
        name={focused ? 'cart' : 'cart-outline'} 
        size={size} 
        color={color} 
      />
      {displayCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {displayCount > 99 ? '99+' : displayCount.toString()}
          </Text>
        </View>
      )}
    </View>
  );
};

const BottomTabNavigator = () => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const { isLoggedIn } = useSelector(state => state.auth);

  // Fetch cart and wishlist data when the tab navigator loads
  useEffect(() => {
    if (isLoggedIn) {
      // If logged in, fetch from server
      dispatch(fetchCart());
      dispatch(fetchWishlist());
      dispatch(fetchProfile()); // address + avatar for the header
    } else {
      // If not logged in, load from AsyncStorage (guest mode)
      dispatch(loadGuestCart());
      dispatch(loadGuestWishlist());
    }
  }, [dispatch, isLoggedIn]);

  return (
    <Tab.Navigator
      screenOptions={makeTabScreenOptions({
        insets,
        icons: TAB_ICONS,
        renderIcon: (routeName, focused, color, size) =>
          routeName === 'CartTab' ? <CartIconWithBadge focused={focused} color={color} size={size} /> : null,
      })}
    >
      <Tab.Screen 
        name="HomeTab" 
        component={DashboardScreen}
        options={{
          tabBarLabel: 'Home',
        }}
      />
      {/* Categories tab opens all products first; also used for search results */}
      <Tab.Screen
        name="BucketTab"
        component={BucketScreen}
        options={{
          tabBarLabel: 'Categories',
        }}
      />
      {/* All-categories list: reachable via navigate, hidden from the tab bar */}
      <Tab.Screen
        name="CategoriesTab"
        component={CategoriesScreen}
        options={{
          tabBarLabel: 'All categories',
          tabBarButton: () => null,
          tabBarItemStyle: { display: 'none' },
        }}
      />
      <Tab.Screen 
        name="CartTab" 
        component={CartScreen}
        options={{
          tabBarLabel: 'Cart',
        }}
      />
      <Tab.Screen 
        name="ProfileTab" 
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Profile',
        }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: COLORS.red,
    borderRadius: p(7),
    minWidth: p(14),
    height: p(14),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fff',
    zIndex: 1000,
  },
  badgeText: {
    color: '#fff',
    fontSize: p(8),
    fontFamily: 'Poppins-Bold',
    textAlign: 'center',
    lineHeight: p(9),
    fontWeight: 'bold',
  },
});

export default BottomTabNavigator;
