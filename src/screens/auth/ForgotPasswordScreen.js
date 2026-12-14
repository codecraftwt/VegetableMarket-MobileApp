import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import AuthLayout, { authStyles } from '../../components/AuthLayout';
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
    <View style={authStyles.fieldBlock}>
      <Text style={authStyles.inputLabel}>{label}</Text>
      <View style={[authStyles.inputWrap, focused === field && authStyles.inputFocused, errors[field] && authStyles.inputError]}>
        <Ionicons name="lock-closed-outline" size={p(18)} color={focused === field ? COLORS.green : COLORS.textMuted} />
        <TextInput
          style={authStyles.input}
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
      {errors[field] ? <Text style={authStyles.errorText}>{errors[field]}</Text> : null}
    </View>
  );

  const renderPhoneFlow = () => (
    <>
      <View style={authStyles.fieldBlock}>
        <Text style={authStyles.inputLabel}>Registered mobile number</Text>
        <View style={styles.phoneRow}>
          <View style={styles.countryCode}>
            <Text style={styles.countryCodeText}>+91</Text>
          </View>
          <View style={[authStyles.inputWrap, styles.flex1, focused === 'phone' && authStyles.inputFocused, errors.phone && authStyles.inputError]}>
            <TextInput
              style={authStyles.input}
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
        </View>
        {errors.phone ? (
          <Text style={authStyles.errorText}>{errors.phone}</Text>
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
        <View style={authStyles.fieldBlock}>
          <View style={styles.codeHeader}>
            <Text style={authStyles.inputLabel}>Enter the {OTP_LENGTH}-digit code</Text>
            <TouchableOpacity onPress={handleSendCode} disabled={resendIn > 0 || busy} activeOpacity={0.7}>
              <Text style={[styles.resend, (resendIn > 0 || busy) && styles.resendDisabled]}>
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={[authStyles.inputWrap, focused === 'otp' && authStyles.inputFocused, errors.otp && authStyles.inputError]}>
            <Ionicons name="keypad-outline" size={p(18)} color={focused === 'otp' ? COLORS.green : COLORS.textMuted} />
            <TextInput
              style={[authStyles.input, styles.otpInput]}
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
          {errors.otp ? <Text style={authStyles.errorText}>{errors.otp}</Text> : null}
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
        style={[authStyles.primaryButton, busy && authStyles.buttonDisabled]}
        onPress={step === 'phone' ? handleSendCode : step === 'code' ? () => handleVerifyCode() : handleSavePassword}
        activeOpacity={0.85}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color={COLORS.white} size="small" />
        ) : (
          <>
            <Text style={authStyles.primaryButtonText}>
              {step === 'phone' ? 'Send code' : step === 'code' ? 'Verify code' : 'Save new password'}
            </Text>
            <Ionicons name={step === 'password' ? 'checkmark' : 'arrow-forward'} size={p(18)} color={COLORS.white} />
          </>
        )}
      </TouchableOpacity>
    </>
  );

  const renderEmailFlow = () => (
    <>
      <View style={authStyles.fieldBlock}>
        <Text style={authStyles.inputLabel}>Email address</Text>
        <View style={[authStyles.inputWrap, focused === 'email' && authStyles.inputFocused, errors.email && authStyles.inputError]}>
          <Ionicons name="mail-outline" size={p(18)} color={focused === 'email' ? COLORS.green : COLORS.textMuted} />
          <TextInput
            style={authStyles.input}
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
        {errors.email ? <Text style={authStyles.errorText}>{errors.email}</Text> : null}
      </View>

      <TouchableOpacity
        style={[authStyles.primaryButton, emailBusy && authStyles.buttonDisabled]}
        onPress={handleSendLink}
        activeOpacity={0.85}
        disabled={emailBusy}
      >
        {forgotPasswordLoading ? (
          <ActivityIndicator color={COLORS.white} size="small" />
        ) : (
          <>
            <Text style={authStyles.primaryButtonText}>Send reset link</Text>
            <Ionicons name="paper-plane-outline" size={p(18)} color={COLORS.white} />
          </>
        )}
      </TouchableOpacity>

      {forgotPasswordMessage && (
        <TouchableOpacity
          style={[authStyles.secondaryButton, resendPasswordResetLoading && authStyles.buttonDisabled]}
          onPress={handleResendLink}
          activeOpacity={0.8}
          disabled={resendPasswordResetLoading}
        >
          {resendPasswordResetLoading ? (
            <ActivityIndicator color={COLORS.green} size="small" />
          ) : (
            <>
              <Ionicons name="refresh" size={p(17)} color={COLORS.green} />
              <Text style={authStyles.secondaryButtonText}>Resend reset link</Text>
            </>
          )}
        </TouchableOpacity>
      )}
    </>
  );

  return (
    <>
      <AuthLayout onBack={() => navigation.goBack()}>
        <View style={authStyles.iconBadge}>
          <Ionicons name="key-outline" size={p(24)} color={COLORS.green} />
        </View>
        <Text style={authStyles.title}>Forgot password?</Text>
        <Text style={authStyles.subtitle}>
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
                <Ionicons name={icon} size={p(15)} color={active ? COLORS.white : COLORS.textMuted} />
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {method === 'phone' ? renderPhoneFlow() : renderEmailFlow()}

        <View style={authStyles.linkRow}>
          <Text style={authStyles.linkMuted}>Remember your password?</Text>
          <TouchableOpacity activeOpacity={0.7} onPress={() => navigation.goBack()}>
            <Text style={authStyles.linkStrong}> Sign in</Text>
          </TouchableOpacity>
        </View>
      </AuthLayout>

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
  flex1: { flex: 1 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    padding: p(4),
    gap: p(4),
    marginBottom: p(16),
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(38),
    borderRadius: p(9),
  },
  tabActive: { backgroundColor: COLORS.green },
  tabText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.white },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  countryCode: {
    height: p(52),
    paddingHorizontal: p(14),
    borderRadius: p(14),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryCodeText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  hint: { fontSize: p(11.5), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(5) },
  link: { fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  codeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  resend: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green, marginBottom: p(6) },
  resendDisabled: { color: COLORS.textLight },
  otpInput: { letterSpacing: p(6), fontFamily: 'Poppins-SemiBold' },
});

export default ForgotPasswordScreen;
