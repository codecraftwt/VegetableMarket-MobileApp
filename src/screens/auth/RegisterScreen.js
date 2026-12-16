import React, { useState, useEffect, useRef } from 'react';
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
import { useNavigation, useRoute } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { registerUser, clearError, ROLES, sendOtp, verifyOtp } from '../../redux/slices/authSlice';
import { syncGuestCartToServer } from '../../redux/slices/cartSlice';
import { syncGuestWishlistToServer } from '../../redux/slices/wishlistSlice';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../utils/Responsive';
import { COLORS } from '../../utils/theme';
import StatusBarColor from '../../components/StatusBarColor';
import useSmsOtp from '../../hooks/useSmsOtp';
import ErrorModal from '../../components/ErrorModal';

// Role cards, in display order. `role` values match ROLES names (mapped to role_id in registerUser)
const ROLE_OPTIONS = [
  { role: ROLES.CUSTOMER.name, title: 'Customer', sub: 'Buy fresh produce', icon: 'cart-outline' },
  { role: ROLES.FARMER.name, title: 'Farmer', sub: 'Sell your harvest', icon: 'leaf-outline' },
  { role: ROLES.DELIVERY_BOY.name, title: 'Delivery partner', sub: 'Deliver orders', icon: 'bicycle-outline' },
];

const ROLE_NOTES = {
  [ROLES.CUSTOMER.name]: 'Shop farm-fresh vegetables and fruits, delivered to your door.',
  [ROLES.FARMER.name]: 'After signing up, add your farm details and your first products from your farmer dashboard.',
  [ROLES.DELIVERY_BOY.name]: 'After signing up, you can see and deliver orders assigned to you.',
};

const OTP_LENGTH = 6;

const RegisterScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const { loading, error } = useSelector(state => state.auth);

  // Login's "Register as a partner" opens this with { role: 'Farmer' }
  const initialRole = ROLE_OPTIONS.some(o => o.role === route.params?.role) ? route.params.role : ROLES.CUSTOMER.name;

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: initialRole,
    password: '',
    confirmPassword: '',
  });
  const [focused, setFocused] = useState(null);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // OTP state: challenge from otp/send, verification token from otp/verify
  const [otp, setOtp] = useState('');
  const [challenge, setChallenge] = useState(null);
  const [verification, setVerification] = useState(null); // { token, phone, expiresAt }
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const resendTimer = useRef(null);

  const phoneVerified = !!verification && verification.phone === formData.phone;

  // Resend countdown
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    resendTimer.current = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(resendTimer.current);
  }, [resendIn]);

  // Registration errors from the slice
  useEffect(() => {
    if (!error) return;
    const message = typeof error === 'object' ? error.message || error.error || JSON.stringify(error) : error;
    // Token expired or rejected: ask the user to verify the number again
    if (/verify your (mobile )?number again/i.test(message)) resetPhoneVerification();
    setErrors(prev => ({ ...prev, ...(/number|mobile|phone/i.test(message) ? { phone: message } : {}) }));
    showError(message);
    dispatch(clearError());
  }, [error, dispatch]);

  const showError = message => {
    setErrorMessage(message);
    setShowErrorModal(true);
  };

  const resetPhoneVerification = () => {
    setChallenge(null);
    setVerification(null);
    setOtp('');
    setResendIn(0);
  };

  const setField = (field, value) => {
    let v = value;
    if (field === 'phone') v = value.replace(/[^0-9]/g, '').slice(0, 10);
    else if (field === 'name') v = value.replace(/[^a-zA-Z\s]/g, '').slice(0, 50);
    else if (field === 'email') v = value.replace(/\s/g, '').slice(0, 100);
    else if (field === 'password' || field === 'confirmPassword') v = value.slice(0, 50);

    // Editing the number cancels any code sent / verification done for the old number
    if (field === 'phone' && v !== formData.phone && (challenge || verification)) resetPhoneVerification();

    setFormData(prev => ({ ...prev, [field]: v }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }));
  };

  // ---- OTP ----
  const handleSendCode = async () => {
    if (!/^[6-9]\d{9}$/.test(formData.phone)) {
      setErrors(prev => ({ ...prev, phone: 'Please enter a valid 10-digit mobile number.' }));
      return;
    }
    setSendingOtp(true);
    try {
      const data = await dispatch(sendOtp({ purpose: 'register', phone: formData.phone })).unwrap();
      setChallenge(data?.challenge);
      setVerification(null);
      setOtp('');
      setResendIn(Number(data?.resend_in) || 30);
      setErrors(prev => ({ ...prev, phone: null, otp: null }));
    } catch (message) {
      setErrors(prev => ({ ...prev, phone: message }));
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyCode = async (code = otp) => {
    if (code.length !== OTP_LENGTH) {
      setErrors(prev => ({ ...prev, otp: `Enter the ${OTP_LENGTH}-digit code` }));
      return;
    }
    setVerifyingOtp(true);
    try {
      const data = await dispatch(verifyOtp({ purpose: 'register', challenge, otp: code })).unwrap();
      if (!data?.verification_token) throw new Error('Could not verify the code. Please try again.');
      setVerification({
        token: data.verification_token,
        phone: formData.phone,
        expiresAt: data.expires_in ? Date.now() + Number(data.expires_in) * 1000 : null,
      });
      setErrors(prev => ({ ...prev, otp: null, phone: null }));
    } catch (e) {
      const message = typeof e === 'string' ? e : e?.message;
      // Expired / too many tries / already used: a new code is needed
      if (/new code|ask for a new/i.test(message || '')) setOtp('');
      setErrors(prev => ({ ...prev, otp: message }));
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleOtpChange = value => {
    const code = value.replace(/[^0-9]/g, '').slice(0, OTP_LENGTH);
    setOtp(code);
    if (errors.otp) setErrors(prev => ({ ...prev, otp: null }));
    if (code.length === OTP_LENGTH) handleVerifyCode(code);
  };

  // Android: auto-read the OTP SMS (user taps Allow) and verify
  useSmsOtp(!verification ? challenge : null, handleOtpChange, OTP_LENGTH);

  // ---- Submit ----
  const validateForm = () => {
    const e = {};
    const name = formData.name.trim();
    if (!name) e.name = 'Name is required';
    else if (name.length < 2) e.name = 'Name must be at least 2 characters';

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) e.email = 'Please enter a valid email address';

    if (!/^[6-9]\d{9}$/.test(formData.phone)) e.phone = 'Please enter a valid 10-digit mobile number.';
    else if (!phoneVerified) e.phone = 'Please verify your mobile number with the SMS code.';

    const pw = formData.password;
    if (!pw) e.password = 'Password is required';
    else if (pw.length < 8) e.password = 'Password must be at least 8 characters';
    else if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw) || !/[@$!%*?&]/.test(pw)) {
      e.password = 'Use upper & lowercase letters, a number and a symbol (@$!%*?&)';
    }

    if (!formData.confirmPassword) e.confirmPassword = 'Please confirm your password';
    else if (formData.confirmPassword !== pw) e.confirmPassword = 'Passwords do not match';

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const goToRoleHome = user => {
    const roleId = user?.role_id;
    if (roleId === ROLES.FARMER.id) {
      navigation.reset({ index: 0, routes: [{ name: 'FarmerApp' }] });
    } else if (roleId === ROLES.DELIVERY_BOY.id) {
      navigation.reset({ index: 0, routes: [{ name: 'DeliveryApp' }] });
    } else {
      // Customers keep what they added to the cart / wishlist as a guest
      dispatch(syncGuestCartToServer());
      dispatch(syncGuestWishlistToServer());
      navigation.reset({ index: 0, routes: [{ name: 'App' }] });
    }
  };

  const handleRegister = async () => {
    if (!validateForm()) return;

    if (verification?.expiresAt && Date.now() > verification.expiresAt) {
      resetPhoneVerification();
      setErrors(prev => ({ ...prev, phone: 'Verification expired. Please verify your number again.' }));
      return;
    }

    try {
      const result = await dispatch(
        registerUser({ ...formData, verificationToken: verification.token }),
      ).unwrap();
      goToRoleHome(result?.data?.user);
    } catch (e) {
      // Shown by the error effect above
    }
  };

  // ---- Render helpers (plain functions so inputs keep focus while typing) ----
  const renderInput = ({ field, icon, placeholder, secure, show, onToggle, style, ...inputProps }) => (
    <View style={[styles.inputWrap, focused === field && styles.inputFocused, errors[field] && styles.inputError, style]}>
      {icon ? <Ionicons name={icon} size={p(17)} color={focused === field ? COLORS.green : COLORS.textMuted} /> : null}
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textLight}
        value={formData[field]}
        onChangeText={t => setField(field, t)}
        onFocus={() => setFocused(field)}
        onBlur={() => setFocused(null)}
        editable={!loading}
        secureTextEntry={secure ? !show : false}
        {...inputProps}
      />
      {secure && (
        <TouchableOpacity onPress={onToggle} activeOpacity={0.7} hitSlop={8}>
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={p(18)} color={COLORS.textMuted} />
        </TouchableOpacity>
      )}
    </View>
  );

  const renderField = ({ label, ...rest }) => (
    <View style={styles.fieldBlock}>
      <Text style={styles.inputLabel}>{label}</Text>
      {renderInput(rest)}
      {errors[rest.field] ? <Text style={styles.errorText}>{errors[rest.field]}</Text> : null}
    </View>
  );

  const renderPhoneSection = () => {
    const codeSent = !!challenge && !phoneVerified;
    return (
      <View style={styles.fieldBlock}>
        <Text style={styles.inputLabel}>Mobile number</Text>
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
            value={formData.phone}
            onChangeText={t => setField('phone', t)}
            onFocus={() => setFocused('phone')}
            onBlur={() => setFocused(null)}
            keyboardType="number-pad"
            maxLength={10}
            editable={!loading && !phoneVerified && !sendingOtp}
          />
          {phoneVerified ? (
            <View style={styles.verifiedBadge}>
              <Ionicons name="checkmark-circle" size={p(15)} color={COLORS.green} />
              <Text style={styles.verifiedText}>Verified</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.sendCodeBtn, (sendingOtp || resendIn > 0 || loading) && styles.btnDisabled]}
              onPress={handleSendCode}
              disabled={sendingOtp || resendIn > 0 || loading}
              activeOpacity={0.8}
            >
              {sendingOtp ? (
                <ActivityIndicator size="small" color={COLORS.green} />
              ) : (
                <Text style={styles.sendCodeText}>
                  {resendIn > 0 ? `${resendIn}s` : challenge ? 'Resend' : 'Send code'}
                </Text>
              )}
            </TouchableOpacity>
          )}
        </View>

        {errors.phone ? (
          <Text style={styles.errorText}>{errors.phone}</Text>
        ) : phoneVerified ? (
          <TouchableOpacity onPress={resetPhoneVerification} activeOpacity={0.7}>
            <Text style={styles.hint}>
              Number verified. <Text style={styles.linkText}>Change number</Text>
            </Text>
          </TouchableOpacity>
        ) : (
          <Text style={styles.hint}>
            {codeSent ? `Enter the ${OTP_LENGTH}-digit code sent to +91 ${formData.phone}` : `We'll send a ${OTP_LENGTH}-digit code by SMS to check it's yours.`}
          </Text>
        )}

        {/* OTP entry, shown once a code is sent */}
        {codeSent && (
          <View style={styles.otpRow}>
            <View style={[styles.inputWrap, styles.flex1, focused === 'otp' && styles.inputFocused, errors.otp && styles.inputError]}>
              <Ionicons name="keypad-outline" size={p(17)} color={focused === 'otp' ? COLORS.green : COLORS.textMuted} />
              <TextInput
                style={[styles.input, styles.otpInput]}
                placeholder="Enter code"
                placeholderTextColor={COLORS.textLight}
                value={otp}
                onChangeText={handleOtpChange}
                onFocus={() => setFocused('otp')}
                onBlur={() => setFocused(null)}
                keyboardType="number-pad"
                maxLength={OTP_LENGTH}
                textContentType="oneTimeCode"
                autoComplete="sms-otp"
                editable={!verifyingOtp}
              />
            </View>
            <TouchableOpacity
              style={[styles.verifyBtn, (verifyingOtp || otp.length !== OTP_LENGTH) && styles.btnDisabled]}
              onPress={() => handleVerifyCode()}
              disabled={verifyingOtp || otp.length !== OTP_LENGTH}
              activeOpacity={0.85}
            >
              {verifyingOtp ? <ActivityIndicator size="small" color={COLORS.white} /> : <Text style={styles.verifyText}>Verify</Text>}
            </TouchableOpacity>
          </View>
        )}
        {codeSent && errors.otp ? <Text style={styles.errorText}>{errors.otp}</Text> : null}
      </View>
    );
  };

  return (
    <>
      <StatusBarColor color={COLORS.customerHeader} barStyle="dark-content" />
      <View style={styles.container}>
        <KeyboardAvoidingView style={styles.flex1}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Math.max(insets.bottom + p(20), p(32)) },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            automaticallyAdjustKeyboardInsets
          >
            <View style={[styles.blob, styles.blobTop]} />
            <View style={[styles.blob, styles.blobLeft]} />

            {/* Mint-green brand area (matches LoginScreen) */}
            <View style={styles.hero}>
              <View style={styles.heroBannerRow}>
                <View style={styles.logoCard}>
                  <Image source={require('../../assets/logo_color.png')} style={styles.logoImage} resizeMode="contain" />
                </View>
                <View style={styles.heroTextCol}>
                  <Text style={styles.heroEyebrow}>JOINING IS FREE</Text>
                  <Text style={styles.heroHeadline}>Create account</Text>
                </View>
                <TouchableOpacity style={styles.signInPill} onPress={() => navigation.navigate('Login')} activeOpacity={0.8}>
                  <Text style={styles.signInPillText}>Sign in</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Centered floating card */}
            <View style={styles.card}>
              {/* Role */}
              <Text style={styles.inputLabel}>I want to join as</Text>
              <View style={styles.roleRow}>
                {ROLE_OPTIONS.map(opt => {
                  const selected = formData.role === opt.role;
                  return (
                    <TouchableOpacity
                      key={opt.role}
                      style={[styles.roleCard, selected && styles.roleCardSelected]}
                      onPress={() => setFormData(prev => ({ ...prev, role: opt.role }))}
                      activeOpacity={0.8}
                      disabled={loading}
                    >
                      <Ionicons name={opt.icon} size={p(18)} color={selected ? COLORS.green : COLORS.textMuted} />
                      <Text style={[styles.roleTitle, selected && styles.roleTitleSelected]} numberOfLines={2}>
                        {opt.title}
                      </Text>
                      <Text style={styles.roleSub} numberOfLines={2}>{opt.sub}</Text>
                      {selected && (
                        <View style={styles.roleCheck}>
                          <Ionicons name="checkmark" size={p(9)} color={COLORS.white} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={styles.roleNote}>
                <Ionicons name="checkmark" size={p(14)} color={COLORS.green} />
                <Text style={styles.roleNoteText}>{ROLE_NOTES[formData.role]}</Text>
              </View>

              {renderField({
                field: 'name',
                label: 'Full name',
                icon: 'person-outline',
                placeholder: 'Your full name',
                autoCapitalize: 'words',
                autoCorrect: false,
              })}

              {renderField({
                field: 'email',
                label: 'Email address (optional)',
                icon: 'mail-outline',
                placeholder: 'For updates and receipts',
                keyboardType: 'email-address',
                autoCapitalize: 'none',
                autoCorrect: false,
              })}

              {renderPhoneSection()}

              {renderField({
                field: 'password',
                label: 'Password',
                icon: 'lock-closed-outline',
                placeholder: 'At least 8 characters',
                secure: true,
                show: showPassword,
                onToggle: () => setShowPassword(v => !v),
              })}

              {renderField({
                field: 'confirmPassword',
                label: 'Confirm password',
                icon: 'lock-closed-outline',
                placeholder: 'Repeat password',
                secure: true,
                show: showConfirmPassword,
                onToggle: () => setShowConfirmPassword(v => !v),
                returnKeyType: 'done',
                onSubmitEditing: handleRegister,
              })}

              <Text style={styles.terms}>
                By creating an account you agree to our <Text style={styles.termsBold}>Terms</Text> and{' '}
                <Text style={styles.termsBold}>Privacy policy</Text>.
              </Text>

              <TouchableOpacity
                style={[styles.registerButton, (loading || !phoneVerified) && styles.registerButtonDisabled]}
                onPress={handleRegister}
                activeOpacity={0.85}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <>
                    <Text style={styles.buttonText}>Create my account</Text>
                    <Ionicons name="arrow-forward-circle-outline" size={p(20)} color={COLORS.white} />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>Already have an account?</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity style={styles.loginButton} onPress={() => navigation.navigate('Login')} activeOpacity={0.85}>
                <Text style={styles.loginButtonText}>Log in instead</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Registration Failed"
        message={errorMessage}
        buttonText="OK"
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
    paddingTop: p(18),
    paddingBottom: p(32),
    overflow: 'hidden',
  },

  // Hero (matches LoginScreen)
  hero: {
    paddingHorizontal: p(6),
    marginBottom: p(18),
  },
  blob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.45)' },
  blobTop: { width: p(240), height: p(240), top: -p(70), right: -p(80) },
  blobLeft: { width: p(200), height: p(200), bottom: -p(60), left: -p(80) },
  signInPill: {
    backgroundColor: COLORS.white,
    paddingHorizontal: p(16),
    paddingVertical: p(7),
    borderRadius: p(20),
    borderWidth: 1,
    borderColor: 'rgba(12, 131, 31, 0.12)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  signInPillText: { fontSize: p(12.5), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  heroBannerRow: { flexDirection: 'row', alignItems: 'center' },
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
  heroTextCol: { flex: 1, marginRight: p(8) },
  heroEyebrow: { fontSize: p(10), letterSpacing: 1, fontFamily: 'Poppins-Bold', color: COLORS.green },
  heroHeadline: {
    fontSize: p(21),
    lineHeight: p(27),
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
    letterSpacing: -0.3,
    marginTop: p(1),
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
  inputFocused: { borderColor: COLORS.green, backgroundColor: COLORS.white },
  inputError: { borderColor: COLORS.red, backgroundColor: '#FFF7F8' },
  input: { flex: 1, fontSize: p(14.5), fontFamily: 'Poppins-Regular', color: COLORS.text, paddingVertical: 0 },
  errorText: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.red, marginTop: p(6) },
  hint: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(6) },
  linkText: { fontFamily: 'Poppins-SemiBold', color: COLORS.green },

  // Roles
  roleRow: { flexDirection: 'row', gap: p(10) },
  roleCard: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: p(14),
    backgroundColor: '#FAFAFA',
    padding: p(10),
  },
  roleCardSelected: { borderColor: COLORS.green, backgroundColor: COLORS.greenLight },
  roleTitle: { fontSize: p(12), lineHeight: p(16), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginTop: p(6) },
  roleTitleSelected: { color: COLORS.greenDark },
  roleSub: { fontSize: p(10.5), lineHeight: p(14), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(3) },
  roleCheck: {
    position: 'absolute',
    top: p(8),
    right: p(8),
    width: p(16),
    height: p(16),
    borderRadius: p(8),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: p(8),
    backgroundColor: COLORS.greenLight,
    borderWidth: 1,
    borderColor: 'rgba(12, 131, 31, 0.12)',
    borderRadius: p(12),
    padding: p(12),
    marginTop: p(12),
    marginBottom: p(20),
  },
  roleNoteText: { flex: 1, fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.text },

  // Phone + OTP
  unifiedPhoneWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: p(54),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: p(14),
    backgroundColor: '#F8F9FA',
    paddingRight: p(6),
  },
  countryCodePrefix: {
    paddingHorizontal: p(14),
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryCodeText: { fontSize: p(14.5), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  prefixDivider: {
    width: 1,
    height: p(24),
    backgroundColor: COLORS.border,
    marginRight: p(10),
  },
  sendCodeBtn: {
    height: p(38),
    paddingHorizontal: p(12),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: p(6),
  },
  sendCodeText: { fontSize: p(12.5), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  verifiedBadge: {
    height: p(36),
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    paddingHorizontal: p(10),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    marginLeft: p(6),
  },
  verifiedText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  otpRow: { flexDirection: 'row', alignItems: 'center', gap: p(8), marginTop: p(10) },
  otpInput: { letterSpacing: p(4), fontFamily: 'Poppins-SemiBold' },
  verifyBtn: {
    height: p(54),
    minWidth: p(92),
    paddingHorizontal: p(16),
    borderRadius: p(14),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyText: { fontSize: p(13.5), fontFamily: 'Poppins-Bold', color: COLORS.white },
  btnDisabled: { opacity: 0.5 },

  // Actions
  terms: { fontSize: p(12), lineHeight: p(18), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginBottom: p(16) },
  termsBold: { fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  registerButton: {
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
  registerButtonDisabled: { opacity: 0.6, elevation: 0, shadowOpacity: 0 },
  buttonText: {
    fontSize: p(15.5),
    fontFamily: 'Poppins-Bold',
    color: COLORS.white,
    includeFontPadding: false,
  },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: p(12), marginVertical: p(18) },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  loginButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: p(50),
    borderRadius: p(14),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  loginButtonText: { fontSize: p(14.5), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
});

export default RegisterScreen;
