import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  TouchableOpacity,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import StatusBarColor from './StatusBarColor';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

/**
 * Shared auth screen shell (matches Login/Register):
 * yellow brand area (logo + wordmark, optional back button) and a white form sheet.
 */
const AuthLayout = ({ onBack, children }) => (
  <>
    <StatusBarColor color={COLORS.customerHeader} barStyle="dark-content" />
    <View style={authStyles.container}>
      <KeyboardAvoidingView style={authStyles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={authStyles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View style={authStyles.hero}>
            <View style={[authStyles.blob, authStyles.blobTop]} />
            <View style={[authStyles.blob, authStyles.blobLeft]} />

            <View style={authStyles.topBar}>
              <View style={authStyles.brandRow}>
                {onBack ? (
                  <TouchableOpacity style={authStyles.backButton} onPress={onBack} activeOpacity={0.7}>
                    <Ionicons name="chevron-back" size={p(20)} color={COLORS.text} />
                  </TouchableOpacity>
                ) : null}
                <View style={authStyles.topBadge}>
                  <Text style={authStyles.topBadgeText}>K</Text>
                </View>
                <Text style={authStyles.brandName}>Kisan Cart</Text>
              </View>
            </View>
          </View>

          <View style={authStyles.sheet}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  </>
);

// Shared styles for auth forms (fields, buttons, links)
export const authStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.customerHeader },
  flex1: { flex: 1 },
  scrollContent: { flexGrow: 1 },

  hero: {
    paddingHorizontal: p(20),
    paddingTop: p(14),
    paddingBottom: p(18),
    overflow: 'hidden',
  },
  blob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.35)' },
  blobTop: { width: p(220), height: p(220), top: -p(80), right: -p(70) },
  blobLeft: { width: p(160), height: p(160), bottom: -p(40), left: -p(60) },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  backButton: {
    width: p(36),
    height: p(36),
    borderRadius: p(18),
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  topBadge: {
    width: p(26),
    height: p(26),
    borderRadius: p(7),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(8),
  },
  topBadgeText: { color: COLORS.white, fontSize: p(14), lineHeight: p(18), fontFamily: 'Poppins-Bold' },
  brandName: { fontSize: p(17), fontFamily: 'Poppins-Bold', color: COLORS.text },
  heroBannerRow: { flexDirection: 'row', alignItems: 'center' },
  logoCard: {
    width: p(64),
    height: p(64),
    borderRadius: p(18),
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(14),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  logoImage: { width: p(46), height: p(46) },
  heroTextCol: { flex: 1 },
  heroEyebrow: { fontSize: p(10), letterSpacing: 1, fontFamily: 'Poppins-Bold', color: COLORS.green },
  heroHeadline: { fontSize: p(19), lineHeight: p(25), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(2) },

  sheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: p(28),
    borderTopRightRadius: p(28),
    paddingHorizontal: p(22),
    paddingTop: p(26),
    paddingBottom: p(36),
  },
  iconBadge: {
    width: p(52),
    height: p(52),
    borderRadius: p(16),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(12),
  },
  title: { fontSize: p(22), fontFamily: 'Poppins-Bold', color: COLORS.text },
  subtitle: { fontSize: p(13), lineHeight: p(19), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginBottom: p(20) },

  fieldBlock: { marginBottom: p(14) },
  inputLabel: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginBottom: p(6) },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    height: p(52),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: p(14),
    backgroundColor: '#FAFAFA',
    paddingHorizontal: p(14),
  },
  inputFocused: { borderColor: COLORS.green, backgroundColor: COLORS.white },
  inputError: { borderColor: COLORS.red, backgroundColor: '#FFF7F8' },
  input: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-Regular', color: COLORS.text, paddingVertical: 0 },
  errorText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.red, marginTop: p(4) },
  hint: { fontSize: p(11), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: -p(8), marginBottom: p(14) },

  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(52),
    borderRadius: p(14),
    backgroundColor: COLORS.green,
    marginTop: p(6),
  },
  buttonDisabled: { opacity: 0.7 },
  primaryButtonText: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.white },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(50),
    borderRadius: p(14),
    borderWidth: 1.5,
    borderColor: '#CDEBD2',
    backgroundColor: COLORS.white,
    marginTop: p(12),
  },
  secondaryButtonText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.green },

  linkRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: p(18) },
  linkMuted: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  linkStrong: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.green },
});

export default AuthLayout;
