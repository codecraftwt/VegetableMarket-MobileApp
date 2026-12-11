import { useCallback } from 'react';
import { Platform, StatusBar } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { setStatusBarSpacerColor, clearStatusBarSpacerColor } from './StatusBarSpacer';

/**
 * Colors the status bar area while the screen is focused, and restores the
 * app default (yellow, dark icons) when it loses focus.
 * Use on screens whose top area is not yellow (e.g. green auth screens).
 */
const StatusBarColor = ({ color, barStyle = 'light-content' }) => {
  useFocusEffect(
    useCallback(() => {
      const apply = () => {
        setStatusBarSpacerColor(color);
        StatusBar.setBarStyle(barStyle);
        if (Platform.OS === 'android') {
          StatusBar.setBackgroundColor(color);
        }
      };
      apply();
      const timerId = setTimeout(apply, 50);

      return () => {
        clearTimeout(timerId);
        // Only reset if the next screen hasn't already applied its own color
        if (clearStatusBarSpacerColor(color)) StatusBar.setBarStyle('dark-content');
      };
    }, [color, barStyle]),
  );
  return null;
};

export default StatusBarColor;
