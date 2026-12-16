import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../utils/Responsive';
import { COLORS } from '../../utils/theme';
import StatusBarColor from '../../components/StatusBarColor';
import useSmsOtp from '../../hooks/useSmsOtp';
import {
  loginUser,
  clearError,
  isUserVerified,
  sendOtp,
  verifyOtp,
  completeOtpSignup,
  setAuthSession,
} from '../../redux/slices/authSlice';
import { syncGuestCartToServer } from '../../redux/slices/cartSlice';
import { syncGuestWishlistToServer } from '../../redux/slices/wishlistSlice';
import ErrorModal from '../../components/ErrorModal';

// Font sizes constant
const fontSizes = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 28,
  '4xl': 32,
};

const LoginScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const { loading, error, isLoggedIn, user, token, emailVerified } = useSelector(state => state.auth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState({ email: false, password: false });
  const [errors, setErrors] = useState({});
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // ---- OTP login (default) ----
  // mode: 'otp' (mobile + SMS code) | 'password'
  // otpStep: 'phone' → 'code' → 'details' (new number only: name/email, then otp/complete)
  const [mode, setMode] = useState('otp');
  const [otpStep, setOtpStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [signupToken, setSignupToken] = useState(null);
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  React.useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const setFieldError = (field, message) => setErrors(prev => ({ ...prev, [field]: message }));

  const resetOtpFlow = () => {
    setOtpStep('phone');
    setOtp('');
    setChallenge(null);
    setSignupToken(null);
    setResendIn(0);
    setErrors({});
  };

  const switchMode = next => {
    resetOtpFlow();
    setMode(next);
  };

  const handleSendLoginCode = async () => {
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setFieldError('phone', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    setOtpBusy(true);
    try {
      const data = await dispatch(sendOtp({ purpose: 'login', phone })).unwrap();
      setChallenge(data?.challenge);
      setOtp('');
      setResendIn(Number(data?.resend_in) || 30);
      setErrors({});
      setOtpStep('code');
    } catch (message) {
      setFieldError('phone', message);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyLoginCode = async (code = otp) => {
    if (code.length !== 6) {
      setFieldError('otp', 'Enter the 6-digit code');
      return;
    }
    setOtpBusy(true);
    try {
      const data = await dispatch(verifyOtp({ purpose: 'login', challenge, otp: code })).unwrap();
      if (data?.token && data?.user) {
        // Existing account: logged in. The post-login effect routes by role.
        dispatch(setAuthSession({ user: data.user, token: data.token }));
      } else if (data?.needs_details && data?.verification_token) {
        // New number: ask for a name, then create the customer account
        setSignupToken(data.verification_token);
        setErrors({});
        setOtpStep('details');
      } else {
        throw new Error('Could not verify the code. Please try again.');
      }
    } catch (e) {
      const message = typeof e === 'string' ? e : e?.message;
      if (/new code|ask for a new/i.test(message || '')) setOtp('');
      setFieldError('otp', message);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleOtpChange = value => {
    const code = value.replace(/[^0-9]/g, '').slice(0, 6);
    setOtp(code);
    if (errors.otp) setFieldError('otp', null);
    if (code.length === 6) handleVerifyLoginCode(code);
  };

  // Android: auto-read the OTP SMS (user taps Allow) and verify
  useSmsOtp(otpStep === 'code' ? challenge : null, handleOtpChange);

  const handleCompleteSignup = async () => {
    const name = signupName.trim();
    const newErrors = {};
    if (name.length < 2) newErrors.signupName = 'Please enter your name';
    if (signupEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail)) newErrors.signupEmail = 'Please enter a valid email address';
    setErrors(newErrors);
    if (Object.keys(newErrors).length) return;

    setOtpBusy(true);
    try {
      const data = await dispatch(
        completeOtpSignup({ verificationToken: signupToken, name, email: signupEmail }),
      ).unwrap();
      dispatch(setAuthSession({ user: data.user, token: data.token }));
    } catch (message) {
      // Token expired / for something else: start again from the number
      if (/verify your number again|took too long/i.test(message || '')) {
        resetOtpFlow();
        setFieldError('phone', message);
      } else {
        setErrorMessage(message);
        setShowErrorModal(true);
      }
    } finally {
      setOtpBusy(false);
    }
  };

  // Handle Redux error and show error modal
  React.useEffect(() => {
    if (error) {
      setErrorMessage(error);
      setShowErrorModal(true);
      dispatch(clearError());
    }
  }, [dispatch, error]);

  // Handle successful login navigation and sync guest data
  React.useEffect(() => {
    // Only react while Login is the visible screen (Register, opened on top of it,
    // handles its own post-signup navigation)
    if (user && token && navigation.isFocused()) {
      if (!isLoggedIn) {
        // Password login to an account whose email isn't verified yet
        const isUnverified = !user?.phone_verified_at && (emailVerified === false || !isUserVerified(user));
        if (isUnverified) navigation.replace('EmailVerification');
        return;
      }

      // Sync guest cart and wishlist to server
      dispatch(syncGuestCartToServer());
      dispatch(syncGuestWishlistToServer());

      // Check user role and navigate accordingly. Farmer and delivery reset the stack so
      // back can't return to the guest customer screens left underneath
      if (user.role_id === 2) {
        // Farmer role
        navigation.reset({ index: 0, routes: [{ name: 'FarmerApp' }] });
      } else if (user.role_id === 4) {
        // Delivery agent role
        navigation.reset({ index: 0, routes: [{ name: 'DeliveryApp' }] });
      } else {
        // Customer or other roles (role_id === 3)
        // Check if there's a redirect parameter
        const redirectTo = navigation.getState()?.routes?.find(r => r.name === 'Login')?.params?.redirectTo;
        if (redirectTo) {
          navigation.replace(redirectTo);
        } else {
          navigation.replace('App');
        }
      }
    }
  }, [isLoggedIn, user, token, emailVerified, navigation, dispatch]);

  // `email` holds a mobile number or an email (sent to /login as `login`).
  // "+91 98765 43210" → "9876543210"; emails are returned without spaces
  const normalizeLogin = value => {
    const v = value.trim();
    if (v.includes('@')) return v.replace(/\s/g, '');
    const digits = v.replace(/[^0-9]/g, '');
    return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  };

  const validateForm = () => {
    const newErrors = {};
    const login = normalizeLogin(email);

    if (!email.trim()) {
      newErrors.email = 'Please enter your mobile number or email.';
    } else if (email.includes('@')) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login)) newErrors.email = 'Please enter a valid email';
    } else if (!/^\d{10}$/.test(login)) {
      newErrors.email = 'Please enter a valid 10-digit mobile number.';
    }

    if (!password.trim()) {
      newErrors.password = 'Password is required';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    setErrors(newErrors);
    return newErrors;
  };

  const handleLogin = async () => {
    const formErrors = validateForm();
    if (Object.keys(formErrors).length > 0) {
      // Show validation errors in error modal
      const validationErrors = Object.values(formErrors).filter(Boolean);
      if (validationErrors.length > 0) {
        setErrorMessage(validationErrors.join('\n'));
        setShowErrorModal(true);
      }
      return;
    }

    try {
      const result = await dispatch(loginUser({ login: normalizeLogin(email), password })).unwrap();

      if (result.success) {
        // Login successful, navigation will be handled by the auth state change
        console.log('Login successful:', result.message);
      }
    } catch (error) {
      // Error is already handled by the Redux slice and useEffect
      console.log('Login failed:', error);
    }
  };

  const handleFocus = field => {
    setIsFocused({ ...isFocused, [field]: true });
    setErrors({ ...errors, [field]: null });
  };

  const handleBlur = field => {
    setIsFocused({ ...isFocused, [field]: false });
  };

  const handleEmailChange = text => {
    setEmail(text);
    if (errors.email) {
      setErrors({ ...errors, email: null });
    }
  };

  const handlePasswordChange = text => {
    setPassword(text);
    if (errors.password) {
      setErrors({ ...errors, password: null });
    }
  };

  const handleForgotPassword = () => {
    navigation.navigate('ForgotPassword');
  };

  const handleCloseErrorModal = () => {
    setShowErrorModal(false);
    setErrorMessage('');
  };

  // OTP login form (plain render function so inputs keep focus while typing)
  const renderOtpLogin = () => {
    if (otpStep === 'details') {
      return (
        <>
          <View style={styles.verifiedRow}>
            <Ionicons name="checkmark-circle" size={p(16)} color={COLORS.green} />
            <Text style={styles.verifiedRowText}>+91 {phone} verified</Text>
          </View>

          <Text style={styles.inputLabel}>Full name</Text>
          <View style={[styles.inputWrap, isFocused.signupName && styles.inputFocused, errors.signupName && styles.inputError]}>
            <Ionicons name="person-outline" size={p(18)} color={isFocused.signupName ? COLORS.green : COLORS.textMuted} />
            <TextInput
              style={styles.input}
              placeholder="Your full name"
              placeholderTextColor={COLORS.textLight}
              value={signupName}
              onChangeText={t => { setSignupName(t.replace(/[^a-zA-Z\s]/g, '').slice(0, 50)); setFieldError('signupName', null); }}
              onFocus={() => handleFocus('signupName')}
              onBlur={() => handleBlur('signupName')}
              autoCapitalize="words"
              editable={!otpBusy}
            />
          </View>
          {errors.signupName ? <Text style={styles.errorText}>{errors.signupName}</Text> : null}

          <Text style={[styles.inputLabel, styles.mtField]}>Email address (optional)</Text>
          <View style={[styles.inputWrap, isFocused.signupEmail && styles.inputFocused, errors.signupEmail && styles.inputError]}>
            <Ionicons name="mail-outline" size={p(18)} color={isFocused.signupEmail ? COLORS.green : COLORS.textMuted} />
            <TextInput
              style={styles.input}
              placeholder="For updates and receipts"
              placeholderTextColor={COLORS.textLight}
              value={signupEmail}
              onChangeText={t => { setSignupEmail(t.replace(/\s/g, '').slice(0, 100)); setFieldError('signupEmail', null); }}
              onFocus={() => handleFocus('signupEmail')}
              onBlur={() => handleBlur('signupEmail')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!otpBusy}
              onSubmitEditing={handleCompleteSignup}
            />
          </View>
          {errors.signupEmail ? <Text style={styles.errorText}>{errors.signupEmail}</Text> : null}

          <TouchableOpacity
            style={[styles.loginButton, styles.mtButton, otpBusy && styles.loginButtonDisabled]}
            onPress={handleCompleteSignup}
            disabled={otpBusy}
            activeOpacity={0.85}
          >
            {otpBusy ? <ActivityIndicator color={COLORS.white} size="small" /> : <Text style={styles.buttonText}>Create my account</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.switchModeBtn} onPress={resetOtpFlow} activeOpacity={0.7} disabled={otpBusy}>
            <Text style={styles.switchModeText}>Use a different number</Text>
          </TouchableOpacity>
        </>
      );
    }

    const codeStep = otpStep === 'code';
    return (
      <>
        <Text style={styles.inputLabel}>Mobile number</Text>
        <View
          style={[
            styles.unifiedPhoneWrap,
            isFocused.phone && styles.inputFocused,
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
              // Editing the number cancels the code sent for the old one
              if (codeStep) resetOtpFlow();
            }}
            onFocus={() => handleFocus('phone')}
            onBlur={() => handleBlur('phone')}
            keyboardType="number-pad"
            maxLength={10}
            textContentType="telephoneNumber"
            editable={!otpBusy}
            onSubmitEditing={codeStep ? undefined : handleSendLoginCode}
          />
        </View>
        {errors.phone ? (
          <Text style={styles.errorText}>{errors.phone}</Text>
        ) : !codeStep ? (
          <Text style={styles.fieldHint}>We'll send a 6-digit verification code via SMS.</Text>
        ) : null}

        {codeStep && (
          <>
            <View style={styles.codeHeader}>
              <Text style={styles.inputLabel}>Enter the 6-digit code</Text>
              <TouchableOpacity onPress={handleSendLoginCode} disabled={resendIn > 0 || otpBusy} activeOpacity={0.7}>
                <Text style={[styles.resendText, (resendIn > 0 || otpBusy) && styles.resendTextDisabled]}>
                  {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.inputWrap, isFocused.otp && styles.inputFocused, errors.otp && styles.inputError]}>
              <Ionicons name="keypad-outline" size={p(18)} color={isFocused.otp ? COLORS.green : COLORS.textMuted} />
              <TextInput
                style={[styles.input, styles.otpInput]}
                placeholder="------"
                placeholderTextColor={COLORS.textLight}
                value={otp}
                onChangeText={handleOtpChange}
                onFocus={() => handleFocus('otp')}
                onBlur={() => handleBlur('otp')}
                keyboardType="number-pad"
                maxLength={6}
                textContentType="oneTimeCode"
                autoComplete="sms-otp"
                autoFocus
                editable={!otpBusy}
              />
            </View>
            {errors.otp ? <Text style={styles.errorText}>{errors.otp}</Text> : null}
          </>
        )}

        <TouchableOpacity
          style={[styles.loginButton, styles.mtButton, otpBusy && styles.loginButtonDisabled]}
          onPress={codeStep ? () => handleVerifyLoginCode() : handleSendLoginCode}
          disabled={otpBusy}
          activeOpacity={0.85}
        >
          {otpBusy ? (
            <ActivityIndicator color={COLORS.white} size="small" />
          ) : (
            <>
              <Text style={styles.buttonText}>{codeStep ? 'Verify & sign in' : 'Continue'}</Text>
              <Ionicons name="arrow-forward-circle-outline" size={p(20)} color={COLORS.white} />
            </>
          )}
        </TouchableOpacity>

      </>
    );
  };

  const handleSkip = () => {
    // Navigate to App (Dashboard) when user skips login
    navigation.replace('App');
  };

  return (
    <>
      <StatusBarColor color={COLORS.customerHeader} barStyle="dark-content" />
      <View style={styles.container}>
        <KeyboardAvoidingView style={styles.flex1}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Math.max(insets.bottom + p(20), p(28)) },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            automaticallyAdjustKeyboardInsets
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
                  <Text style={styles.heroTagline}>Farm-fresh groceries, delivered.</Text>
                </View>
              </View>
            </View>

            {/* Centered floating card */}
            <View style={styles.card}>
              <View style={styles.formSection}>
                <Text style={styles.title}>{otpStep === 'details' ? 'Almost done!' : 'Welcome back'}</Text>
                <Text style={styles.subtitle}>
                  {otpStep === 'details'
                    ? 'Tell us your name to create your account'
                    : mode === 'password'
                      ? 'Sign in with your mobile number or email'
                      : 'Sign in quickly with your mobile number'}
                </Text>

                {/* Clean segmented mode switcher */}
                {otpStep !== 'details' && (
                  <View style={styles.modeTabs}>
                    <TouchableOpacity
                      style={[styles.modeTab, mode === 'otp' && styles.modeTabActive]}
                      onPress={() => mode !== 'otp' && switchMode('otp')}
                      activeOpacity={0.8}
                      disabled={loading || otpBusy}
                    >
                      <Ionicons
                        name="chatbubble-ellipses-outline"
                        size={p(15)}
                        color={mode === 'otp' ? COLORS.green : COLORS.textMuted}
                      />
                      <Text style={[styles.modeTabText, mode === 'otp' && styles.modeTabTextActive]}>
                        Mobile OTP
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.modeTab, mode === 'password' && styles.modeTabActive]}
                      onPress={() => mode !== 'password' && switchMode('password')}
                      activeOpacity={0.8}
                      disabled={loading || otpBusy}
                    >
                      <Ionicons
                        name="lock-closed-outline"
                        size={p(15)}
                        color={mode === 'password' ? COLORS.green : COLORS.textMuted}
                      />
                      <Text style={[styles.modeTabText, mode === 'password' && styles.modeTabTextActive]}>
                        Password
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {mode === 'otp' && renderOtpLogin()}

                {mode === 'password' && (
                <>
                <Text style={styles.inputLabel}>Mobile number or email</Text>
                <View
                  style={[
                    styles.inputWrap,
                    isFocused.email && styles.inputFocused,
                    errors.email && styles.inputError,
                  ]}
                >
                  <Ionicons name="person-outline" size={p(18)} color={isFocused.email ? COLORS.green : COLORS.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="10-digit mobile number or email"
                    placeholderTextColor={COLORS.textLight}
                    value={email}
                    onChangeText={handleEmailChange}
                    onFocus={() => handleFocus('email')}
                    onBlur={() => handleBlur('email')}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!loading}
                  />
                </View>
                {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}

                <Text style={[styles.inputLabel, styles.mtField]}>Password</Text>
                <View
                  style={[
                    styles.inputWrap,
                    isFocused.password && styles.inputFocused,
                    errors.password && styles.inputError,
                  ]}
                >
                  <Ionicons name="lock-closed-outline" size={p(18)} color={isFocused.password ? COLORS.green : COLORS.textMuted} />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter your password"
                    placeholderTextColor={COLORS.textLight}
                    value={password}
                    onChangeText={handlePasswordChange}
                    onFocus={() => handleFocus('password')}
                    onBlur={() => handleBlur('password')}
                    secureTextEntry={!showPassword}
                    editable={!loading}
                    onSubmitEditing={handleLogin}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} activeOpacity={0.7} hitSlop={8}>
                    <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={p(19)} color={COLORS.textMuted} />
                  </TouchableOpacity>
                </View>
                {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}

                <TouchableOpacity style={styles.forgotPassword} onPress={handleForgotPassword} activeOpacity={0.7}>
                  <Text style={styles.linkText}>Forgot password?</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.loginButton, loading && styles.loginButtonDisabled]}
                  onPress={handleLogin}
                  activeOpacity={0.85}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color={COLORS.white} size="small" />
                  ) : (
                    <>
                      <Text style={styles.buttonText}>Sign in</Text>
                      <Ionicons name="arrow-forward-circle-outline" size={p(20)} color={COLORS.white} />
                    </>
                  )}
                </TouchableOpacity>
                </>
                )}
              </View>

              <View style={styles.bottomSection}>
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>or</Text>
                  <View style={styles.dividerLine} />
                </View>

                <TouchableOpacity style={styles.guestButton} onPress={handleSkip} activeOpacity={0.8}>
                  <Ionicons name="basket-outline" size={p(18)} color={COLORS.text} />
                  <Text style={styles.guestButtonText}>Continue as guest</Text>
                </TouchableOpacity>

                <View style={styles.signupContainer}>
                  <Text style={styles.signupText}>New to Kisan Cart?</Text>
                  <TouchableOpacity activeOpacity={0.7} onPress={() => navigation.navigate('Register')}>
                    <Text style={styles.signupLink}> Create account</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={handleCloseErrorModal}
        title="Login Failed"
        message={errorMessage}
        buttonText="Try Again"
        onButtonPress={handleCloseErrorModal}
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
    overflow: 'hidden',
  },

  // Hero
  hero: {
    paddingHorizontal: p(6),
    marginBottom: p(20),
  },
  blob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.45)' },
  blobTop: { width: p(240), height: p(240), top: -p(70), right: -p(80) },
  blobLeft: { width: p(200), height: p(200), bottom: -p(60), left: -p(80) },
  heroBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoCard: {
    width: p(56),
    height: p(56),
    borderRadius: p(16),
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(14),
    borderWidth: 1,
    borderColor: 'rgba(12, 131, 31, 0.08)',
    shadowColor: '#0C831F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  logoImage: { width: p(38), height: p(38) },
  heroTextCol: { flex: 1 },
  heroHeadline: {
    fontSize: p(22),
    lineHeight: p(28),
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
    letterSpacing: -0.3,
  },

  // Centered Card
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
  formSection: {
    width: '100%',
  },
  bottomSection: {
    width: '100%',
    marginTop: p(24),
  },
  title: {
    fontSize: p(24),
    lineHeight: p(30),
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
    marginBottom: p(20),
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#F2F4F3',
    borderRadius: p(12),
    padding: p(4),
    marginBottom: p(22),
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(40),
    borderRadius: p(9),
  },
  modeTabActive: {
    backgroundColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  modeTabText: {
    fontSize: p(13),
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.textMuted,
  },
  modeTabTextActive: {
    color: COLORS.text,
  },
  inputLabel: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginBottom: p(8) },
  mtField: { marginTop: p(16) },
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
  input: {
    flex: 1,
    fontSize: p(14.5),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    paddingVertical: 0,
  },
  errorText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.red, marginTop: p(6) },
  forgotPassword: { alignSelf: 'flex-end', marginTop: p(10), marginBottom: p(18) },
  linkText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(54),
    borderRadius: p(14),
    backgroundColor: COLORS.green,
    shadowColor: COLORS.green,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  },
  loginButtonDisabled: { opacity: 0.7, elevation: 0, shadowOpacity: 0 },
  buttonText: {
    fontSize: p(15.5),
    fontFamily: 'Poppins-Bold',
    color: COLORS.white,
    includeFontPadding: false,
  },
  signupContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: p(18) },
  signupText: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  signupLink: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.green },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: p(18) },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textLight, marginHorizontal: p(14) },
  guestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(50),
    borderRadius: p(14),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  guestButtonText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  // OTP login
  codeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: p(16) },
  resendText: { fontSize: p(12.5), fontFamily: 'Poppins-SemiBold', color: COLORS.green, marginBottom: p(8) },
  resendTextDisabled: { color: COLORS.textLight },
  otpInput: { letterSpacing: p(6), fontFamily: 'Poppins-SemiBold' },
  mtButton: { marginTop: p(20) },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    alignSelf: 'flex-start',
    backgroundColor: COLORS.greenLight,
    borderRadius: p(16),
    paddingHorizontal: p(10),
    paddingVertical: p(4),
    marginBottom: p(14),
  },
  verifiedRowText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  switchModeBtn: { alignSelf: 'center', marginTop: p(16), paddingVertical: p(4) },
  switchModeText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  heroTagline: { fontSize: p(13), lineHeight: p(18), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(2) },
  fieldHint: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(8) },
});

export default LoginScreen;
