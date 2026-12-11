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
            {/* Mint-green brand area */}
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
              </View>

              <View style={styles.heroBannerRow}>
                <View style={styles.logoCard}>
                  <Image source={require('../../assets/logo_color.png')} style={styles.logoImage} resizeMode="contain" />
                </View>
                <View style={styles.heroTextCol}>
                  <Text style={styles.heroEyebrow}>FRESH. FAST. LOCAL.</Text>
                  <Text style={styles.heroHeadline}>Groceries made simple.</Text>
                </View>
              </View>
            </View>

            {/* Form sheet */}
            <View style={styles.sheet}>
              <View style={styles.welcomeBadge}>
                <Text style={styles.welcomeBadgeText}>WELCOME BACK</Text>
              </View>
              <Text style={styles.title}>Welcome back!</Text>
              <Text style={styles.subtitle}>Enter your details to continue shopping</Text>

              <Text style={styles.inputLabel}>Email address</Text>
              <View
                style={[
                  styles.inputWrap,
                  isFocused.email && styles.inputFocused,
                  errors.email && styles.inputError,
                ]}
              >
                <Ionicons name="mail-outline" size={p(18)} color={isFocused.email ? COLORS.green : COLORS.textMuted} />
                <TextInput
                  style={styles.input}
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
                    <Ionicons name="arrow-forward" size={p(18)} color={COLORS.white} />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.signupContainer}>
                <Text style={styles.signupText}>New to Kisan Cart?</Text>
                <TouchableOpacity activeOpacity={0.7} onPress={() => navigation.navigate('Register')}>
                  <Text style={styles.signupLink}> Create account</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity style={styles.guestButton} onPress={handleSkip} activeOpacity={0.8}>
                <Ionicons name="basket-outline" size={p(18)} color={COLORS.text} />
                <Text style={styles.guestButtonText}>Continue as guest</Text>
              </TouchableOpacity>

              <Text style={styles.footerTagline}>Fresh groceries. Fair prices. Fast delivery.</Text>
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
  scrollContent: { flexGrow: 1 },

  // Hero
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
    marginBottom: p(22),
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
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
  heroBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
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
  heroHeadline: { fontSize: p(19), lineHeight: p(25), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(2) },

  // Sheet
  sheet: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: p(28),
    borderTopRightRadius: p(28),
    paddingHorizontal: p(22),
    paddingTop: p(24),
    paddingBottom: p(28),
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
  subtitle: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginBottom: p(22) },
  inputLabel: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginBottom: p(6) },
  mtField: { marginTop: p(14) },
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
  input: {
    flex: 1,
    fontSize: p(14),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    paddingVertical: 0,
  },
  errorText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.red, marginTop: p(4) },
  forgotPassword: { alignSelf: 'flex-end', marginTop: p(10), marginBottom: p(18) },
  linkText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(52),
    borderRadius: p(14),
    backgroundColor: COLORS.green,
  },
  loginButtonDisabled: { opacity: 0.7 },
  buttonText: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.white },
  signupContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: p(18) },
  signupText: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  signupLink: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.green },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: p(18) },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textLight, marginHorizontal: p(12) },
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
  footerTagline: {
    fontSize: p(11),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textLight,
    textAlign: 'center',
    marginTop: p(22),
  },
});

export default LoginScreen;
