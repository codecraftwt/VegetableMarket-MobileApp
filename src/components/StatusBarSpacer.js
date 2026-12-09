import React, { useEffect, useState } from 'react';
import { Platform, StatusBar, View, SafeAreaView } from 'react-native';

import { COLORS } from '../utils/theme';

// App-wide default: yellow (matches the yellow headers used across the app)
export const DEFAULT_STATUS_BAR_COLOR = COLORS.yellow;

// Lets a focused screen recolor the global status-bar spacer (e.g. yellow Blinkit header)
let currentColor = null;
const listeners = new Set();
export const setStatusBarSpacerColor = color => {
  currentColor = color;
  listeners.forEach(listener => listener(color));
};

const StatusBarSpacer = ({ backgroundColor = DEFAULT_STATUS_BAR_COLOR }) => {
  const [override, setOverride] = useState(currentColor);

  useEffect(() => {
    listeners.add(setOverride);
    return () => listeners.delete(setOverride);
  }, []);

  const color = override || backgroundColor;
  if (Platform.OS === 'ios') {
    return <SafeAreaView style={{ flex: 0, backgroundColor: color }} />;
  }
  return <View style={{ height: StatusBar.currentHeight ?? 0, backgroundColor: color }} />;
};

export default StatusBarSpacer;
