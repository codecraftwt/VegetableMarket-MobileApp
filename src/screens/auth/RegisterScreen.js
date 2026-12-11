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
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { registerUser, clearError, ROLES, resendVerificationEmail } from '../../redux/slices/authSlice';
import { fontSizes } from '../../utils/fonts';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../utils/Responsive';
import { COLORS } from '../../utils/theme';
import StatusBarColor from '../../components/StatusBarColor';
import SuccessModal from '../../components/SuccessModal';
import ErrorModal from '../../components/ErrorModal';

const RegisterScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const { loading, error, token } = useSelector(state => state.auth);
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: '',
    password: '',
    confirmPassword: '',
  });
  const [isFocused, setIsFocused] = useState({
    name: false,
    email: false,
    phone: false,
    role: false,
    password: false,
    confirmPassword: false,
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const hasNavigated = useRef(false);

  // Get roles from the auth slice in display order: Customer, Farmer, Delivery Boy
  const ROLE_ORDER = ['Customer', 'Farmer', 'Delivery Boy'];
  const roles = Object.values(ROLES)
    .map(role => role.name)
    .sort((a, b) => ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b));

  // After registration, send verification email and navigate to email verification screen
  useEffect(() => {
    // In updated flow, register no longer sets isLoggedIn true; rely on token presence
    if (token && !hasNavigated.current) {
      hasNavigated.current = true;
      
      // Automatically send verification email after successful registration
      dispatch(resendVerificationEmail()).catch(error => {
        // If sending fails here, EmailVerificationScreen will handle it
        console.log('Failed to send verification email during registration:', error);
      });
      
      // Navigate to EmailVerification screen after a short delay
      setTimeout(() => {
        navigation.replace('EmailVerification');
      }, 300);
    }
  }, [token, navigation, dispatch]);

  // Handle registration errors
  useEffect(() => {
    if (error) {
      // Handle different error formats
      let displayError = error;
      if (typeof error === 'object' && error !== null) {
        displayError = error.message || error.error || JSON.stringify(error);
      }
      
      setErrorMessage(displayError);
      setShowErrorModal(true);
      dispatch(clearError());
    }
  }, [error, dispatch]);

  const validateForm = () => {
    const newErrors = {};

    // Name validation
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters';
    } else if (formData.name.trim().length > 50) {
      newErrors.name = 'Name must be less than 50 characters';
    } else if (!/^[a-zA-Z\s]+$/.test(formData.name.trim())) {
      newErrors.name = 'Name can only contain letters and spaces';
    }

    // Email validation
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = 'Please enter a valid email address';
    } else if (formData.email.trim().length > 100) {
      newErrors.email = 'Email must be less than 100 characters';
    }

    // Phone validation
    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!/^\d{10}$/.test(formData.phone)) {
      newErrors.phone = 'Please enter a valid 10-digit phone number';
    }

    // Role validation
    if (!formData.role) {
      newErrors.role = 'Please select a role';
    }

    // Password validation
    if (!formData.password.trim()) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    } else if (formData.password.length > 50) {
      newErrors.password = 'Password must be less than 50 characters';
    } else if (!/(?=.*[a-z])/.test(formData.password)) {
      newErrors.password = 'Password must contain at least one lowercase letter';
    } else if (!/(?=.*[A-Z])/.test(formData.password)) {
      newErrors.password = 'Password must contain at least one uppercase letter';
    } else if (!/(?=.*\d)/.test(formData.password)) {
      newErrors.password = 'Password must contain at least one number';
    } else if (!/(?=.*[@$!%*?&])/.test(formData.password)) {
      newErrors.password = 'Password must contain at least one special character (@$!%*?&)';
    }

    // Confirm Password validation
    if (!formData.confirmPassword.trim()) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRegister = async () => {
    if (!validateForm()) {
      return;
    }

    // Reset navigation flag for new registration attempt
    hasNavigated.current = false;
    
    // Dispatch the register action
    dispatch(registerUser(formData))
      .unwrap()
      .then((result) => {
        console.log('✅ [RegisterScreen] Registration successful:', result);
      })
      .catch((error) => {
        console.error('❌ [RegisterScreen] Registration failed:', error);
        });
  };

  const handleFocus = field => {
    setIsFocused({ ...isFocused, [field]: true });
    setErrors({ ...errors, [field]: null });
  };

  const handleBlur = field => {
    setIsFocused({ ...isFocused, [field]: false });
  };

  const handleInputChange = (field, value) => {
    let processedValue = value;
    
    // Field-specific input processing
    if (field === 'phone') {
      // Only allow numbers and limit to 10 digits
      processedValue = value.replace(/[^0-9]/g, '').slice(0, 10);
    } else if (field === 'name') {
      // Only allow letters and spaces, limit length
      processedValue = value.replace(/[^a-zA-Z\s]/g, '').slice(0, 50);
    } else if (field === 'email') {
      // No spaces allowed in email (autocomplete often appends one), limit length
      processedValue = value.replace(/\s/g, '').slice(0, 100);
    } else if (field === 'password' || field === 'confirmPassword') {
      // Limit password length
      processedValue = value.slice(0, 50);
    }
    
    setFormData({ ...formData, [field]: processedValue });
    
    if (errors[field]) {
      setErrors({ ...errors, [field]: null });
    }
  };

  const handleRoleSelect = (role) => {
    setFormData({ ...formData, role });
    setShowRoleDropdown(false);
    setErrors({ ...errors, role: null });
  };

  const handleSuccessModalClose = () => {};

  const handleErrorModalClose = () => {
    setShowErrorModal(false);
    setErrorMessage('');
  };

  // Icons for the role cards (values come from ROLES, unchanged)
  const ROLE_ICONS = { Customer: 'cart-outline', Farmer: 'leaf-outline', 'Delivery Boy': 'bicycle-outline' };

  // Render helper (plain function, not a component) so inputs keep focus while typing
  const renderField = ({ field, label, icon, placeholder, secure, show, onToggle, ...inputProps }) => (
    <View style={styles.fieldBlock}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          isFocused[field] && styles.inputFocused,
          errors[field] && styles.inputError,
        ]}
      >
        <Ionicons name={icon} size={p(18)} color={isFocused[field] ? COLORS.green : COLORS.textMuted} />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textLight}
          value={formData[field]}
          onChangeText={(text) => handleInputChange(field, text)}
          onFocus={() => handleFocus(field)}
          onBlur={() => handleBlur(field)}
          editable={!loading}
          secureTextEntry={secure ? !show : false}
          {...inputProps}
        />
        {secure && (
          <TouchableOpacity onPress={onToggle} activeOpacity={0.7} hitSlop={8}>
            <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={p(19)} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>
      {errors[field] && <Text style={styles.errorText}>{errors[field]}</Text>}
    </View>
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
                  <Text style={styles.heroEyebrow}>FRESH. FAST. LOCAL.</Text>
                  <Text style={styles.heroHeadline}>Farm-fresh groceries, delivered fast</Text>
                </View>
              </View>
            </View>

            {/* Form sheet */}
            <View style={styles.sheet}>
              <View style={styles.welcomeBadge}>
                <Text style={styles.welcomeBadgeText}>CREATE ACCOUNT</Text>
              </View>
              <Text style={styles.title}>Create your account</Text>
              <Text style={styles.subtitle}>It only takes a minute</Text>

              {renderField({
                field: 'name',
                label: 'Full name',
                icon: 'person-outline',
                placeholder: 'Enter your full name',
                autoCapitalize: 'words',
                autoCorrect: false,
              })}

              {renderField({
                field: 'email',
                label: 'Email address',
                icon: 'mail-outline',
                placeholder: 'Enter your email',
                keyboardType: 'email-address',
                autoCapitalize: 'none',
                autoCorrect: false,
              })}

              {renderField({
                field: 'phone',
                label: 'Phone number',
                icon: 'call-outline',
                placeholder: '10-digit mobile number',
                keyboardType: 'phone-pad',
                maxLength: 10,
              })}

              {/* Role selection */}
              <View style={styles.fieldBlock}>
                <Text style={styles.inputLabel}>Register as</Text>
                <View style={styles.roleRow}>
                  {roles.map((role) => {
                    const selected = formData.role === role;
                    return (
                      <TouchableOpacity
                        key={role}
                        style={[styles.roleCard, selected && styles.roleCardSelected, errors.role && !formData.role && styles.roleCardError]}
                        onPress={() => handleRoleSelect(role)}
                        activeOpacity={0.8}
                        disabled={loading}
                      >
                        <View style={[styles.roleIcon, selected && styles.roleIconSelected]}>
                          <Ionicons
                            name={ROLE_ICONS[role] || 'person-outline'}
                            size={p(18)}
                            color={selected ? COLORS.white : COLORS.green}
                          />
                        </View>
                        <Text style={[styles.roleText, selected && styles.roleTextSelected]} numberOfLines={1}>
                          {role}
                        </Text>
                        {selected && (
                          <View style={styles.roleCheck}>
                            <Ionicons name="checkmark" size={p(10)} color={COLORS.white} />
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {errors.role && <Text style={styles.errorText}>{errors.role}</Text>}
              </View>

              {renderField({
                field: 'password',
                label: 'Password',
                icon: 'lock-closed-outline',
                placeholder: 'Create a password',
                secure: true,
                show: showPassword,
                onToggle: () => setShowPassword(!showPassword),
              })}
              {!errors.password && (
                <Text style={styles.hint}>8+ characters with upper & lowercase, a number and a symbol (@$!%*?&)</Text>
              )}

              {formData.password.length >= 5 &&
                renderField({
                  field: 'confirmPassword',
                  label: 'Confirm password',
                  icon: 'shield-checkmark-outline',
                  placeholder: 'Re-enter your password',
                  secure: true,
                  show: showConfirmPassword,
                  onToggle: () => setShowConfirmPassword(!showConfirmPassword),
                  returnKeyType: 'done',
                  onSubmitEditing: handleRegister,
                  maxLength: 50,
                })}

              <TouchableOpacity
                style={[styles.registerButton, loading && styles.registerButtonDisabled]}
                onPress={handleRegister}
                activeOpacity={0.85}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <>
                    <Text style={styles.buttonText}>Create account</Text>
                    <Ionicons name="arrow-forward" size={p(18)} color={COLORS.white} />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.loginContainer}>
                <Text style={styles.loginText}>Already have an account?</Text>
                <TouchableOpacity activeOpacity={0.7} onPress={() => navigation.navigate('Login')}>
                  <Text style={styles.loginLink}> Sign in</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.footerTagline}>Fresh groceries. Fair prices. Fast delivery.</Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        title="Account Created Successfully!"
        message="Your account has been created successfully. You can now sign in to access the fresh vegetable marketplace."
        buttonText="Got it"
        closeOnBackdropPress={false}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={handleErrorModalClose}
        title="Registration Failed"
        message={errorMessage}
        buttonText="OK"
        onButtonPress={handleErrorModalClose}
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
    paddingHorizontal: p(22),
    paddingTop: p(24),
    paddingBottom: p(36),
  },
  welcomeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.customerHeader,
    borderRadius: p(6),
    paddingHorizontal: p(10),
    paddingVertical: p(4),
    marginBottom: p(10),
  },
  welcomeBadgeText: { fontSize: p(10), letterSpacing: 0.8, fontFamily: 'Poppins-Bold', color: COLORS.green },
  title: { fontSize: p(24), fontFamily: 'Poppins-Bold', color: COLORS.text },
  subtitle: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginBottom: p(18) },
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
  hint: {
    fontSize: p(11),
    lineHeight: p(16),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    marginTop: -p(8),
    marginBottom: p(14),
  },

  // Roles
  roleRow: { flexDirection: 'row', gap: p(8) },
  roleCard: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: p(14),
    backgroundColor: '#FAFAFA',
    paddingVertical: p(12),
    paddingHorizontal: p(4),
  },
  roleCardSelected: { borderColor: COLORS.green, backgroundColor: COLORS.greenLight },
  roleCardError: { borderColor: COLORS.red },
  roleIcon: {
    width: p(36),
    height: p(36),
    borderRadius: p(18),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(6),
  },
  roleIconSelected: { backgroundColor: COLORS.green },
  roleText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  roleTextSelected: { color: COLORS.green },
  roleCheck: {
    position: 'absolute',
    top: p(6),
    right: p(6),
    width: p(16),
    height: p(16),
    borderRadius: p(8),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Actions
  registerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(52),
    borderRadius: p(14),
    backgroundColor: COLORS.green,
    marginTop: p(6),
  },
  registerButtonDisabled: { opacity: 0.7 },
  buttonText: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.white },
  loginContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: p(18) },
  loginText: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  loginLink: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.green },
  footerTagline: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textLight, textAlign: 'center', marginTop: p(22) },
});

export default RegisterScreen;
