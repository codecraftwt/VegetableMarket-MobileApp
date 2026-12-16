import React, { useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';
import { handleBackNavigation, getFallbackRoute } from '../utils/navigationUtils';
import NotificationBadge from './NotificationBadge';
import { setStatusBarSpacerColor, clearStatusBarSpacerColor } from './StatusBarSpacer';

let focusedCustomerHeaders = 0;

const CustomerHeader = ({
  title = 'Screen',
  showBackButton = true,
  showNotification = false,
  showEditButton = false,
  rightIcon = null,
  onBackPress,
  onNotificationPress,
  onEditPress,
  onRightPress,
  navigation,
  backgroundColor = COLORS.customerHeader,
}) => {
  useFocusEffect(
    useCallback(() => {
      focusedCustomerHeaders += 1;
      const applyHeaderColor = () => {
        if (focusedCustomerHeaders > 0) {
          setStatusBarSpacerColor(backgroundColor);
          StatusBar.setBarStyle('dark-content');
          if (Platform.OS === 'android') {
            StatusBar.setBackgroundColor(backgroundColor);
          }
        }
      };

      applyHeaderColor();
      const rafId = requestAnimationFrame(applyHeaderColor);
      const timerId = setTimeout(applyHeaderColor, 50);

      return () => {
        focusedCustomerHeaders = Math.max(0, focusedCustomerHeaders - 1);
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
        if (focusedCustomerHeaders === 0) {
          clearStatusBarSpacerColor(backgroundColor);
        }
      };
    }, [backgroundColor]),
  );

  const handleBackPress = () => {
    if (onBackPress) {
      onBackPress();
    } else if (navigation) {
      const fallbackRoute = getFallbackRoute(title);
      handleBackNavigation(navigation, fallbackRoute);
    }
  };

  return (
    <View style={[styles.header, { backgroundColor }]}>
      {showBackButton ? (
        <TouchableOpacity style={styles.iconButton} onPress={handleBackPress} activeOpacity={0.7}>
          <Icon name="chevron-left" size={p(16)} color={COLORS.text} />
        </TouchableOpacity>
      ) : (
        <View style={styles.placeholder} />
      )}

      <View style={styles.titleContainer}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
      </View>

      <View style={styles.rightContainer}>
        {rightIcon ? (
          <TouchableOpacity style={styles.iconButton} onPress={onRightPress} activeOpacity={0.7}>
            <Icon name={rightIcon} size={p(18)} color={COLORS.text} />
          </TouchableOpacity>
        ) : showEditButton ? (
          <TouchableOpacity style={styles.iconButton} onPress={onEditPress} activeOpacity={0.7}>
            <Icon name="edit" size={p(18)} color={COLORS.text} />
          </TouchableOpacity>
        ) : showNotification ? (
          <TouchableOpacity
            style={styles.iconButton}
            activeOpacity={0.7}
            onPress={() => {
              if (navigation) {
                navigation.navigate('Notification');
              } else if (onNotificationPress) {
                onNotificationPress();
              }
            }}
          >
            <Icon name="bell-o" size={p(17)} color={COLORS.text} />
            <NotificationBadge />
          </TouchableOpacity>
        ) : (
          <View style={styles.placeholder} />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.customerHeader,
    paddingHorizontal: p(14),
    paddingVertical: p(10),
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  iconButton: {
    width: p(36),
    height: p(36),
    borderRadius: p(18),
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    width: p(36),
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: p(8),
  },
  title: {
    color: COLORS.text,
    fontSize: p(16),
    fontFamily: 'Poppins-Bold',
  },
  rightContainer: {
    width: p(36),
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default CustomerHeader;
