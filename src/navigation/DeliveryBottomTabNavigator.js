import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { makeTabScreenOptions } from './tabBarTheme';
import DeliveryProfileScreen from '../screens/delivery/Profile/DeliveryProfileScreen';
import DeliveryDashboardScreen from '../screens/delivery/Dashboard/DeliveryDashboardScreen';
import DeliveriesScreen from '../screens/delivery/Deliveries/DeliveriesScreen';
import TodaysTaskScreen from '../screens/delivery/TodaysTask/TodaysTaskScreen';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

const Tab = createBottomTabNavigator();

// [active, inactive] icon per tab
const TAB_ICONS = {
  Dashboard: ['home', 'home-outline'],
  Deliveries: ['bicycle', 'bicycle-outline'],
  TodaysTask: ['calendar', 'calendar-outline'],
  Profile: ['person', 'person-outline'],
};

const DeliveryBottomTabNavigator = () => {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={makeTabScreenOptions({ insets, icons: TAB_ICONS })}
    >
      <Tab.Screen 
        name="Dashboard" 
        component={DeliveryDashboardScreen}
        options={{
          tabBarLabel: 'Home',
        }}
      />
      <Tab.Screen 
        name="Deliveries" 
        component={DeliveriesScreen}
        options={{
          tabBarLabel: 'Deliveries',
        }}
      />
      <Tab.Screen 
        name="TodaysTask" 
        component={TodaysTaskScreen}
        options={{
          tabBarLabel: 'Today\'s Task',
        }}
      />
      <Tab.Screen 
        name="Profile" 
        component={DeliveryProfileScreen}
        options={{
          tabBarLabel: 'Profile',
        }}
      />
    </Tab.Navigator>
  );
};

export default DeliveryBottomTabNavigator;
