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
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../utils/Responsive';
import { fontSizes } from '../../utils/fonts';
import { forgotPassword, resendPasswordReset, clearForgotPasswordState } from '../../redux/slices/authSlice';
import SuccessModal from '../../components/SuccessModal';
import ErrorModal from '../../components/ErrorModal';

const ForgotPasswordScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const {
    forgotPasswordLoading,
    forgotPasswordError,
    forgotPasswordMessage,
    resendPasswordResetLoading,
    resendPasswordResetMessage,
  } = useSelector(state => state.auth);

  const [email, setEmail] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [errors, setErrors] = useState({});
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Clear state when component unmounts
  useEffect(() => {
    return () => {
      dispatch(clearForgotPasswordState());
    };
  }, [dispatch]);

  // Handle forgot password success
  useEffect(() => {
    if (forgotPasswordMessage) {
      setSuccessMessage(forgotPasswordMessage);
      setShowSuccessModal(true);
    }
  }, [forgotPasswordMessage]);

  // Handle resend password reset success
  useEffect(() => {
    if (resendPasswordResetMessage) {
      setSuccessMessage(resendPasswordResetMessage);
      setShowSuccessModal(true);
    }
  }, [resendPasswordResetMessage]);

  // Handle errors
  useEffect(() => {
    if (forgotPasswordError) {
      setErrorMessage(forgotPasswordError);
      setShowErrorModal(true);
    }
  }, [forgotPasswordError]);

  const validateForm = () => {
    const newErrors = {};

    if (!email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Please enter a valid email';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleForgotPassword = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      await dispatch(forgotPassword(email)).unwrap();
    } catch (error) {
      // Error is handled by useEffect
      console.log('Forgot password failed:', error);
    }
  };

  const handleResend = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      await dispatch(resendPasswordReset(email)).unwrap();
    } catch (error) {
      // Error is handled by useEffect
      console.log('Resend password reset failed:', error);
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
    setErrors({ ...errors, email: null });
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  const handleEmailChange = text => {
    setEmail(text);
    if (errors.email) {
      setErrors({ ...errors, email: null });
    }
  };

  const handleCloseErrorModal = () => {
    setShowErrorModal(false);
    setErrorMessage('');
  };

  const handleCloseSuccessModal = () => {
    setShowSuccessModal(false);
    setSuccessMessage('');
    // Navigate to LoginScreen after successful email send
    navigation.replace('Login');
  };

  const busy = forgotPasswordLoading || resendPasswordResetLoading;

  return (
    <>
      <AuthLayout onBack={() => navigation.goBack()}>
        <View style={authStyles.iconBadge}>
          <Ionicons name="key-outline" size={p(24)} color={COLORS.green} />
        </View>
        <Text style={authStyles.title}>Forgot password?</Text>
        <Text style={authStyles.subtitle}>
          Enter your email address and we'll send you a link to reset your password.
        </Text>

        <View style={authStyles.fieldBlock}>
          <Text style={authStyles.inputLabel}>Email address</Text>
          <View style={[authStyles.inputWrap, isFocused && authStyles.inputFocused, errors.email && authStyles.inputError]}>
            <Ionicons name="mail-outline" size={p(18)} color={isFocused ? COLORS.green : COLORS.textMuted} />
            <TextInput
              style={authStyles.input}
              placeholder="Enter your email"
              placeholderTextColor={COLORS.textLight}
              value={email}
              onChangeText={handleEmailChange}
              onFocus={handleFocus}
              onBlur={handleBlur}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
              returnKeyType="send"
              onSubmitEditing={handleForgotPassword}
            />
          </View>
          {errors.email && <Text style={authStyles.errorText}>{errors.email}</Text>}
        </View>

        <TouchableOpacity
          style={[authStyles.primaryButton, busy && authStyles.buttonDisabled]}
          onPress={handleForgotPassword}
          activeOpacity={0.85}
          disabled={busy}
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
            onPress={handleResend}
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

        <View style={authStyles.linkRow}>
          <Text style={authStyles.linkMuted}>Remember your password?</Text>
          <TouchableOpacity activeOpacity={0.7} onPress={() => navigation.goBack()}>
            <Text style={authStyles.linkStrong}> Sign in</Text>
          </TouchableOpacity>
        </View>
      </AuthLayout>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={handleCloseSuccessModal}
        title="Email Sent!"
        message={successMessage}
        buttonText="OK"
        onButtonPress={handleCloseSuccessModal}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={handleCloseErrorModal}
        title="Error"
        message={errorMessage}
        buttonText="Try Again"
        onButtonPress={handleCloseErrorModal}
      />
    </>
  );
};

export default ForgotPasswordScreen;
