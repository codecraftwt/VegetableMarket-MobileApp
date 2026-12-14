import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import CustomerHeader from '../../../components/CustomerHeader';
import { SuccessModal, ErrorModal } from '../../../components';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import { changePassword } from '../../../redux/slices/profileSlice';

const ChangePasswordScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { changePasswordLoading, changePasswordError } = useSelector(state => state.profile);
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  // Password visibility states
  const [showPasswords, setShowPasswords] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });

  // Modal states
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Monitor changePasswordError and show error modal
  useEffect(() => {
    if (changePasswordError && !changePasswordLoading) {
      setErrorMessage(changePasswordError.message || 'Failed to change password. Please try again.');
      setShowErrorModal(true);
    }
  }, [changePasswordError, changePasswordLoading]);

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleSuccessModalClose = () => {
    // Clear form and navigate back
    setPasswords({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
    setShowPasswords({
      currentPassword: false,
      newPassword: false,
      confirmPassword: false,
    });
    navigation.goBack();
  };

  const handleChangePassword = async () => {
    // Validate passwords
    // Current password is optional: accounts created with an SMS code have none yet
    // and set their first password here (the API asks for it only when one exists)
    if (!passwords.newPassword || !passwords.confirmPassword) {
      setErrorMessage('Please enter and confirm your new password');
      setShowErrorModal(true);
      return;
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
      setErrorMessage('New password and confirm password do not match');
      setShowErrorModal(true);
      return;
    }

    if (passwords.newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long');
      setShowErrorModal(true);
      return;
    }

    // Additional password validation
    if (passwords.currentPassword && passwords.newPassword === passwords.currentPassword) {
      setErrorMessage('New password must be different from current password');
      setShowErrorModal(true);
      return;
    }

    // Check if new password contains at least one letter and one number
    const hasLetter = /[a-zA-Z]/.test(passwords.newPassword);
    const hasNumber = /\d/.test(passwords.newPassword);
    
    if (!hasLetter || !hasNumber) {
      setErrorMessage('New password must contain at least one letter and one number');
      setShowErrorModal(true);
      return;
    }

    try {
      // Call API to change password
      await dispatch(changePassword(passwords)).unwrap();
      
      // Show success modal
      setShowSuccessModal(true);
    } catch (error) {
      // Handle error
      setErrorMessage(error.message || 'Failed to change password. Please try again.');
      setShowErrorModal(true);
    }
  };

  const updatePassword = (field, value) => {
    setPasswords(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const togglePasswordVisibility = (field) => {
    setShowPasswords(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  return (
    <View style={styles.container}>
      <CustomerHeader 
        title="Change Password"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={false}
        backgroundColor={COLORS.customerHeader}
      />
      
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView 
          style={styles.content} 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.formContainer}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Current Password</Text>
              <View style={styles.passwordInputWrapper}>
                <TextInput
                  style={styles.textInput}
                  value={passwords.currentPassword}
                  onChangeText={(text) => updatePassword('currentPassword', text)}
                  placeholder="Enter your current password"
                  secureTextEntry={!showPasswords.currentPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeIcon}
                  onPress={() => togglePasswordVisibility('currentPassword')}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={showPasswords.currentPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={p(19)}
                    color={COLORS.textMuted}
                  />
                </TouchableOpacity>
              </View>
              <Text style={styles.fieldHint}>
                Signed up with an SMS code and never set a password? Leave this empty.
              </Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>New Password *</Text>
              <View style={styles.passwordInputWrapper}>
                <TextInput
                  style={styles.textInput}
                  value={passwords.newPassword}
                  onChangeText={(text) => updatePassword('newPassword', text)}
                  placeholder="At least 8 characters"
                  secureTextEntry={!showPasswords.newPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeIcon}
                  onPress={() => togglePasswordVisibility('newPassword')}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={showPasswords.newPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={p(19)}
                    color={COLORS.textMuted}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Confirm New Password *</Text>
              <View style={styles.passwordInputWrapper}>
                <TextInput
                  style={styles.textInput}
                  value={passwords.confirmPassword}
                  onChangeText={(text) => updatePassword('confirmPassword', text)}
                  placeholder="Re-enter your new password"
                  secureTextEntry={!showPasswords.confirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeIcon}
                  onPress={() => togglePasswordVisibility('confirmPassword')}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={showPasswords.confirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={p(19)}
                    color={COLORS.textMuted}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity 
              style={[styles.changePasswordButton, changePasswordLoading && styles.changePasswordButtonDisabled]} 
              onPress={handleChangePassword}
              disabled={changePasswordLoading}
            >
              {changePasswordLoading ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.changePasswordButtonText}>Change Password</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        title="Password Changed!"
        message="Your password has been changed successfully."
        buttonText="Continue"
        onButtonPress={handleSuccessModalClose}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error"
        message={errorMessage}
        buttonText="OK"
        onButtonPress={() => setShowErrorModal(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    flex: 1,
    paddingHorizontal: p(14),
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: p(16),
  },
  
  formContainer: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(16),
    marginTop: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  
  inputGroup: {
    marginBottom: p(16),
  },
  
  inputLabel: {
    fontSize: fontSizes.xs,
    color: COLORS.textMuted,
    marginBottom: p(6),
    fontFamily: 'Poppins-SemiBold',
  },
  fieldHint: {
    fontSize: p(11),
    lineHeight: p(16),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
    marginTop: p(5),
  },
  
  passwordInputWrapper: {
    position: 'relative',
  },
  
  textInput: {
    fontSize: fontSizes.sm,
    color: COLORS.text,
    paddingVertical: p(12),
    paddingHorizontal: p(14),
    paddingRight: p(48), // Make space for the eye icon
    backgroundColor: COLORS.bg,
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: COLORS.border,
    fontFamily: 'Poppins-Regular',
  },
  
  eyeIcon: {
    position: 'absolute',
    right: p(14),
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    padding: p(4),
    zIndex: 1,
  },
  
  changePasswordButton: {
    backgroundColor: COLORS.green,
    paddingVertical: p(12),
    paddingHorizontal: p(24),
    borderRadius: p(10),
    alignItems: 'center',
    marginTop: p(8),
  },
  
  changePasswordButtonText: {
    color: COLORS.white,
    fontSize: p(14),
    fontFamily: 'Poppins-Bold',
  },
  
  changePasswordButtonDisabled: {
    opacity: 0.7,
  },
});

export default ChangePasswordScreen;
