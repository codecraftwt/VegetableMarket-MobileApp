import React, { useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import GradientBox from './GradientBox';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';
import NotificationBadge from './NotificationBadge';
import { setStatusBarSpacerColor, clearStatusBarSpacerColor } from './StatusBarSpacer';

const HEADER_TOP_COLOR = '#D7F3E0';
const HEADER_BOTTOM_COLOR = '#EAF8EE';

const FarmerHeader = ({
  subtitle = 'FARMER PORTAL',
  title = 'Screen',
  showNotification = true,
  onNotificationPress,
  navigation,
}) => {
  useFocusEffect(
    useCallback(() => {
      const applyHeaderColor = () => {
        setStatusBarSpacerColor(HEADER_TOP_COLOR);
        StatusBar.setBarStyle('dark-content');
        if (Platform.OS === 'android') {
          StatusBar.setBackgroundColor(HEADER_TOP_COLOR);
        }
      };

      applyHeaderColor();
      const rafId = requestAnimationFrame(applyHeaderColor);
      const timerId = setTimeout(applyHeaderColor, 50);

      return () => {
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
        clearStatusBarSpacerColor(HEADER_TOP_COLOR);
      };
    }, []),
  );

  const handleNotification = () => {
    if (onNotificationPress) {
      onNotificationPress();
    } else if (navigation) {
      navigation.navigate('Notification');
    }
  };

  return (
    <GradientBox
      colors={[HEADER_TOP_COLOR, HEADER_BOTTOM_COLOR]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.header}
    >
      <View style={styles.left}>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
      </View>

      {showNotification ? (
        <TouchableOpacity
          style={styles.bellButton}
          onPress={handleNotification}
          activeOpacity={0.75}
        >
          <Ionicons name="notifications-outline" size={p(20)} color={COLORS.text} />
          <NotificationBadge />
        </TouchableOpacity>
      ) : null}
    </GradientBox>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: p(16),
    paddingTop: p(12),
    paddingBottom: p(18),
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(12, 131, 31, 0.08)',
  },
  left: {
    flex: 1,
    marginRight: p(12),
  },
  subtitle: {
    fontSize: p(10),
    letterSpacing: 1.1,
    fontFamily: 'Poppins-Bold',
    color: COLORS.green,
    marginBottom: p(2),
  },
  title: {
    fontSize: p(22),
    lineHeight: p(28),
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
  },
  bellButton: {
    width: p(40),
    height: p(40),
    borderRadius: p(20),
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default FarmerHeader;
