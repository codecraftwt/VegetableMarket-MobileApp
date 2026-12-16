import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

const getText = value => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  return value.message || value.error || null;
};

// Delivery OTP: the delivery partner types the code the customer reads out.
// Resend confirmation is shown inside the same card (no system alert).
const OTPModal = ({
  visible,
  onClose,
  onVerifyOTP,
  onResendOTP,
  loading = false,
  resendLoading = false,
  error = null,
  info = null,
  orderId = null,
}) => {
  const [otp, setOtp] = useState('');
  const [localError, setLocalError] = useState(null);
  const [confirmResend, setConfirmResend] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const inputRef = useRef(null);

  useEffect(() => {
    if (visible) {
      setOtp('');
      setLocalError(null);
      setConfirmResend(false);
      setSecondsLeft(RESEND_SECONDS);
      setTimeout(() => inputRef.current?.focus(), 250);
    }
  }, [visible]);

  // Resend countdown
  useEffect(() => {
    if (!visible || secondsLeft <= 0) return undefined;
    const t = setTimeout(() => setSecondsLeft(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [visible, secondsLeft]);

  // A new server error clears the typed code so it can be re-entered
  const errorText = localError || getText(error);
  useEffect(() => {
    if (error) setOtp('');
  }, [error]);

  const handleChange = value => {
    const digits = value.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setOtp(digits);
    if (localError) setLocalError(null);
  };

  const handleVerify = () => {
    if (otp.length !== OTP_LENGTH) {
      setLocalError(`Enter the ${OTP_LENGTH}-digit OTP`);
      return;
    }
    onVerifyOTP?.(otp);
  };

  const handleConfirmResend = () => {
    setConfirmResend(false);
    setOtp('');
    setLocalError(null);
    setSecondsLeft(RESEND_SECONDS);
    onResendOTP?.();
    setTimeout(() => inputRef.current?.focus(), 250);
  };

  const canVerify = otp.length === OTP_LENGTH && !loading;
  const busy = loading || resendLoading;

  const renderEnter = () => (
    <>
      <TouchableOpacity style={styles.closeButton} onPress={onClose} hitSlop={10} disabled={loading}>
        <Icon name="close" size={p(20)} color={COLORS.textMuted} />
      </TouchableOpacity>

      <View style={[styles.iconCircle, { backgroundColor: COLORS.greenLight }]}>
        <Icon name="shield-key-outline" size={p(28)} color={COLORS.green} />
      </View>

      <Text style={styles.title}>Enter delivery OTP</Text>
      <Text style={styles.message}>
        Ask the customer for the 6-digit code sent to their phone
        {orderId ? <Text style={styles.bold}>{` for order #${orderId}`}</Text> : null}.
      </Text>

      {!!info && !errorText && (
        <View style={styles.infoBox}>
          <Icon name="check-circle-outline" size={p(16)} color={COLORS.green} />
          <Text style={styles.infoText}>{info}</Text>
        </View>
      )}

      {/* Boxes show the digits; one hidden input takes typing, paste and SMS autofill */}
      <Pressable style={styles.otpRow} onPress={() => inputRef.current?.focus()}>
        {Array.from({ length: OTP_LENGTH }).map((_, i) => {
          const digit = otp[i] || '';
          const active = i === Math.min(otp.length, OTP_LENGTH - 1) && !busy;
          return (
            <View
              key={i}
              style={[
                styles.otpBox,
                digit && styles.otpBoxFilled,
                active && styles.otpBoxActive,
                errorText && styles.otpBoxError,
              ]}
            >
              <Text style={styles.otpDigit}>{digit}</Text>
            </View>
          );
        })}
        <TextInput
          ref={inputRef}
          value={otp}
          onChangeText={handleChange}
          keyboardType="number-pad"
          maxLength={OTP_LENGTH}
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          editable={!busy}
          onSubmitEditing={handleVerify}
          style={styles.hiddenInput}
          caretHidden
        />
      </Pressable>

      {!!errorText && (
        <View style={styles.errorRow}>
          <Icon name="alert-circle-outline" size={p(15)} color={COLORS.red} />
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.primaryButton, !canVerify && styles.disabled]}
        onPress={handleVerify}
        disabled={!canVerify}
        activeOpacity={0.85}
      >
        {loading ? (
          <ActivityIndicator size="small" color={COLORS.white} />
        ) : (
          <Icon name="check-decagram-outline" size={p(18)} color={COLORS.white} />
        )}
        <Text style={styles.primaryText}>{loading ? 'Verifying…' : 'Verify OTP'}</Text>
      </TouchableOpacity>

      <View style={styles.resendRow}>
        <Text style={styles.resendHint}>Customer didn't get it?</Text>
        {resendLoading ? (
          <ActivityIndicator size="small" color={COLORS.green} style={styles.resendSpinner} />
        ) : secondsLeft > 0 ? (
          <Text style={styles.resendTimer}>{` Resend in 0:${String(secondsLeft).padStart(2, '0')}`}</Text>
        ) : (
          <TouchableOpacity onPress={() => setConfirmResend(true)} disabled={busy} hitSlop={8}>
            <Text style={styles.resendLink}> Resend OTP</Text>
          </TouchableOpacity>
        )}
      </View>
    </>
  );

  const renderConfirmResend = () => (
    <>
      <View style={[styles.iconCircle, { backgroundColor: '#FFF6E5' }]}>
        <Icon name="message-reply-text-outline" size={p(28)} color="#D9822B" />
      </View>
      <Text style={styles.title}>Resend OTP?</Text>
      <Text style={styles.message}>
        A new code will be sent to the customer. The previous code will stop working.
      </Text>
      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.halfButton, styles.secondaryButton]}
          onPress={() => setConfirmResend(false)}
          activeOpacity={0.8}
        >
          <Text style={styles.secondaryText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.halfButton, { backgroundColor: COLORS.green }]}
          onPress={handleConfirmResend}
          activeOpacity={0.85}
        >
          <Text style={styles.primaryText}>Resend</Text>
        </TouchableOpacity>
      </View>
    </>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.overlay} onPress={confirmResend ? () => setConfirmResend(false) : undefined}>
          <Pressable style={styles.card} onPress={() => {}}>
            {confirmResend ? renderConfirmResend() : renderEnter()}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: p(24),
  },
  card: {
    width: '100%',
    maxWidth: p(360),
    backgroundColor: COLORS.white,
    borderRadius: p(20),
    paddingHorizontal: p(20),
    paddingTop: p(24),
    paddingBottom: p(20),
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: p(12),
    right: p(12),
    width: p(32),
    height: p(32),
    borderRadius: p(16),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  iconCircle: {
    width: p(58),
    height: p(58),
    borderRadius: p(29),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(14),
  },
  title: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text, textAlign: 'center' },
  message: {
    fontSize: p(13),
    lineHeight: p(20),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(6),
  },
  bold: { fontFamily: 'Poppins-SemiBold', color: COLORS.text },

  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.greenLight,
    borderRadius: p(10),
    paddingHorizontal: p(12),
    paddingVertical: p(8),
    marginTop: p(14),
    alignSelf: 'stretch',
  },
  infoText: { flex: 1, fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.greenDark },

  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: p(8),
    marginTop: p(20),
    alignSelf: 'stretch',
  },
  otpBox: {
    flex: 1,
    maxWidth: p(46),
    height: p(52),
    borderRadius: p(12),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: { borderColor: COLORS.green, backgroundColor: COLORS.white },
  otpBoxActive: { borderColor: COLORS.green, borderWidth: 2, backgroundColor: COLORS.white },
  otpBoxError: { borderColor: COLORS.red, backgroundColor: '#FFF5F5' },
  otpDigit: { fontSize: p(20), fontFamily: 'Poppins-Bold', color: COLORS.text },
  hiddenInput: { position: 'absolute', width: 1, height: 1, opacity: 0 },

  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(5),
    marginTop: p(10),
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  errorText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.red, flexShrink: 1, textAlign: 'center' },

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
  primaryText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },
  disabled: { opacity: 0.5 },

  resendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: p(14) },
  resendHint: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  resendTimer: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.textLight },
  resendLink: { fontSize: p(12), fontFamily: 'Poppins-Bold', color: COLORS.green },
  resendSpinner: { marginLeft: p(6) },

  buttonRow: { flexDirection: 'row', gap: p(10), alignSelf: 'stretch', marginTop: p(22) },
  halfButton: { flex: 1, height: p(46), borderRadius: p(12), alignItems: 'center', justifyContent: 'center' },
  secondaryButton: { backgroundColor: COLORS.bg },
  secondaryText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
});

export default OTPModal;
