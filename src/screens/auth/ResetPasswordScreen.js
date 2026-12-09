import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
  StatusBar,
} from 'react-native';
import AuthLayout, { authStyles } from '../../components/AuthLayout';
import { COLORS } from '../../utils/theme';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../utils/Responsive';
import { fontSizes } from '../../utils/fonts';
import { resetPassword, clearForgotPasswordState } from '../../redux/slices/authSlice';
import { syncGuestCartToServer } from '../../redux/slices/cartSlice';
import { syncGuestWishlistToServer } from '../../redux/slices/wishlistSlice';
import SuccessModal from '../../components/SuccessModal';
import ErrorModal from '../../components/ErrorModal';

const ResetPasswordScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const { resetPasswordLoading, resetPasswordError, resetPasswordMessage, isLoggedIn, user } = useSelector(
    state => state.auth
  );

  // Get token and email from route params (passed from deep link or navigation)
  // React Navigation automatically parses query parameters from deep links
  // URL format: https://kisancart.in/reset-password?token=xxx&email=xxx
  const { token, email: routeEmail } = route.params || {};

  // Log route params for debugging (can be removed in production)
  useEffect(() => {
    if (route.params) {
      console.log('ResetPasswordScreen route params:', route.params);
    }
  }, [route.params]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);
  const [isFocused, setIsFocused] = useState({
    email: false,
    password: false,
    passwordConfirmation: false,
  });
  const [errors, setErrors] = useState({});
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showEmailVerified, setShowEmailVerified] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);

  // Clear state when component unmounts
  useEffect(() => {
    return () => {
      dispatch(clearForgotPasswordState());
    };
  }, [dispatch]);

  // Check for token on mount and show email verified message first
  useEffect(() => {
    // Decode email if it exists and set it
    if (routeEmail) {
      try {
        const decoded = decodeURIComponent(routeEmail);
        setEmail(decoded);
      } catch (e) {
        // If decoding fails, use the original value
        setEmail(routeEmail);
      }
    }
    
    if (!token) {
      setErrors({ token: 'Reset token is missing. Please use the link from your email.' });
      setErrorMessage('Reset token is missing. Please use the link from your email.');
      setShowErrorModal(true);
    } else {
      // Show "Email verified successfully" message first (Instagram-like flow)
      setShowEmailVerified(true);
      // After 2 seconds, show the password form
      const timer = setTimeout(() => {
        setShowEmailVerified(false);
        setShowPasswordForm(true);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [token, routeEmail]);

  // Handle reset password success and navigate to LoginScreen
  useEffect(() => {
    if (resetPasswordMessage) {
      // Show success modal first
      setShowSuccessModal(true);
    }
  }, [resetPasswordMessage]);

  // Handle errors
  useEffect(() => {
    if (resetPasswordError) {
      setErrorMessage(resetPasswordError);
      setShowErrorModal(true);
    }
  }, [resetPasswordError]);

  const validateForm = () => {
    const newErrors = {};

    // Email validation - email should be provided from route params
    if (!email || !email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Please enter a valid email';
    }

    // Password validation - match registration requirements
    if (!password.trim()) {
      newErrors.password = 'Password is required';
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    } else if (!/(?=.*[a-z])/.test(password)) {
      newErrors.password = 'Password must contain at least one lowercase letter';
    } else if (!/(?=.*[A-Z])/.test(password)) {
      newErrors.password = 'Password must contain at least one uppercase letter';
    } else if (!/(?=.*\d)/.test(password)) {
      newErrors.password = 'Password must contain at least one number';
    } else if (!/(?=.*[@$!%*?&])/.test(password)) {
      newErrors.password = 'Password must contain at least one special character (@$!%*?&)';
    } else if (password.length > 50) {
      newErrors.password = 'Password must be less than 50 characters';
    }

    if (!passwordConfirmation.trim()) {
      newErrors.passwordConfirmation = 'Please confirm your password';
    } else if (password !== passwordConfirmation) {
      newErrors.passwordConfirmation = 'Passwords do not match';
    }

    if (!token) {
      newErrors.token = 'Reset token is missing. Please use the link from your email.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleResetPassword = async () => {
    if (!validateForm()) {
      const validationErrors = Object.values(errors).filter(Boolean);
      if (validationErrors.length > 0) {
        setErrorMessage(validationErrors.join('\n'));
        setShowErrorModal(true);
      }
      return;
    }

    try {
      await dispatch(
        resetPassword({
          token,
          email: email.trim(),
          password,
          password_confirmation: passwordConfirmation,
        })
      ).unwrap();
    } catch (error) {
      // Error is handled by useEffect
      console.log('Reset password failed:', error);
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
    // Limit password length
    const processedValue = text.slice(0, 50);
    setPassword(processedValue);
    if (errors.password) {
      setErrors({ ...errors, password: null });
    }
  };

  const handlePasswordConfirmationChange = text => {
    // Limit password confirmation length
    const processedValue = text.slice(0, 50);
    setPasswordConfirmation(processedValue);
    if (errors.passwordConfirmation) {
      setErrors({ ...errors, passwordConfirmation: null });
    }
  };

  const handleCloseErrorModal = () => {
    setShowErrorModal(false);
    setErrorMessage('');
  };

  const handleCloseSuccessModal = () => {
    setShowSuccessModal(false);
    // Always navigate to LoginScreen after successful password reset
    navigation.replace('Login');
  };

  const renderPasswordField = (field, label, value, onChange, show, onToggle, extraProps) => (
    <View style={authStyles.fieldBlock}>
      <Text style={authStyles.inputLabel}>{label}</Text>
      <View style={[authStyles.inputWrap, isFocused[field] && authStyles.inputFocused, errors[field] && authStyles.inputError]}>
        <Ionicons
          name={field === 'password' ? 'lock-closed-outline' : 'shield-checkmark-outline'}
          size={p(18)}
          color={isFocused[field] ? COLORS.green : COLORS.textMuted}
        />
        <TextInput
          style={authStyles.input}
          placeholderTextColor={COLORS.textLight}
          value={value}
          onChangeText={onChange}
          onFocus={() => handleFocus(field)}
          onBlur={() => handleBlur(field)}
          secureTextEntry={!show}
          editable={!resetPasswordLoading}
          maxLength={50}
          {...extraProps}
        />
        <TouchableOpacity onPress={onToggle} activeOpacity={0.7} hitSlop={8}>
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={p(19)} color={COLORS.textMuted} />
        </TouchableOpacity>
      </View>
      {errors[field] && <Text style={authStyles.errorText}>{errors[field]}</Text>}
    </View>
  );

  return (
    <>
      <AuthLayout onBack={!showEmailVerified ? () => navigation.goBack() : undefined}>
        {showEmailVerified ? (
          // Show "Email verified successfully" message first
          <View style={styles.verifiedContainer}>
            <View style={styles.verifiedIcon}>
              <Ionicons name="checkmark" size={p(42)} color={COLORS.white} />
            </View>
            <Text style={styles.verifiedTitle}>Email verified!</Text>
            <Text style={styles.verifiedSubtitle}>
              Your email has been verified. Please set a new password for your account.
            </Text>
            <ActivityIndicator size="large" color={COLORS.green} style={styles.loadingIndicator} />
          </View>
        ) : showPasswordForm ? (
          // Show password reset form
          <>
            <View style={authStyles.iconBadge}>
              <Ionicons name="lock-open-outline" size={p(24)} color={COLORS.green} />
            </View>
            <Text style={authStyles.title}>Reset password</Text>
            <Text style={authStyles.subtitle}>Create a new password for your account</Text>

            {/* Email is taken from the reset link and used for the API call */}
            {email ? (
              <View style={styles.emailChip}>
                <Ionicons name="mail-outline" size={p(14)} color={COLORS.green} />
                <Text style={styles.emailChipText} numberOfLines={1}>{email}</Text>
              </View>
            ) : null}

            {renderPasswordField('password', 'New password', password, handlePasswordChange, showPassword,
              () => setShowPassword(!showPassword), { placeholder: 'Enter your new password', returnKeyType: 'next' })}
            {!errors.password && (
              <Text style={authStyles.hint}>8+ characters with upper & lowercase, a number and a symbol (@$!%*?&)</Text>
            )}

            {renderPasswordField('passwordConfirmation', 'Confirm password', passwordConfirmation, handlePasswordConfirmationChange,
              showPasswordConfirmation, () => setShowPasswordConfirmation(!showPasswordConfirmation),
              { placeholder: 'Re-enter your new password', returnKeyType: 'done', onSubmitEditing: handleResetPassword })}

            {errors.token && (
              <View style={styles.tokenErrorContainer}>
                <Ionicons name="alert-circle-outline" size={p(16)} color={COLORS.red} />
                <Text style={styles.tokenErrorText}>{errors.token}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[authStyles.primaryButton, resetPasswordLoading && authStyles.buttonDisabled]}
              onPress={handleResetPassword}
              activeOpacity={0.85}
              disabled={resetPasswordLoading}
            >
              {resetPasswordLoading ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <>
                  <Text style={authStyles.primaryButtonText}>Reset password</Text>
                  <Ionicons name="checkmark-circle-outline" size={p(18)} color={COLORS.white} />
                </>
              )}
            </TouchableOpacity>

            <View style={authStyles.linkRow}>
              <Text style={authStyles.linkMuted}>Remember your password?</Text>
              <TouchableOpacity activeOpacity={0.7} onPress={() => navigation.navigate('Login')}>
                <Text style={authStyles.linkStrong}> Sign in</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : null}
      </AuthLayout>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={handleCloseSuccessModal}
        title="Password Reset Successful!"
        message={resetPasswordMessage || 'Your password has been reset successfully. You can now sign in with your new password.'}
        buttonText="Go to Login"
        onButtonPress={handleCloseSuccessModal}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={handleCloseErrorModal}
        title="Reset Failed"
        message={errorMessage}
        buttonText="Try Again"
        onButtonPress={handleCloseErrorModal}
      />
    </>
  );
};

const styles = StyleSheet.create({
  verifiedContainer: { alignItems: 'center', paddingVertical: p(20) },
  verifiedIcon: {
    width: p(84),
    height: p(84),
    borderRadius: p(42),
    backgroundColor: COLORS.green,
    borderWidth: p(8),
    borderColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedTitle: { fontSize: p(22), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(16) },
  verifiedSubtitle: {
    fontSize: p(13),
    lineHeight: p(19),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(6),
  },
  loadingIndicator: { marginTop: p(22) },
  emailChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: p(6),
    backgroundColor: COLORS.greenLight,
    borderRadius: p(20),
    paddingHorizontal: p(12),
    paddingVertical: p(5),
    marginTop: -p(8),
    marginBottom: p(16),
    maxWidth: '100%',
  },
  emailChipText: { flexShrink: 1, fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  tokenErrorContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: p(6),
    backgroundColor: '#FDECEE',
    borderRadius: p(12),
    padding: p(12),
    marginBottom: p(12),
  },
  tokenErrorText: { flex: 1, fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.red },
});

export default ResetPasswordScreen;
