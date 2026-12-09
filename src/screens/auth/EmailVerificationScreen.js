import React, { useEffect, useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, AppState } from 'react-native';
import AuthLayout, { authStyles } from '../../components/AuthLayout';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../utils/theme';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import { checkEmailVerified, resendVerificationEmail, clearVerificationState, clearAuth } from '../../redux/slices/authSlice';
import { p } from '../../utils/Responsive';
import SuccessModal from '../../components/SuccessModal';

const EmailVerificationScreen = () => {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const { user, emailVerified, verificationLoading, resendLoading, resendMessage, verificationError } = useSelector(state => state.auth);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [emailSentInitially, setEmailSentInitially] = useState(false);

  const pollStatus = useCallback(() => {
    dispatch(checkEmailVerified());
  }, [dispatch]);

  // Automatically send verification email when screen loads (first time only)
  useEffect(() => {
    // Send verification email automatically when screen loads if not already verified
    if (!emailVerified && !emailSentInitially && user?.email) {
      setEmailSentInitially(true);
      dispatch(resendVerificationEmail());
    }
  }, [dispatch, emailVerified, emailSentInitially, user?.email]);

  useEffect(() => {
    // Initial check on mount
    pollStatus();
    // Re-check when returning to the app from email client
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        pollStatus();
      }
    });
    return () => subscription.remove();
  }, [pollStatus]);

  useEffect(() => {
    if (emailVerified) {
      setShowSuccessModal(true);
    }
  }, [emailVerified]);

  useEffect(() => {
    return () => {
      dispatch(clearVerificationState());
    };
  }, [dispatch]);

  const handleResend = () => {
    dispatch(resendVerificationEmail());
  };

  const handleSignOut = () => {
    dispatch(clearAuth());
    navigation.replace('Login');
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    // Clear auth state and navigate back to login
    dispatch(clearAuth());
    navigation.replace('Login');
  };

  const subtitleText = resendLoading && !emailSentInitially
    ? 'Sending a verification link to'
    : emailSentInitially || resendMessage
      ? 'We sent a verification link to'
      : "We're sending a verification link to";

  return (
    <>
      <AuthLayout>
        <View style={styles.center}>
          <View style={styles.mailIcon}>
            <Ionicons name="mail-unread-outline" size={p(34)} color={COLORS.green} />
          </View>
          <Text style={authStyles.title}>Verify your email</Text>
          <Text style={styles.subtitle}>{subtitleText}</Text>
          {user?.email ? (
            <View style={styles.emailChip}>
              <Ionicons name="mail-outline" size={p(14)} color={COLORS.green} />
              <Text style={styles.emailChipText} numberOfLines={1}>{user.email}</Text>
            </View>
          ) : null}
          <Text style={styles.helper}>
            Check your inbox (and spam folder) and tap the link to continue.
          </Text>
        </View>

        <View style={styles.statusRow}>
          {verificationLoading ? (
            <ActivityIndicator color={COLORS.green} size="small" />
          ) : (
            <View style={styles.pulseDot} />
          )}
          <Text style={styles.statusText}>
            {verificationLoading ? 'Checking verification…' : 'Waiting for verification…'}
          </Text>
        </View>

        {!!verificationError && (
          <View style={[styles.notice, styles.noticeError]}>
            <Ionicons name="alert-circle-outline" size={p(16)} color={COLORS.red} />
            <Text style={[styles.noticeText, { color: COLORS.red }]}>{verificationError}</Text>
          </View>
        )}
        {!!resendMessage && (
          <View style={[styles.notice, styles.noticeSuccess]}>
            <Ionicons name="checkmark-circle-outline" size={p(16)} color={COLORS.green} />
            <Text style={[styles.noticeText, { color: COLORS.green }]}>{resendMessage}</Text>
          </View>
        )}

        <TouchableOpacity
          style={[authStyles.primaryButton, styles.mt]}
          onPress={pollStatus}
          activeOpacity={0.85}
        >
          <Text style={authStyles.primaryButtonText}>I have verified, continue</Text>
          <Ionicons name="arrow-forward" size={p(18)} color={COLORS.white} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[authStyles.secondaryButton, resendLoading && authStyles.buttonDisabled]}
          onPress={handleResend}
          disabled={resendLoading}
          activeOpacity={0.8}
        >
          {resendLoading ? (
            <ActivityIndicator color={COLORS.green} size="small" />
          ) : (
            <>
              <Ionicons name="refresh" size={p(17)} color={COLORS.green} />
              <Text style={authStyles.secondaryButtonText}>Resend email</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut} activeOpacity={0.7}>
          <Ionicons name="log-out-outline" size={p(16)} color={COLORS.textMuted} />
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </AuthLayout>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        title="Account Verified Successfully!"
        message="Your email has been verified. You can now sign in to access the fresh vegetable marketplace."
        buttonText="Sign In"
        onButtonPress={handleSuccessModalClose}
        closeOnBackdropPress={false}
      />
    </>
  );
};

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  mt: { marginTop: p(18) },
  mailIcon: {
    width: p(72),
    height: p(72),
    borderRadius: p(36),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(14),
  },
  subtitle: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(4), textAlign: 'center' },
  emailChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.greenLight,
    borderRadius: p(20),
    paddingHorizontal: p(12),
    paddingVertical: p(5),
    marginTop: p(8),
    maxWidth: '100%',
  },
  emailChipText: { flexShrink: 1, fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  helper: {
    fontSize: p(12),
    lineHeight: p(18),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(10),
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    paddingVertical: p(10),
    marginTop: p(18),
  },
  pulseDot: { width: p(8), height: p(8), borderRadius: p(4), backgroundColor: '#D9822B' },
  statusText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: p(6),
    borderRadius: p(12),
    padding: p(10),
    marginTop: p(10),
  },
  noticeError: { backgroundColor: '#FDECEE' },
  noticeSuccess: { backgroundColor: COLORS.greenLight },
  noticeText: { flex: 1, fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular' },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    marginTop: p(18),
    paddingVertical: p(6),
  },
  signOutText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
});

export default EmailVerificationScreen;
