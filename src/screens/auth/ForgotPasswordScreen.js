import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import StatusBarColor from '../../components/StatusBarColor';
import useSmsOtp from '../../hooks/useSmsOtp';
import { COLORS } from '../../utils/theme';
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../utils/Responsive';
import {
  forgotPassword,
  resendPasswordReset,
  clearForgotPasswordState,
  sendOtp,
  verifyOtp,
  resetPasswordWithPhone,
  setAuthSession,
  ROLES,
} from '../../redux/slices/authSlice';
import { syncGuestCartToServer } from '../../redux/slices/cartSlice';
import { syncGuestWishlistToServer } from '../../redux/slices/wishlistSlice';
import SuccessModal from '../../components/SuccessModal';
import ErrorModal from '../../components/ErrorModal';

const OTP_LENGTH = 6;

const ForgotPasswordScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const {
    forgotPasswordLoading,
    forgotPasswordError,
    forgotPasswordMessage,
    resendPasswordResetLoading,
    resendPasswordResetMessage,
  } = useSelector(state => state.auth);

  // 'phone' (SMS code + new password) | 'email' (reset link)
  const [method, setMethod] = useState('phone');
  const [focused, setFocused] = useState(null);
  const [errors, setErrors] = useState({});
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Email flow
  const [email, setEmail] = useState('');

  // Phone flow: 'phone' → 'code' → 'password'
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [verificationToken, setVerificationToken] = useState(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [loggedInUser, setLoggedInUser] = useState(null);

  // Clear state when component unmounts
  useEffect(() => () => dispatch(clearForgotPasswordState()), [dispatch]);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  // Email flow messages from the slice
  useEffect(() => {
    if (forgotPasswordMessage) {
      setSuccessMessage(forgotPasswordMessage);
      setShowSuccessModal(true);
    }
  }, [forgotPasswordMessage]);

  useEffect(() => {
    if (resendPasswordResetMessage) {
      setSuccessMessage(resendPasswordResetMessage);
      setShowSuccessModal(true);
    }
  }, [resendPasswordResetMessage]);

  useEffect(() => {
    if (forgotPasswordError) {
      setErrorMessage(forgotPasswordError);
      setShowErrorModal(true);
    }
  }, [forgotPasswordError]);

  const setFieldError = (field, message) => setErrors(prev => ({ ...prev, [field]: message }));

  const resetPhoneFlow = () => {
    setStep('phone');
    setOtp('');
    setChallenge(null);
    setVerificationToken(null);
    setResendIn(0);
    setErrors({});
  };

  const switchMethod = next => {
    if (next === method) return;
    resetPhoneFlow();
    setMethod(next);
  };

  // ---- Phone flow ----
  const handleSendCode = async () => {
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setFieldError('phone', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    setBusy(true);
    try {
      const data = await dispatch(sendOtp({ purpose: 'reset', phone })).unwrap();
      setChallenge(data?.challenge);
      setOtp('');
      setResendIn(Number(data?.resend_in) || 30);
      setErrors({});
      setStep('code');
    } catch (message) {
      setFieldError('phone', message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (code = otp) => {
    if (code.length !== OTP_LENGTH) {
      setFieldError('otp', `Enter the ${OTP_LENGTH}-digit code`);
      return;
    }
    setBusy(true);
    try {
      const data = await dispatch(verifyOtp({ purpose: 'reset', challenge, otp: code })).unwrap();
      if (!data?.verification_token) throw new Error('Could not verify the code. Please try again.');
      setVerificationToken(data.verification_token);
      setErrors({});
      setStep('password');
    } catch (e) {
      const message = typeof e === 'string' ? e : e?.message;
      if (/new code|ask for a new/i.test(message || '')) setOtp('');
      setFieldError('otp', message);
    } finally {
      setBusy(false);
    }
  };

  const handleOtpChange = value => {
    const code = value.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH);
    setOtp(code);
    if (errors.otp) setFieldError('otp', null);
    if (code.length === OTP_LENGTH) handleVerifyCode(code);
  };

  // Android: auto-read the OTP SMS (user taps Allow) and verify
  useSmsOtp(step === 'code' ? challenge : null, handleOtpChange, OTP_LENGTH);

  const handleSavePassword = async () => {
    const e = {};
    if (!password) e.password = 'Password is required';
    else if (password.length < 8) e.password = 'Password must be at least 8 characters';
    if (!confirmPassword) e.confirmPassword = 'Please repeat your new password';
    else if (confirmPassword !== password) e.confirmPassword = 'Passwords do not match';
    setErrors(e);
    if (Object.keys(e).length) return;

    setBusy(true);
    try {
      const data = await dispatch(
        resetPasswordWithPhone({ verificationToken, password, confirmPassword }),
      ).unwrap();
      // Password changed and logged in with a new token
      dispatch(setAuthSession({ user: data.user, token: data.token }));
      setLoggedInUser(data.user);
      setSuccessMessage(data.message || 'Your password was changed. You are logged in.');
      setShowSuccessModal(true);
    } catch (message) {
      // Verification expired: start again from the number
      if (/verify|expired|took too long|no account/i.test(message || '')) {
        resetPhoneFlow();
        setFieldError('phone', message);
      } else {
        setErrorMessage(message);
        setShowErrorModal(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const goToRoleHome = user => {
    const roleId = user?.role_id;
    if (roleId === ROLES.FARMER.id) {
      navigation.reset({ index: 0, routes: [{ name: 'FarmerApp' }] });
    } else if (roleId === ROLES.DELIVERY_BOY.id) {
      navigation.reset({ index: 0, routes: [{ name: 'DeliveryApp' }] });
    } else {
      dispatch(syncGuestCartToServer());
      dispatch(syncGuestWishlistToServer());
      navigation.reset({ index: 0, routes: [{ name: 'App' }] });
    }
  };

  // ---- Email flow ----
  const validateEmail = () => {
    let message = null;
    if (!email.trim()) message = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) message = 'Please enter a valid email';
    setFieldError('email', message);
    return !message;
  };

  const handleSendLink = async () => {
    if (!validateEmail()) return;
    try {
      await dispatch(forgotPassword(email.trim())).unwrap();
    } catch (error) {
      // Shown by the error effect
    }
  };

  const handleResendLink = async () => {
    if (!validateEmail()) return;
    try {
      await dispatch(resendPasswordReset(email.trim())).unwrap();
    } catch (error) {
      // Shown by the error effect
    }
  };

  const handleCloseSuccessModal = () => {
    setShowSuccessModal(false);
    setSuccessMessage('');
    if (loggedInUser) goToRoleHome(loggedInUser);
    else navigation.replace('Login');
  };

  const emailBusy = forgotPasswordLoading || resendPasswordResetLoading;

  // ---- Render helpers ----
  const renderPasswordField = (field, label, value, setValue, show, setShow, placeholder, extra = {}) => (
    <View style={styles.fieldBlock}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={[styles.inputWrap, focused === field && styles.inputFocused, errors[field] && styles.inputError]}>
        <Ionicons name="lock-closed-outline" size={p(18)} color={focused === field ? COLORS.green : COLORS.textMuted} />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textLight}
          value={value}
          onChangeText={t => { setValue(t.slice(0, 50)); setFieldError(field, null); }}
          onFocus={() => setFocused(field)}
          onBlur={() => setFocused(null)}
          secureTextEntry={!show}
          editable={!busy}
          {...extra}
        />
        <TouchableOpacity onPress={() => setShow(v => !v)} activeOpacity={0.7} hitSlop={8}>
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={p(19)} color={COLORS.textMuted} />
        </TouchableOpacity>
      </View>
      {errors[field] ? <Text style={styles.errorText}>{errors[field]}</Text> : null}
    </View>
  );

  const renderPhoneFlow = () => (
    <>
      <View style={styles.fieldBlock}>
        <Text style={styles.inputLabel}>Registered mobile number</Text>
        <View
          style={[
            styles.unifiedPhoneWrap,
            focused === 'phone' && styles.inputFocused,
            errors.phone && styles.inputError,
          ]}
        >
          <View style={styles.countryCodePrefix}>
            <Text style={styles.countryCodeText}>+91</Text>
          </View>
          <View style={styles.prefixDivider} />
          <TextInput
            style={styles.input}
            placeholder="10-digit mobile number"
            placeholderTextColor={COLORS.textLight}
            value={phone}
            onChangeText={t => {
              setPhone(t.replace(/[^0-9]/g, '').slice(0, 10));
              setFieldError('phone', null);
              // Editing the number cancels the code / verification for the old one
              if (step !== 'phone') resetPhoneFlow();
            }}
            onFocus={() => setFocused('phone')}
            onBlur={() => setFocused(null)}
            keyboardType="number-pad"
            maxLength={10}
            editable={!busy && step !== 'password'}
            onSubmitEditing={step === 'phone' ? handleSendCode : undefined}
          />
          {step === 'password' && <Ionicons name="checkmark-circle" size={p(18)} color={COLORS.green} />}
        </View>
        {errors.phone ? (
          <Text style={styles.errorText}>{errors.phone}</Text>
        ) : step === 'password' ? (
          <TouchableOpacity onPress={resetPhoneFlow} activeOpacity={0.7}>
            <Text style={styles.hint}>
              Number verified. <Text style={styles.link}>Change</Text>
            </Text>
          </TouchableOpacity>
        ) : step === 'phone' ? (
          <Text style={styles.hint}>We'll send a {OTP_LENGTH}-digit code by SMS to check it's yours.</Text>
        ) : null}
      </View>

      {step === 'code' && (
        <View style={styles.fieldBlock}>
          <View style={styles.codeHeader}>
            <Text style={styles.inputLabel}>Enter the {OTP_LENGTH}-digit code</Text>
            <TouchableOpacity onPress={handleSendCode} disabled={resendIn > 0 || busy} activeOpacity={0.7}>
              <Text style={[styles.resend, (resendIn > 0 || busy) && styles.resendDisabled]}>
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={[styles.inputWrap, focused === 'otp' && styles.inputFocused, errors.otp && styles.inputError]}>
            <Ionicons name="keypad-outline" size={p(18)} color={focused === 'otp' ? COLORS.green : COLORS.textMuted} />
            <TextInput
              style={[styles.input, styles.otpInput]}
              placeholder="------"
              placeholderTextColor={COLORS.textLight}
              value={otp}
              onChangeText={handleOtpChange}
              onFocus={() => setFocused('otp')}
              onBlur={() => setFocused(null)}
              keyboardType="number-pad"
              maxLength={OTP_LENGTH}
              textContentType="oneTimeCode"
              autoComplete="sms-otp"
              autoFocus
              editable={!busy}
            />
          </View>
          {errors.otp ? <Text style={styles.errorText}>{errors.otp}</Text> : null}
        </View>
      )}

      {step === 'password' && (
        <>
          {renderPasswordField('password', 'New password', password, setPassword, showPassword, setShowPassword, 'At least 8 characters')}
          {renderPasswordField('confirmPassword', 'Repeat new password', confirmPassword, setConfirmPassword, showConfirm, setShowConfirm, 'Repeat new password', {
            returnKeyType: 'done',
            onSubmitEditing: handleSavePassword,
          })}
        </>
      )}

      <TouchableOpacity
        style={[styles.primaryButton, busy && styles.buttonDisabled]}
        onPress={step === 'phone' ? handleSendCode : step === 'code' ? () => handleVerifyCode() : handleSavePassword}
        activeOpacity={0.85}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color={COLORS.white} size="small" />
        ) : (
          <>
            <Text style={styles.primaryButtonText}>
              {step === 'phone' ? 'Send code' : step === 'code' ? 'Verify code' : 'Save new password'}
            </Text>
            <Ionicons
              name={step === 'password' ? 'checkmark-circle-outline' : 'arrow-forward-circle-outline'}
              size={p(20)}
              color={COLORS.white}
            />
          </>
        )}
      </TouchableOpacity>
    </>
  );

  const renderEmailFlow = () => (
    <>
      <View style={styles.fieldBlock}>
        <Text style={styles.inputLabel}>Email address</Text>
        <View style={[styles.inputWrap, focused === 'email' && styles.inputFocused, errors.email && styles.inputError]}>
          <Ionicons name="mail-outline" size={p(18)} color={focused === 'email' ? COLORS.green : COLORS.textMuted} />
          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor={COLORS.textLight}
            value={email}
            onChangeText={t => { setEmail(t.replace(/\s/g, '')); setFieldError('email', null); }}
            onFocus={() => setFocused('email')}
            onBlur={() => setFocused(null)}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!emailBusy}
            returnKeyType="send"
            onSubmitEditing={handleSendLink}
          />
        </View>
        {errors.email ? <Text style={styles.errorText}>{errors.email}</Text> : null}
      </View>

      <TouchableOpacity
        style={[styles.primaryButton, emailBusy && styles.buttonDisabled]}
        onPress={handleSendLink}
        activeOpacity={0.85}
        disabled={emailBusy}
      >
        {forgotPasswordLoading ? (
          <ActivityIndicator color={COLORS.white} size="small" />
        ) : (
          <>
            <Text style={styles.primaryButtonText}>Send reset link</Text>
            <Ionicons name="paper-plane-outline" size={p(18)} color={COLORS.white} />
          </>
        )}
      </TouchableOpacity>

      {forgotPasswordMessage && (
        <TouchableOpacity
          style={[styles.secondaryButton, resendPasswordResetLoading && styles.buttonDisabled]}
          onPress={handleResendLink}
          activeOpacity={0.8}
          disabled={resendPasswordResetLoading}
        >
          {resendPasswordResetLoading ? (
            <ActivityIndicator color={COLORS.green} size="small" />
          ) : (
            <>
              <Ionicons name="refresh" size={p(17)} color={COLORS.green} />
              <Text style={styles.secondaryButtonText}>Resend reset link</Text>
            </>
          )}
        </TouchableOpacity>
      )}
    </>
  );

  return (
    <>
      <StatusBarColor color={COLORS.customerHeader} barStyle="dark-content" />
      <View style={styles.container}>
        <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            <View style={[styles.blob, styles.blobTop]} />
            <View style={[styles.blob, styles.blobLeft]} />

            {/* Brand header above card */}
            <View style={styles.hero}>
              <View style={styles.heroBannerRow}>
                <View style={styles.logoCard}>
                  <Image source={require('../../assets/logo_color.png')} style={styles.logoImage} resizeMode="contain" />
                </View>
                <View style={styles.heroTextCol}>
                  <Text style={styles.heroHeadline}>Kisan Cart</Text>
                  <Text style={styles.heroTagline}>Account recovery</Text>
                </View>
              </View>
            </View>

            {/* Centered floating card */}
            <View style={styles.card}>
              <View style={styles.iconBadge}>
                <Ionicons name="key-outline" size={p(22)} color={COLORS.green} />
              </View>
              <Text style={styles.title}>Forgot password?</Text>
              <Text style={styles.subtitle}>
                {method === 'phone'
                  ? 'Verify your mobile number and choose a new password.'
                  : "Enter your email address and we'll send you a link to reset your password."}
              </Text>

              {/* Reset method */}
              <View style={styles.tabs}>
                {[
                  ['phone', 'Mobile number', 'call-outline'],
                  ['email', 'Email', 'mail-outline'],
                ].map(([key, label, icon]) => {
                  const active = method === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[styles.tab, active && styles.tabActive]}
                      onPress={() => switchMethod(key)}
                      activeOpacity={0.8}
                      disabled={busy || emailBusy}
                    >
                      <Ionicons name={icon} size={p(15)} color={active ? COLORS.green : COLORS.textMuted} />
                      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {method === 'phone' ? renderPhoneFlow() : renderEmailFlow()}

              <View style={styles.linkRow}>
                <Text style={styles.linkMuted}>Remember your password?</Text>
                <TouchableOpacity activeOpacity={0.7} onPress={() => navigation.goBack()}>
                  <Text style={styles.linkStrong}> Sign in</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      <SuccessModal
        visible={showSuccessModal}
        onClose={handleCloseSuccessModal}
        title={loggedInUser ? 'Password Changed!' : 'Email Sent!'}
        message={successMessage}
        buttonText={loggedInUser ? 'Continue' : 'OK'}
        onButtonPress={handleCloseSuccessModal}
      />

      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error"
        message={errorMessage}
        buttonText="Try Again"
        onButtonPress={() => setShowErrorModal(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.customerHeader },
  flex1: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: p(18),
    paddingTop: p(20),
    paddingBottom: p(32),
    overflow: 'hidden',
  },
  blob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.45)' },
  blobTop: { width: p(240), height: p(240), top: -p(70), right: -p(80) },
  blobLeft: { width: p(200), height: p(200), bottom: -p(60), left: -p(80) },
  hero: {
    paddingHorizontal: p(6),
    marginBottom: p(18),
  },
  heroBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoCard: {
    width: p(52),
    height: p(52),
    borderRadius: p(15),
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(12),
    borderWidth: 1,
    borderColor: 'rgba(12, 131, 31, 0.08)',
    shadowColor: '#0C831F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  logoImage: { width: p(34), height: p(34) },
  heroTextCol: { flex: 1 },
  heroHeadline: {
    fontSize: p(20),
    lineHeight: p(26),
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
    letterSpacing: -0.3,
  },
  heroTagline: { fontSize: p(12.5), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(1) },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: p(24),
    paddingHorizontal: p(20),
    paddingVertical: p(24),
    borderWidth: 1,
    borderColor: 'rgba(12, 131, 31, 0.08)',
    shadowColor: '#0C831F',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.09,
    shadowRadius: 20,
    elevation: 6,
  },
  iconBadge: {
    width: p(48),
    height: p(48),
    borderRadius: p(14),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(12),
  },
  title: {
    fontSize: p(22),
    lineHeight: p(28),
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
    letterSpacing: -0.3,
    marginBottom: p(4),
  },
  subtitle: {
    fontSize: p(13.5),
    lineHeight: p(20),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    marginBottom: p(18),
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#F2F4F3',
    borderRadius: p(12),
    padding: p(4),
    marginBottom: p(20),
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(40),
    borderRadius: p(9),
  },
  tabActive: {
    backgroundColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.text },
  fieldBlock: { marginBottom: p(16) },
  inputLabel: { fontSize: p(13), lineHeight: p(18), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginBottom: p(8) },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    height: p(54),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: p(14),
    backgroundColor: '#F8F9FA',
    paddingHorizontal: p(14),
  },
  unifiedPhoneWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: p(54),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: p(14),
    backgroundColor: '#F8F9FA',
    paddingRight: p(14),
  },
  countryCodePrefix: {
    paddingHorizontal: p(16),
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryCodeText: { fontSize: p(14.5), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  prefixDivider: {
    width: 1,
    height: p(24),
    backgroundColor: COLORS.border,
    marginRight: p(12),
  },
  inputFocused: { borderColor: COLORS.green, backgroundColor: COLORS.white },
  inputError: { borderColor: COLORS.red, backgroundColor: '#FFF7F8' },
  input: { flex: 1, fontSize: p(14.5), fontFamily: 'Poppins-Regular', color: COLORS.text, paddingVertical: 0 },
  errorText: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.red, marginTop: p(6) },
  hint: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(8) },
  link: { fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  codeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  resend: { fontSize: p(12.5), fontFamily: 'Poppins-SemiBold', color: COLORS.green, marginBottom: p(8) },
  resendDisabled: { color: COLORS.textLight },
  otpInput: { letterSpacing: p(6), fontFamily: 'Poppins-SemiBold' },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(54),
    borderRadius: p(14),
    backgroundColor: COLORS.green,
    marginTop: p(4),
    shadowColor: COLORS.green,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryButtonText: {
    fontSize: p(15.5),
    fontFamily: 'Poppins-Bold',
    color: COLORS.white,
    includeFontPadding: false,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(50),
    borderRadius: p(14),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    marginTop: p(12),
  },
  secondaryButtonText: { fontSize: p(14.5), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  buttonDisabled: { opacity: 0.7, elevation: 0, shadowOpacity: 0 },
  linkRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: p(20) },
  linkMuted: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  linkStrong: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.green },
});

export default ForgotPasswordScreen;
