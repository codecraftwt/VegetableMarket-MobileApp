import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { makeTabScreenOptions } from './tabBarTheme';
import FarmerProfileScreen from '../screens/farmer/Profile/FarmerProfileScreen';
import FarmerDashboardScreen from '../screens/farmer/Dashboard/FarmerDashboardScreen';
import FarmerBucketScreen from '../screens/farmer/Vegetables/FarmerBucketScreen';
import FarmerOrdersScreen from '../screens/farmer/Orders/FarmerOrdersScreen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const Tab = createBottomTabNavigator();

// [active, inactive] icon per tab
const TAB_ICONS = {
  Dashboard: ['home', 'home-outline'],
  Vegetables: ['leaf', 'leaf-outline'],
  Orders: ['receipt', 'receipt-outline'],
  Profile: ['person', 'person-outline'],
};

const FarmerBottomTabNavigator = () => {
const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={makeTabScreenOptions({ insets, icons: TAB_ICONS })}
    >
      <Tab.Screen 
        name="Dashboard" 
        component={FarmerDashboardScreen}
        options={{
          tabBarLabel: 'Home',
        }}
      />
      <Tab.Screen 
        name="Vegetables" 
        component={FarmerBucketScreen}
        options={{
          tabBarLabel: 'Vegetables',
        }}
      />
      <Tab.Screen 
        name="Orders" 
        component={FarmerOrdersScreen}
        options={{
          tabBarLabel: 'Orders',
        }}
      />
      <Tab.Screen 
        name="Profile" 
        component={FarmerProfileScreen}
        options={{
          tabBarLabel: 'Profile',
        }}
      />
    </Tab.Navigator>
  );
};

export default FarmerBottomTabNavigator;
