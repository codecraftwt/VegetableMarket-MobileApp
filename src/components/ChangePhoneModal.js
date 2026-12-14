import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useDispatch } from 'react-redux';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';
import { sendOtp, verifyOtp, changePhoneNumber } from '../redux/slices/authSlice';

const OTP_LENGTH = 6;

/**
 * Change the logged-in user's mobile number:
 * otp/send (change_phone) → otp/verify (change_phone) → POST profile/phone
 * Calls onChanged(newPhone, message) when done.
 */
const ChangePhoneModal = ({ visible, currentPhone, onClose, onChanged }) => {
  const dispatch = useDispatch();
  const [step, setStep] = useState('phone'); // 'phone' | 'code'
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  // Fresh state each time the modal opens
  useEffect(() => {
    if (visible) {
      setStep('phone');
      setPhone('');
      setOtp('');
      setChallenge(null);
      setError(null);
      setResendIn(0);
    }
  }, [visible]);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const handleSendCode = async () => {
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (phone === currentPhone) {
      setError('This is already your mobile number.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await dispatch(sendOtp({ purpose: 'change_phone', phone })).unwrap();
      setChallenge(data?.challenge);
      setOtp('');
      setResendIn(Number(data?.resend_in) || 30);
      setStep('code');
    } catch (message) {
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (code = otp) => {
    if (code.length !== OTP_LENGTH) {
      setError(`Enter the ${OTP_LENGTH}-digit code`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await dispatch(verifyOtp({ purpose: 'change_phone', challenge, otp: code })).unwrap();
      if (!data?.verification_token) throw new Error('Could not verify the code. Please try again.');
      const result = await dispatch(changePhoneNumber({ verificationToken: data.verification_token })).unwrap();
      onChanged?.(result.phone || phone, result.message || 'Your mobile number was changed.');
    } catch (e) {
      const message = typeof e === 'string' ? e : e?.message;
      if (/new code|ask for a new/i.test(message || '')) setOtp('');
      // Number taken / token expired: go back to the number step
      if (/another account|expired|verify your number again/i.test(message || '')) setStep('phone');
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const handleOtpChange = value => {
    const code = value.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH);
    setOtp(code);
    setError(null);
    if (code.length === OTP_LENGTH) handleVerify(code);
  };

  const codeStep = step === 'code';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={busy ? undefined : onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.iconBadge}>
              <Ionicons name="call-outline" size={p(18)} color={COLORS.green} />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.title}>Change mobile number</Text>
              <Text style={styles.subtitle}>
                {codeStep ? `Enter the code sent to +91 ${phone}` : "We'll send a code to your new number"}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} disabled={busy} hitSlop={10}>
              <Ionicons name="close" size={p(20)} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          {!codeStep ? (
            <View style={styles.phoneRow}>
              <View style={styles.countryCode}>
                <Text style={styles.countryCodeText}>+91</Text>
              </View>
              <View style={[styles.inputWrap, styles.flex1, error && styles.inputError]}>
                <TextInput
                  style={styles.input}
                  placeholder="New 10-digit mobile number"
                  placeholderTextColor={COLORS.textLight}
                  value={phone}
                  onChangeText={t => { setPhone(t.replace(/[^0-9]/g, '').slice(0, 10)); setError(null); }}
                  keyboardType="number-pad"
                  maxLength={10}
                  autoFocus
                  editable={!busy}
                  onSubmitEditing={handleSendCode}
                />
              </View>
            </View>
          ) : (
            <>
              <View style={[styles.inputWrap, error && styles.inputError]}>
                <Ionicons name="keypad-outline" size={p(17)} color={COLORS.textMuted} />
                <TextInput
                  style={[styles.input, styles.otpInput]}
                  placeholder="------"
                  placeholderTextColor={COLORS.textLight}
                  value={otp}
                  onChangeText={handleOtpChange}
                  keyboardType="number-pad"
                  maxLength={OTP_LENGTH}
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  autoFocus
                  editable={!busy}
                />
              </View>
              <View style={styles.codeLinks}>
                <TouchableOpacity onPress={() => { setStep('phone'); setError(null); }} disabled={busy}>
                  <Text style={styles.link}>Change number</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleSendCode} disabled={busy || resendIn > 0}>
                  <Text style={[styles.link, (busy || resendIn > 0) && styles.linkDisabled]}>
                    {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.primaryButton, busy && styles.buttonDisabled]}
            onPress={codeStep ? () => handleVerify() : handleSendCode}
            disabled={busy}
            activeOpacity={0.85}
          >
            {busy ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : (
              <Text style={styles.primaryButtonText}>{codeStep ? 'Verify & change' : 'Send code'}</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: p(20),
  },
  card: { backgroundColor: COLORS.white, borderRadius: p(18), padding: p(18) },
  header: { flexDirection: 'row', alignItems: 'center', gap: p(10), marginBottom: p(16) },
  iconBadge: {
    width: p(38),
    height: p(38),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: p(16), lineHeight: p(22), fontFamily: 'Poppins-Bold', color: COLORS.text },
  subtitle: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  countryCode: {
    height: p(48),
    paddingHorizontal: p(12),
    borderRadius: p(12),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryCodeText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    height: p(48),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: p(12),
    backgroundColor: '#FAFAFA',
    paddingHorizontal: p(12),
  },
  inputError: { borderColor: COLORS.red, backgroundColor: '#FFF7F8' },
  input: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-Regular', color: COLORS.text, paddingVertical: 0 },
  otpInput: { letterSpacing: p(6), fontFamily: 'Poppins-SemiBold' },
  codeLinks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: p(8) },
  link: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  linkDisabled: { color: COLORS.textLight },
  errorText: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.red, marginTop: p(6) },
  primaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: p(48),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
    marginTop: p(16),
  },
  buttonDisabled: { opacity: 0.7 },
  primaryButtonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },
});

export default ChangePhoneModal;
