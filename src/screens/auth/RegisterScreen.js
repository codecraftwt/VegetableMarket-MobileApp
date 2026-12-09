import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  StatusBar,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { registerUser, clearError, ROLES, resendVerificationEmail } from '../../redux/slices/authSlice';
import { fontSizes } from '../../utils/fonts';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../utils/Responsive';
import { COLORS } from '../../utils/theme';
import { setStatusBarSpacerColor, DEFAULT_STATUS_BAR_COLOR } from '../../components/StatusBarSpacer';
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

  // Get roles from the auth slice
  const roles = Object.values(ROLES).map(role => role.name);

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
      // Allow email characters, limit length
      processedValue = value.slice(0, 100);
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

  useFocusEffect(
    useCallback(() => {
      const applyGreen = () => {
        setStatusBarSpacerColor(COLORS.green);
        StatusBar.setBarStyle('light-content');
        if (Platform.OS === 'android') {
          StatusBar.setBackgroundColor(COLORS.green);
        }
      };

      applyGreen();
      const rafId = requestAnimationFrame(applyGreen);
      const timerId = setTimeout(applyGreen, 50);

      return () => {
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
        setStatusBarSpacerColor(null);
        if (Platform.OS === 'android') {
          StatusBar.setBackgroundColor(DEFAULT_STATUS_BAR_COLOR);
        }
      };
    }, []),
  );

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.green} />
      <View style={styles.container}>
        <KeyboardAvoidingView
          style={styles.content}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Top Brand Header */}
          <View style={styles.topHeader}>
            <View style={styles.brandRow}>
              <View style={styles.brandBadge}>
                <Text style={styles.brandBadgeText}>K</Text>
              </View>
              <Text style={styles.brandName}>Kisan Cart</Text>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.formContainer}>
              <Text style={styles.title}>Create your account</Text>
              <Text style={styles.subtitle}>
                Join Kisan Cart for farm-fresh groceries delivered fast
              </Text>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Full name</Text>
                <TextInput
                  style={[
                    styles.input,
                    isFocused.name && styles.inputFocused,
                    errors.name && styles.inputError,
                  ]}
                  placeholder="Enter your full name"
                  placeholderTextColor={COLORS.textLight}
                  value={formData.name}
                  onChangeText={(text) => handleInputChange('name', text)}
                  onFocus={() => handleFocus('name')}
                  onBlur={() => handleBlur('name')}
                  autoCapitalize="words"
                  autoCorrect={false}
                  editable={!loading}
                />
                {errors.name && (
                  <Text style={styles.errorText}>{errors.name}</Text>
                )}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Email address</Text>
                <TextInput
                  style={[
                    styles.input,
                    isFocused.email && styles.inputFocused,
                    errors.email && styles.inputError,
                  ]}
                  placeholder="Enter your email"
                  placeholderTextColor={COLORS.textLight}
                  value={formData.email}
                  onChangeText={(text) => handleInputChange('email', text)}
                  onFocus={() => handleFocus('email')}
                  onBlur={() => handleBlur('email')}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
                {errors.email && (
                  <Text style={styles.errorText}>{errors.email}</Text>
                )}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Phone number</Text>
                <TextInput
                  style={[
                    styles.input,
                    isFocused.phone && styles.inputFocused,
                    errors.phone && styles.inputError,
                  ]}
                  placeholder="Enter your phone number"
                  placeholderTextColor={COLORS.textLight}
                  value={formData.phone}
                  onChangeText={(text) => handleInputChange('phone', text)}
                  onFocus={() => handleFocus('phone')}
                  onBlur={() => handleBlur('phone')}
                  keyboardType="phone-pad"
                  editable={!loading}
                  maxLength={10}
                />
                {errors.phone && (
                  <Text style={styles.errorText}>{errors.phone}</Text>
                )}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Register as</Text>
                <TouchableOpacity
                  style={[
                    styles.input,
                    styles.roleInput,
                    isFocused.role && styles.inputFocused,
                    errors.role && styles.inputError,
                  ]}
                  onPress={() => setShowRoleDropdown(!showRoleDropdown)}
                  activeOpacity={0.8}
                >
                  <Text style={[
                    styles.roleText,
                    !formData.role && styles.placeholderText
                  ]}>
                    {formData.role || 'Select your role'}
                  </Text>
                  <Icon
                    name={showRoleDropdown ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={COLORS.textMuted}
                  />
                </TouchableOpacity>
                {showRoleDropdown && (
                  <View style={styles.dropdown}>
                    {roles.map((role) => (
                      <TouchableOpacity
                        key={role}
                        style={styles.dropdownItem}
                        onPress={() => handleRoleSelect(role)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.dropdownItemText}>{role}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                {errors.role && (
                  <Text style={styles.errorText}>{errors.role}</Text>
                )}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Password</Text>
                <View style={styles.passwordInputWrapper}>
                  <TextInput
                    style={[
                      styles.input,
                      styles.passwordInput,
                      isFocused.password && styles.inputFocused,
                      errors.password && styles.inputError,
                    ]}
                    placeholder="Enter your password"
                    placeholderTextColor={COLORS.textLight}
                    value={formData.password}
                    onChangeText={(text) => handleInputChange('password', text)}
                    onFocus={() => handleFocus('password')}
                    onBlur={() => handleBlur('password')}
                    secureTextEntry={!showPassword}
                    editable={!loading}
                  />
                  <TouchableOpacity
                    style={styles.eyeIcon}
                    onPress={() => setShowPassword(!showPassword)}
                    activeOpacity={0.7}
                  >
                    <Icon
                      name={showPassword ? 'eye-slash' : 'eye'}
                      size={18}
                      color={COLORS.textMuted}
                    />
                  </TouchableOpacity>
                </View>
                {errors.password && (
                  <Text style={styles.errorText}>{errors.password}</Text>
                )}
              </View>

              {formData.password.length >= 5 && (
                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Confirm password</Text>
                  <View style={styles.passwordInputWrapper}>
                    <TextInput
                      style={[
                        styles.input,
                        styles.passwordInput,
                        isFocused.confirmPassword && styles.inputFocused,
                        errors.confirmPassword && styles.inputError,
                      ]}
                      placeholder="Confirm your password"
                      placeholderTextColor={COLORS.textLight}
                      value={formData.confirmPassword}
                      onChangeText={(text) => handleInputChange('confirmPassword', text)}
                      onFocus={() => handleFocus('confirmPassword')}
                      onBlur={() => handleBlur('confirmPassword')}
                      secureTextEntry={!showConfirmPassword}
                      editable={!loading}
                      returnKeyType="done"
                      onSubmitEditing={handleRegister}
                      maxLength={50}
                    />
                    <TouchableOpacity
                      style={styles.eyeIcon}
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                      activeOpacity={0.7}
                    >
                      <Icon
                        name={showConfirmPassword ? 'eye-slash' : 'eye'}
                        size={18}
                        color={COLORS.textMuted}
                      />
                    </TouchableOpacity>
                  </View>
                  {errors.confirmPassword && (
                    <Text style={styles.errorText}>{errors.confirmPassword}</Text>
                  )}
                </View>
              )}

              <TouchableOpacity
                style={[
                  styles.registerButton,
                  loading && styles.registerButtonDisabled,
                ]}
                onPress={handleRegister}
                activeOpacity={0.8}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <Text style={styles.buttonText}>Create account</Text>
                )}
              </TouchableOpacity>

              <View style={styles.loginContainer}>
                <Text style={styles.loginText}>Already have an account?</Text>
                <TouchableOpacity 
                  activeOpacity={0.7}
                  onPress={() => navigation.navigate('Login')}
                >
                  <Text style={styles.loginLink}> Sign in</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.footerTagline}>
              Fresh groceries. Fair prices. Fast delivery.
            </Text>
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
  container: {
    flex: 1,
    backgroundColor: COLORS.green,
  },
  content: {
    flex: 1,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: p(16),
    paddingTop: p(10),
    paddingBottom: p(4),
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandBadge: {
    width: p(26),
    height: p(26),
    borderRadius: p(6),
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(8),
  },
  brandBadgeText: {
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    fontSize: p(14),
    lineHeight: p(18),
  },
  brandName: {
    color: COLORS.white,
    fontFamily: 'Poppins-Bold',
    fontSize: p(17),
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: p(16),
    paddingVertical: p(14),
  },
  formContainer: {
    backgroundColor: COLORS.white,
    borderRadius: p(22),
    padding: p(22),
  },
  title: {
    fontSize: p(22),
    fontFamily: 'Poppins-Bold',
    color: COLORS.green,
    marginBottom: p(4),
    textAlign: 'center',
  },
  subtitle: {
    fontSize: p(12),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: p(20),
    lineHeight: p(18),
  },
  inputContainer: {
    marginBottom: p(14),
  },
  inputLabel: {
    fontSize: p(12),
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.green,
    marginBottom: p(6),
  },
  input: {
    height: p(46),
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(10),
    paddingHorizontal: p(14),
    fontSize: p(13),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
  },
  inputFocused: {
    borderColor: COLORS.green,
    borderWidth: 1.5,
    backgroundColor: COLORS.white,
  },
  inputError: {
    borderColor: COLORS.red,
    borderWidth: 1.5,
    backgroundColor: '#FFF5F5',
  },
  errorText: {
    color: COLORS.red,
    fontSize: p(11),
    fontFamily: 'Poppins-Regular',
    marginTop: p(4),
  },
  roleInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roleText: {
    fontSize: p(13),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    flex: 1,
  },
  placeholderText: {
    color: COLORS.textLight,
  },
  dropdown: {
    backgroundColor: COLORS.white,
    borderRadius: p(10),
    marginTop: p(4),
    borderWidth: 1,
    borderColor: COLORS.border,
    zIndex: 1000,
  },
  dropdownItem: {
    paddingVertical: p(10),
    paddingHorizontal: p(14),
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  dropdownItemText: {
    fontSize: p(13),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
  },
  passwordInputWrapper: {
    position: 'relative',
  },
  passwordInput: {
    paddingRight: p(44),
  },
  eyeIcon: {
    position: 'absolute',
    right: p(12),
    top: '50%',
    transform: [{ translateY: -p(10) }],
    padding: p(4),
    zIndex: 1,
  },
  registerButton: {
    backgroundColor: COLORS.green,
    height: p(46),
    borderRadius: p(10),
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: p(6),
  },
  registerButtonDisabled: {
    backgroundColor: '#7fb892',
  },
  buttonText: {
    color: COLORS.white,
    fontSize: p(14),
    fontFamily: 'Poppins-Bold',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: p(16),
  },
  loginText: {
    color: COLORS.textMuted,
    fontSize: p(12),
    fontFamily: 'Poppins-Regular',
  },
  loginLink: {
    color: COLORS.green,
    fontFamily: 'Poppins-Bold',
    fontSize: p(12),
  },
  footerTagline: {
    textAlign: 'center',
    color: 'rgba(255,255,255,0.85)',
    fontFamily: 'Poppins-Regular',
    fontSize: p(11),
    marginTop: p(20),
  },
});

export default RegisterScreen;