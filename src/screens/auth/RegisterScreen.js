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
import { registerUser, clearError, ROLES, sendOtp, verifyOtp } from '../../redux/slices/authSlice';
import { syncGuestCartToServer } from '../../redux/slices/cartSlice';
import { syncGuestWishlistToServer } from '../../redux/slices/wishlistSlice';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../utils/Responsive';
import { COLORS } from '../../utils/theme';
import StatusBarColor from '../../components/StatusBarColor';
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
        <View style={styles.phoneRow}>
          <View style={styles.countryCode}>
            <Text style={styles.countryCodeText}>+91</Text>
          </View>
          {renderInput({
            field: 'phone',
            placeholder: '10-digit mobile number',
            keyboardType: 'number-pad',
            maxLength: 10,
            style: styles.flex1,
            editable: !loading && !phoneVerified && !sendingOtp,
          })}
          {phoneVerified ? (
            <View style={styles.verifiedBadge}>
              <Ionicons name="checkmark-circle" size={p(16)} color={COLORS.green} />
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
        <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {/* Mint-green brand area (matches LoginScreen) */}
            <View style={styles.hero}>
              <View style={[styles.blob, styles.blobTop]} />
              <View style={[styles.blob, styles.blobLeft]} />

              <View style={styles.topBar}>
                <View style={styles.brandRow}>
                  <View style={styles.topBadge}>
                    <Text style={styles.topBadgeText}>K</Text>
                  </View>
                  <Text style={styles.brandName}>Kisan Cart</Text>
                </View>
                <TouchableOpacity style={styles.signInPill} onPress={() => navigation.navigate('Login')} activeOpacity={0.8}>
                  <Text style={styles.signInPillText}>Sign in</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.heroBannerRow}>
                <View style={styles.logoCard}>
                  <Image source={require('../../assets/logo_color.png')} style={styles.logoImage} resizeMode="contain" />
                </View>
                <View style={styles.heroTextCol}>
                  <Text style={styles.heroEyebrow}>JOINING IS FREE</Text>
                  <Text style={styles.heroHeadline}>Create your KisanCart account</Text>
                </View>
              </View>
            </View>

            {/* Form sheet */}
            <View style={styles.sheet}>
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
                      <Text style={[styles.roleTitle, selected && styles.roleTitleSelected]} numberOfLines={1}>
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
                  <Text style={styles.buttonText}>Create my account</Text>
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
  scrollContent: { flexGrow: 1 },

  // Hero (matches LoginScreen)
  hero: {
    paddingHorizontal: p(20),
    paddingTop: p(16),
    paddingBottom: p(26),
    overflow: 'hidden',
  },
  blob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.35)' },
  blobTop: { width: p(220), height: p(220), top: -p(80), right: -p(70) },
  blobLeft: { width: p(160), height: p(160), bottom: -p(40), left: -p(60) },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: p(20),
  },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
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
  signInPill: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    paddingHorizontal: p(16),
    paddingVertical: p(6),
    borderRadius: p(18),
  },
  signInPillText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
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
  heroHeadline: { fontSize: p(18), lineHeight: p(24), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(2) },

  // Sheet
  sheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: p(28),
    borderTopRightRadius: p(28),
    paddingHorizontal: p(20),
    paddingTop: p(22),
    paddingBottom: p(36),
  },
  fieldBlock: { marginBottom: p(14) },
  inputLabel: { fontSize: p(13), lineHeight: p(18), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginBottom: p(6) },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    height: p(50),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: p(12),
    backgroundColor: '#FAFAFA',
    paddingHorizontal: p(12),
  },
  inputFocused: { borderColor: COLORS.green, backgroundColor: COLORS.white },
  inputError: { borderColor: COLORS.red, backgroundColor: '#FFF7F8' },
  input: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-Regular', color: COLORS.text, paddingVertical: 0 },
  errorText: { fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.red, marginTop: p(4) },
  hint: { fontSize: p(11.5), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(5) },
  linkText: { fontFamily: 'Poppins-SemiBold', color: COLORS.green },

  // Roles
  roleRow: { flexDirection: 'row', gap: p(8) },
  roleCard: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: p(12),
    backgroundColor: COLORS.white,
    padding: p(10),
  },
  roleCardSelected: { borderColor: COLORS.green, backgroundColor: COLORS.greenLight },
  roleTitle: { fontSize: p(12.5), lineHeight: p(17), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginTop: p(6) },
  roleTitleSelected: { color: COLORS.greenDark },
  roleSub: { fontSize: p(10.5), lineHeight: p(14), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(1) },
  roleCheck: {
    position: 'absolute',
    top: p(7),
    right: p(7),
    width: p(15),
    height: p(15),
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
    borderRadius: p(10),
    padding: p(10),
    marginTop: p(10),
    marginBottom: p(16),
  },
  roleNoteText: { flex: 1, fontSize: p(12), lineHeight: p(17), fontFamily: 'Poppins-Regular', color: COLORS.text },

  // Phone + OTP
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  countryCode: {
    height: p(50),
    paddingHorizontal: p(12),
    borderRadius: p(12),
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryCodeText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  sendCodeBtn: {
    height: p(50),
    minWidth: p(92),
    paddingHorizontal: p(12),
    borderRadius: p(12),
    borderWidth: 1.5,
    borderColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendCodeText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  verifiedBadge: {
    height: p(50),
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    paddingHorizontal: p(10),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
  },
  verifiedText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  otpRow: { flexDirection: 'row', alignItems: 'center', gap: p(8), marginTop: p(10) },
  otpInput: { letterSpacing: p(4), fontFamily: 'Poppins-SemiBold' },
  verifyBtn: {
    height: p(50),
    minWidth: p(92),
    paddingHorizontal: p(14),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyText: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.white },
  btnDisabled: { opacity: 0.5 },

  // Actions
  terms: { fontSize: p(12), lineHeight: p(18), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginBottom: p(14) },
  termsBold: { fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  registerButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: p(50),
    borderRadius: p(12),
    backgroundColor: COLORS.greenDark,
  },
  registerButtonDisabled: { opacity: 0.6 },
  buttonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: p(10), marginVertical: p(16) },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  loginButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: p(50),
    borderRadius: p(12),
    borderWidth: 1.5,
    borderColor: COLORS.greenDark,
  },
  loginButtonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.greenDark },
});

export default RegisterScreen;
