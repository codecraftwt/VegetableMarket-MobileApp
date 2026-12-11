import React, { useEffect, useState } from 'react';
import { Platform, StatusBar, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLORS } from '../utils/theme';

// App-wide default: light green (matches the green headers used across the app)
export const DEFAULT_STATUS_BAR_COLOR = COLORS.customerHeader;

// Lets a focused screen recolor the global status-bar spacer (e.g. yellow Blinkit header)
let currentColor = null;
const listeners = new Set();
export const setStatusBarSpacerColor = color => {
  currentColor = color;
  listeners.forEach(listener => listener(color));
};

// Clears the override only if it still holds `color` — prevents a screen that unmounts late
// (e.g. Splash/Login) from wiping the color the newly focused screen already set.
export const clearStatusBarSpacerColor = color => {
  if (currentColor !== color) return false;
  setStatusBarSpacerColor(null);
  if (Platform.OS === 'android') StatusBar.setBackgroundColor(DEFAULT_STATUS_BAR_COLOR);
  return true;
};

const StatusBarSpacer = ({ backgroundColor = DEFAULT_STATUS_BAR_COLOR }) => {
  const [override, setOverride] = useState(currentColor);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    listeners.add(setOverride);
    setOverride(currentColor);
    return () => listeners.delete(setOverride);
  }, []);

  const color = override || backgroundColor;
  useEffect(() => {
    if (Platform.OS === 'android' && color) {
      StatusBar.setBackgroundColor(color);
    }
  }, [color]);
  // Safe-area insets work on both platforms (RN's SafeAreaView with flex:0 can collapse to 0 on iOS,
  // letting content slide under the notch / Dynamic Island)
  const height = insets.top > 0 ? insets.top : (Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0);
  return <View style={{ height, backgroundColor: color }} />;
};

export default StatusBarSpacer;
