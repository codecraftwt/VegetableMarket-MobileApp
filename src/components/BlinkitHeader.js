import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, StatusBar, Image, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSelector } from 'react-redux';
import { p } from '../utils/Responsive';
import { COLORS, IMAGE_BASE_URL } from '../utils/theme';
import { setStatusBarSpacerColor, clearStatusBarSpacerColor } from './StatusBarSpacer';
import NotificationBadge from './NotificationBadge';

// How many screens using this header are currently focused (tab switches can fire
// the new focus before the old blur)
let focusedHeaders = 0;
const applyStatusBar = () => {
  if (focusedHeaders > 0) {
    setStatusBarSpacerColor(COLORS.customerHeader);
    StatusBar.setBarStyle('dark-content');
    if (Platform.OS === 'android') StatusBar.setBackgroundColor(COLORS.customerHeader);
  } else {
    clearStatusBarSpacerColor(COLORS.customerHeader);
  }
};

const BlinkitHeader = ({ navigation, showSearch = true }) => {
  const { address, profile } = useSelector(state => state.profile);
  const { isLoggedIn } = useSelector(state => state.auth);
  const [query, setQuery] = useState('');

  // The global StatusBarSpacer (AppNavigator) paints the area under the status bar;
  // turn it yellow while a tab with this header is focused, back to green on blur.
  useFocusEffect(
    useCallback(() => {
      focusedHeaders += 1;
      applyStatusBar();
      const rafId = requestAnimationFrame(applyStatusBar);
      const timerId = setTimeout(applyStatusBar, 50);
      return () => {
        focusedHeaders = Math.max(0, focusedHeaders - 1);
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
        applyStatusBar();
      };
    }, []),
  );

  const addressText = isLoggedIn && address
    ? `${address.address_label || 'Home'} - ${[address.address_line, address.city].filter(Boolean).join(', ')}`
    : 'Select delivery location';

  const handleSearch = useCallback(() => {
    const q = query.trim();
    navigation.navigate('App', {
      screen: 'BucketTab',
      params: q ? { searchQuery: q, selectedCategory: 'all' } : undefined,
    });
    setQuery('');
  }, [query, navigation]);

  const openAddress = () => navigation.navigate(isLoggedIn ? 'AllAddresses' : 'Login');
  const openNotifications = () => navigation.navigate('Notification');
  const openAccount = () => navigation.navigate('App', { screen: 'ProfileTab' });

  return (
    <View style={[styles.container, { paddingTop: p(8) }]}>
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.locationBox} onPress={openAddress} activeOpacity={0.7}>
          <View style={styles.etaRow}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>K</Text>
            </View>
            <Text style={styles.etaText} numberOfLines={1}>Kisan Cart</Text>
          </View>
          <View style={styles.addressRow}>
            <Text style={styles.addressText} numberOfLines={1}>{addressText}</Text>
            <Icon name="caret-down" size={p(12)} color={COLORS.text} />
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.bellButton} onPress={openNotifications} activeOpacity={0.8}>
          <Icon name="notifications-outline" size={p(20)} color={COLORS.text} />
          <NotificationBadge />
        </TouchableOpacity>
        <TouchableOpacity style={styles.avatar} onPress={openAccount} activeOpacity={0.8}>
          {isLoggedIn && profile?.profile_picture ? (
            <Image source={{ uri: `${IMAGE_BASE_URL}${profile.profile_picture}` }} style={styles.avatarImage} />
          ) : (
            <Icon name="person-outline" size={p(20)} color={COLORS.text} />
          )}
        </TouchableOpacity>
      </View>

      {showSearch && (
        <View style={styles.searchBar}>
          <TouchableOpacity onPress={handleSearch}>
            <Icon name="search-outline" size={p(20)} color={COLORS.text} />
          </TouchableOpacity>
          <TextInput
            style={styles.searchInput}
            placeholder='Search "vegetables"'
            placeholderTextColor={COLORS.textLight}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.customerHeader,
    paddingHorizontal: p(14),
    paddingBottom: p(12),
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  locationBox: { flex: 1, marginRight: p(12) },
  etaRow: { flexDirection: 'row', alignItems: 'center' },
  logo: {
    width: p(22),
    height: p(22),
    borderRadius: p(5),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(8),
  },
  logoText: { color: COLORS.white, fontFamily: 'Poppins-Bold', fontSize: p(13), lineHeight: p(18) },
  etaText: { fontFamily: 'Poppins-Bold', fontSize: p(18), color: COLORS.text, flexShrink: 1 },
  addressRow: { flexDirection: 'row', alignItems: 'center', marginTop: p(1), marginLeft: p(30) },
  addressText: {
    fontFamily: 'Poppins-SemiBold',
    fontSize: p(12),
    color: COLORS.text,
    marginRight: p(4),
    flexShrink: 1,
  },
  avatar: {
    width: p(38),
    height: p(38),
    borderRadius: p(19),
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bellButton: {
    width: p(38),
    height: p(38),
    borderRadius: p(19),
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(8),
  },
  avatarImage: { width: '100%', height: '100%' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: p(10),
    paddingHorizontal: p(12),
    marginTop: p(12),
    height: p(44),
    borderWidth: 1,
    borderColor: '#EFEFEF',
  },
  searchInput: {
    flex: 1,
    marginLeft: p(10),
    fontFamily: 'Poppins-Regular',
    fontSize: p(14),
    color: COLORS.text,
    paddingVertical: 0,
  },
});

export default BlinkitHeader;
