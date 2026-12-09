import React, { useState, useCallback } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../utils/Responsive';
import { COLORS } from '../../utils/theme';
import { setStatusBarSpacerColor, DEFAULT_STATUS_BAR_COLOR } from '../../components/StatusBarSpacer';
import { loginUser, clearError } from '../../redux/slices/authSlice';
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
    if (user && token) {
      const isUnverified =
        emailVerified === false ||
        user?.email_verified === false ||
        (user?.email_verified !== true && user?.email_verified_at === null);

      if (isUnverified) {
        navigation.replace('EmailVerification');
        return;
      }

      if (!isLoggedIn) {
        return;
      }

      // Sync guest cart and wishlist to server
      dispatch(syncGuestCartToServer());
      dispatch(syncGuestWishlistToServer());

      // Check user role and navigate accordingly
      if (user.role_id === 2) {
        // Farmer role
        navigation.replace('FarmerApp');
      } else if (user.role_id === 4) {
        // Delivery agent role
        navigation.replace('DeliveryApp');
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

  const validateForm = () => {
    const newErrors = {};

    if (!email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Please enter a valid email';
    }

    if (!password.trim()) {
      newErrors.password = 'Password is required';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async () => {
    if (!validateForm()) {
      // Show validation errors in error modal
      const validationErrors = Object.values(errors).filter(Boolean);
      if (validationErrors.length > 0) {
        setErrorMessage(validationErrors.join('\n'));
        setShowErrorModal(true);
      }
      return;
    }

    try {
      const result = await dispatch(loginUser({ email, password })).unwrap();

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

  const handleSkip = () => {
    // Navigate to App (Dashboard) when user skips login
    navigation.replace('App');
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
              <Text style={styles.title}>Welcome back!</Text>
              <Text style={styles.subtitle}>
                Sign in to continue shopping fresh
              </Text>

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
                  value={email}
                  onChangeText={handleEmailChange}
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
                    value={password}
                    onChangeText={handlePasswordChange}
                    onFocus={() => handleFocus('password')}
                    onBlur={() => handleBlur('password')}
                    secureTextEntry={!showPassword}
                    editable={!loading}
                    onSubmitEditing={handleLogin}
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

              <TouchableOpacity
                style={styles.forgotPassword}
                onPress={handleForgotPassword}
                activeOpacity={0.7}
              >
                <Text style={styles.linkText}>Forgot password?</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.loginButton,
                  loading && styles.loginButtonDisabled,
                ]}
                onPress={handleLogin}
                activeOpacity={0.8}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <Text style={styles.buttonText}>Sign in</Text>
                )}
              </TouchableOpacity>

              <View style={styles.signupContainer}>
                <Text style={styles.signupText}>New to Kisan Cart?</Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => navigation.navigate('Register')}
                >
                  <Text style={styles.signupLink}> Create account</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity
                style={styles.skipLinkContainer}
                onPress={handleSkip}
                activeOpacity={0.7}
              >
                <Text style={styles.skipLinkText}>Continue as guest</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.footerTagline}>
              Fresh groceries. Fair prices. Fast delivery.
            </Text>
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
}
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
      paddingVertical: p(16),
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
      marginBottom: p(22),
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
    loginButton: {
      backgroundColor: COLORS.green,
      height: p(46),
      borderRadius: p(10),
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: p(4),
    },
    loginButtonDisabled: {
      backgroundColor: '#7fb892',
    },
    buttonText: {
      color: COLORS.white,
      fontSize: p(14),
      fontFamily: 'Poppins-Bold',
    },
    forgotPassword: {
      alignSelf: 'flex-end',
      marginBottom: p(14),
    },
    linkText: {
      color: COLORS.green,
      fontFamily: 'Poppins-SemiBold',
      fontSize: p(12),
    },
    signupContainer: {
      flexDirection: 'row',
      justifyContent: 'center',
      marginTop: p(16),
    },
    signupText: {
      color: COLORS.textMuted,
      fontSize: p(12),
      fontFamily: 'Poppins-Regular',
    },
    signupLink: {
      color: COLORS.green,
      fontFamily: 'Poppins-Bold',
      fontSize: p(12),
    },
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: p(14),
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: COLORS.border,
    },
    dividerText: {
      marginHorizontal: p(10),
      fontSize: p(11),
      color: COLORS.textLight,
      fontFamily: 'Poppins-Regular',
    },
    skipLinkContainer: {
      alignItems: 'center',
      paddingVertical: p(4),
    },
    skipLinkText: {
      color: COLORS.green,
      fontFamily: 'Poppins-SemiBold',
      fontSize: p(13),
    },
    footerTagline: {
      textAlign: 'center',
      color: 'rgba(255,255,255,0.85)',
      fontFamily: 'Poppins-Regular',
      fontSize: p(11),
      marginTop: p(24),
    },
  });

export default LoginScreen;
