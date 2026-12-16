import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSelector } from 'react-redux';
import { p } from '../utils/Responsive';

// Unread count on the bell. Place inside the bell button.
const NotificationBadge = () => {
  const count = useSelector(state => (state.auth.token ? state.notification.unreadCount : 0));
  if (!count) return null;
  return (
    <View style={styles.badge} pointerEvents="none">
      <Text style={styles.text}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: p(-3),
    right: p(-3),
    minWidth: p(17),
    height: p(17),
    paddingHorizontal: p(4),
    borderRadius: p(9),
    backgroundColor: '#E53935',
    borderWidth: 1.5,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: '#fff', fontSize: p(9), fontFamily: 'Poppins-SemiBold', lineHeight: p(12) },
});

export default NotificationBadge;
