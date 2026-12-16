import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, AppState, Linking, Platform } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import api from '../api/axiosInstance';
import { htmlToText } from '../utils/htmlText';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

// Loaded lazily: if the native module is missing (app not rebuilt after installing it),
// the update check is skipped instead of crashing the whole app.
let DeviceInfo = null;
try {
  DeviceInfo = require('react-native-device-info').default;
  DeviceInfo.getVersion();
} catch (error) {
  DeviceInfo = null;
  console.warn('react-native-device-info native module missing: rebuild the app to enable update checks.');
}

const BUNDLE_ID = DeviceInfo?.getBundleId() || 'com.vegetablemarket';
// Links to try in order: the store app itself first, then the web page as a fallback.
// Android: market://details?id=<package> opens the Play Store app.
// iOS: itms-apps://apps.apple.com/app/id<number> opens the App Store app (id read from store_url).
const storeLinks = storeUrl => {
  const links = [];
  if (Platform.OS === 'android') {
    const fromUrl = storeUrl && /[?&]id=([\w.]+)/.exec(storeUrl);
    const packageName = fromUrl ? fromUrl[1] : BUNDLE_ID;
    links.push(`market://details?id=${packageName}`);
    links.push(storeUrl || `https://play.google.com/store/apps/details?id=${packageName}`);
  } else {
    const appId = storeUrl && /id(\d{6,})/.exec(storeUrl);
    if (appId) links.push(`itms-apps://apps.apple.com/app/id${appId[1]}`);
    if (storeUrl) links.push(storeUrl);
  }
  return links;
};

// GET /app-version?platform=&version=&build_number= (public, no token)
const checkAppVersion = async () => {
  const response = await api.get('app-version', {
    params: {
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      version: DeviceInfo.getVersion(),
      build_number: Number(DeviceInfo.getBuildNumber()) || undefined,
    },
    timeout: 8000,
  });
  return response.data?.data || null;
};

// Checks for an update on start-up and whenever the app comes back to the foreground.
// Optional update: "Update now" / "Later" (asked once per app launch).
// Force update: cannot be dismissed until the app is updated.
const AppUpdateChecker = () => {
  const [info, setInfo] = useState(null);
  const [visible, setVisible] = useState(false);
  const dismissedRef = useRef(false);
  const checkingRef = useRef(false);

  const runCheck = useCallback(async () => {
    if (!DeviceInfo || checkingRef.current) return;
    checkingRef.current = true;
    try {
      const data = await checkAppVersion();
      if (data?.force_update) {
        setInfo(data);
        setVisible(true);
      } else if (data?.update_available && !dismissedRef.current) {
        setInfo(data);
        setVisible(true);
      } else if (!data?.update_available) {
        // Updated while away (or release withdrawn)
        setVisible(false);
      }
    } catch (error) {
      // Offline / rate limited: never block the app on a failed check
    } finally {
      checkingRef.current = false;
    }
  }, []);

  useEffect(() => {
    runCheck();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') runCheck();
    });
    return () => sub.remove();
  }, [runCheck]);

  const openStore = async () => {
    for (const url of storeLinks(info?.store_url)) {
      try {
        await Linking.openURL(url);
        break;
      } catch (error) {
        // Store app missing (e.g. no Play Store): try the next link
      }
    }
    if (!info?.force_update) setVisible(false);
  };

  // Optional update: not asked again until the next app launch.
  // Force update: closes for now, but comes back every time the app is opened or brought back.
  const later = () => {
    dismissedRef.current = true;
    setVisible(false);
  };

  if (!info) return null;
  const force = !!info.force_update;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={later}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={[styles.iconCircle, force && styles.iconCircleForce]}>
            <Icon name={force ? 'cellphone-arrow-down' : 'rocket-launch-outline'} size={p(30)} color={force ? '#D9822B' : COLORS.green} />
          </View>

          <Text style={styles.title}>{force ? 'Update required' : 'New update available'}</Text>
          <Text style={styles.message}>
            {force
              ? 'A new version of Kisan Cart is available. Please update to keep using the app.'
              : 'A newer version of Kisan Cart is ready with improvements and fixes.'}
          </Text>

          {!!info.release_notes && (
            <View style={styles.notes}>
              <Text style={styles.notesTitle}>What's new</Text>
              <ScrollView style={styles.notesScroll} nestedScrollEnabled>
                <Text style={styles.notesText}>{htmlToText(info.release_notes)}</Text>
              </ScrollView>
            </View>
          )}

          <TouchableOpacity style={styles.primaryButton} onPress={openStore} activeOpacity={0.85}>
            <Icon name="download-outline" size={p(18)} color={COLORS.white} />
            <Text style={styles.primaryText}>Update now</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.laterButton} onPress={later} activeOpacity={0.7}>
            <Text style={styles.laterText}>Later</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: p(26),
  },
  card: {
    width: '100%',
    maxWidth: p(350),
    backgroundColor: COLORS.white,
    borderRadius: p(22),
    paddingHorizontal: p(20),
    paddingTop: p(26),
    paddingBottom: p(16),
    alignItems: 'center',
  },
  iconCircle: {
    width: p(66),
    height: p(66),
    borderRadius: p(33),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(14),
  },
  iconCircleForce: { backgroundColor: '#FFF6E5' },
  title: { fontSize: p(19), fontFamily: 'Poppins-Bold', color: COLORS.text, textAlign: 'center' },
  message: {
    fontSize: p(13),
    lineHeight: p(20),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(6),
  },
  notes: {
    alignSelf: 'stretch',
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    padding: p(12),
    marginTop: p(16),
  },
  notesTitle: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginBottom: p(4) },
  notesScroll: { maxHeight: p(110) },
  notesText: { fontSize: p(12), lineHeight: p(18), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    alignSelf: 'stretch',
    height: p(48),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
    marginTop: p(20),
  },
  primaryText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },
  laterButton: { alignSelf: 'stretch', height: p(42), alignItems: 'center', justifyContent: 'center', marginTop: p(4) },
  laterText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
});

export default AppUpdateChecker;
