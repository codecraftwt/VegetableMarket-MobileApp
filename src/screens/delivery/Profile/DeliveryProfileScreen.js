import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  Alert
} from 'react-native';
import { SkeletonLoader } from '../../../components';
import FarmerHeader from '../../../components/FarmerHeader';
import ProfileView from '../../../components/ProfileView';
import { CustomModal, SuccessModal, ErrorModal, ConfirmationModal } from '../../../components';
import Icon from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import { logout, logoutUser, ROLES } from '../../../redux/slices/authSlice';
import { fetchProfile, deleteProfile, updateProfile } from '../../../redux/slices/profileSlice';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { requestCameraPermissionAndroid, requestStoragePermissionAndroid } from '../../../utils/permissions';

const DeliveryProfileScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const profileState = useSelector(state => state.profile);
  const { user, address, profile, loading, deleteProfileLoading, deleteProfileError } = profileState;
  const [showPhotoModal, setShowPhotoModal] = useState(false);

  // Modal states
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);


  useEffect(() => {
    dispatch(fetchProfile()).then((result) => {
      console.log('DeliveryProfileScreen - fetchProfile result:', result);
    }).catch((error) => {
      console.log('DeliveryProfileScreen - fetchProfile error:', error);
    });
  }, [dispatch]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleHelpCenterPress = () => {
    navigation.navigate('HelpCenter');
  };

  //soft delete account
  const handleDeleteAccount = () => {
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async () => {
    setShowDeleteModal(false);

    try {
      const result = await dispatch(deleteProfile()).unwrap();

      if (result.success) {
        // Show success message
        setSuccessMessage(result.message || 'Your profile has been deleted successfully.');
        setShowSuccessModal(true);

        // Navigate to customer dashboard (guest mode) after successful deletion
        setTimeout(async () => {
          // Deactivation doesn't revoke the token: POST /logout, then clear the session
          await dispatch(logoutUser());
          navigation.reset({
            index: 0,
            routes: [{ name: 'App' }],
          });
        }, 2000);
      }
    } catch (error) {
      // Error is handled in the useEffect above
      console.error('Delete profile error:', error);
    }
  };

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const handleConfirmLogout = async () => {
    // POST /logout (this device's token stops working), then clear the local session
    await dispatch(logoutUser());
    navigation.reset({
      index: 0,
      routes: [{ name: 'App' }],
    });
  };


  const handleCameraPress = () => {
    setShowPhotoModal(true);
  };

  const handleModalClose = () => {
    setShowPhotoModal(false);
  };

  const handleCameraOption = () => {
    setShowPhotoModal(false);
    setTimeout(() => {
      openCamera();
    }, Platform.OS === 'ios' ? 300 : 100);
  };

  const handleGalleryOption = () => {
    setShowPhotoModal(false);
    setTimeout(() => {
      openGallery();
    }, Platform.OS === 'ios' ? 300 : 100);
  };

  const uploadProfilePicture = async (imageUri) => {
    try {
      setIsProcessingImage(true);

      // Validate image URI
      if (!imageUri) {
        throw new Error('Invalid image URI');
      }

      // Validate image URI format
      if (!imageUri.startsWith('file://') && !imageUri.startsWith('content://') && !imageUri.startsWith('http')) {
        throw new Error('Invalid image URI format');
      }

      // Create data object for profile update
      const updateData = {
        profile_picture: {
          uri: imageUri,
          type: 'image/jpeg',
          name: 'profile_picture.jpg'
        }
      };

      // Add other required fields with current values
      if (user?.name) updateData.name = user.name;
      if (user?.phone) updateData.phone = user.phone;
      if (profile?.bio || user?.bio) updateData.bio = profile?.bio || user?.bio;

      // Add address fields - always include them (like ProfileEditScreen does)
      updateData.address_label = address?.address_label || '';
      updateData.address_line = address?.address_line || '';
      updateData.city = address?.city || '';
      updateData.taluka = address?.taluka || '';
      updateData.district = address?.district || '';
      updateData.state = address?.state || '';
      updateData.country = address?.country || '';
      updateData.pincode = address?.pincode || '';

      await dispatch(updateProfile(updateData)).unwrap();
      // Refresh profile data to get the new image
      dispatch(fetchProfile());

      // Show success modal
      setSuccessMessage('Profile picture updated successfully!');
      setShowSuccessModal(true);
    } catch (error) {
      console.error('Upload error:', error);
      // Show error modal with more specific error message
      let errorMessage = 'Failed to upload profile picture. Please try again.';

      if (error?.message) {
        errorMessage = error.message;
      } else if (error?.error) {
        errorMessage = error.error;
      } else if (typeof error === 'string') {
        errorMessage = error;
      }

      setErrorMessage(errorMessage);
      setShowErrorModal(true);
    } finally {
      setIsProcessingImage(false);
    }
  };

  const openCamera = async () => {
    try {
      // Check permissions first
      if (Platform.OS === 'android') {
        const hasCameraPermission = await requestCameraPermissionAndroid();
        if (!hasCameraPermission) {
          setErrorMessage('Camera permission is required to take photos.');
          setShowErrorModal(true);
          return;
        }
      }

      const options = Platform.OS === 'ios' ? {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        saveToPhotos: false,
        cameraType: 'front',
        maxWidth: 800,
        maxHeight: 800,
        presentationStyle: 'pageSheet',
      } : {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        saveToPhotos: false,
        cameraType: 'front',
        maxWidth: 800,
        maxHeight: 800,
        presentationStyle: 'fullScreen',
        includeExtra: false,
      };

      const response = await launchCamera(options);

      if (response.didCancel) {
        return;
      }

      if (response.errorCode) {
        setErrorMessage(`Camera error: ${response.errorMessage}`);
        setShowErrorModal(true);
        return;
      }

      if (response.assets && response.assets.length > 0) {
        const asset = response.assets[0];

        if (asset.uri) {
          await uploadProfilePicture(asset.uri);
        } else {
          console.error('No URI in camera response');
          setErrorMessage('Failed to capture image. Please try again.');
          setShowErrorModal(true);
        }
      } else {
        console.error('No assets in camera response');
        setErrorMessage('No image captured. Please try again.');
        setShowErrorModal(true);
      }
    } catch (error) {
      console.error('Camera error:', error);
      setErrorMessage(`Camera error: ${error.message || 'Unknown error'}`);
      setShowErrorModal(true);
    }
  };

  const openGallery = async () => {
    try {
      // Check permissions first
      if (Platform.OS === 'android') {
        const hasStoragePermission = await requestStoragePermissionAndroid();
        if (!hasStoragePermission) {
          setErrorMessage('Storage permission is required to select photos.');
          setShowErrorModal(true);
          return;
        }
      }

      const options = Platform.OS === 'ios' ? {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        selectionLimit: 1,
        maxWidth: 800,
        maxHeight: 800,
        presentationStyle: 'pageSheet',
      } : {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        selectionLimit: 1,
        maxWidth: 800,
        maxHeight: 800,
        presentationStyle: 'fullScreen',
        includeExtra: false,
      };

      const response = await launchImageLibrary(options);

      if (response.didCancel) {
        return;
      }

      if (response.errorCode) {
        setErrorMessage(`Gallery error: ${response.errorMessage}`);
        setShowErrorModal(true);
        return;
      }

      if (response.assets && response.assets.length > 0) {
        const asset = response.assets[0];

        if (asset.uri) {
          await uploadProfilePicture(asset.uri);
        } else {
          console.error('No URI in gallery response');
          setErrorMessage('Failed to select image. Please try again.');
          setShowErrorModal(true);
        }
      } else {
        console.error('No assets in gallery response');
        setErrorMessage('No image selected. Please try again.');
        setShowErrorModal(true);
      }
    } catch (error) {
      console.error('Gallery error:', error);
      setErrorMessage(`Gallery error: ${error.message || 'Unknown error'}`);
      setShowErrorModal(true);
    }
  };

  // Role name from the account (role_id), e.g. "Delivery Boy"
  const roleName = Object.values(ROLES).find(role => role.id === user?.role_id)?.name;
  const picture = profile?.profile_picture || user?.profile_picture;

  return (
    <View style={styles.container}>
      <FarmerHeader
        subtitle="DELIVERY PARTNER"
        title="Profile"
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      <ProfileView
        loading={loading}
        error={profileState.error}
        onRetry={() => dispatch(fetchProfile())}
        name={user?.name || 'Delivery Partner'}
        email={user?.email || 'Loading...'}
        roleName={roleName}
        imageUri={picture ? `https://kisancart.in/storage/${picture}` : null}
        isProcessingImage={isProcessingImage}
        onCameraPress={handleCameraPress}
        sections={[
          [
            { icon: 'user', title: 'Manage profile', subtitle: 'Edit personal information & address', onPress: () => navigation.navigate('ProfileEdit') },
            { icon: 'history', title: 'Delivery history', subtitle: 'View your delivery history', onPress: () => navigation.navigate('DeliveryHistory') },
          ],
          [
            { icon: 'life-ring', title: 'Help & support', subtitle: 'FAQs and customer care', onPress: handleHelpCenterPress },
            { icon: 'lock', title: 'Change password', subtitle: 'Update your account password', onPress: () => navigation.navigate('ChangePassword') },
          ],
        ]}
        onLogout={handleLogout}
        onDelete={handleDeleteAccount}
        deleteLoading={deleteProfileLoading}
      />

      <CustomModal
        visible={showPhotoModal}
        onClose={handleModalClose}
        onCameraPress={handleCameraOption}
        onGalleryPress={handleGalleryOption}
      />

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Success!"
        message={successMessage}
        buttonText="OK"
        onButtonPress={() => setShowSuccessModal(false)}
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

      {/* Logout Confirmation Modal */}
      <ConfirmationModal
        visible={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        title="Log out?"
        message="You will need to sign in again to continue."
        confirmText="Log out"
        cancelText="Cancel"
        onConfirm={handleConfirmLogout}
        onCancel={() => setShowLogoutModal(false)}
        type="danger"
        icon="logout"
      />

      {/* Delete Account Confirmation Modal */}
      <ConfirmationModal
        visible={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete account?"
        message="Your account and data will be permanently removed. This cannot be undone."
        confirmText={deleteProfileLoading ? "Deleting…" : "Delete"}
        cancelText="Cancel"
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowDeleteModal(false)}
        type="danger"
        confirmDisabled={deleteProfileLoading}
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

  // Profile Header
  profileHeader: {
    alignItems: 'center',
    paddingVertical: p(20),
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: p(14),
    marginBottom: p(14),
  },
  avatarContainer: {
    alignItems: 'center',
    marginBottom: p(10),
  },
  avatar: {
    width: p(72),
    height: p(72),
    borderRadius: p(36),
    borderWidth: 1.5,
    borderColor: '#D6EEDB',
    backgroundColor: COLORS.greenLight,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  profileImage: {
    width: '100%',
    height: '100%',
    borderRadius: p(36),
  },
  cameraIconOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.green,
    borderRadius: p(14),
    width: p(28),
    height: p(28),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.white,
  },
  cameraIconDisabled: {
    backgroundColor: '#95a5a6',
    opacity: 0.7,
  },
  userName: {
    fontSize: p(18),
    color: COLORS.text,
    marginBottom: p(2),
    fontFamily: 'Poppins-Bold',
  },
  userEmail: {
    fontSize: p(12),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
  },

  menuCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: p(14),
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: p(12),
    paddingVertical: p(12),
  },
  menuRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  menuIcon: {
    width: p(36),
    height: p(36),
    borderRadius: p(18),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(12),
  },
  menuIconDanger: { backgroundColor: '#FDECEE' },
  menuContent: { flex: 1 },
  menuTitle: { fontSize: p(13), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  menuTitleDanger: { color: COLORS.red },
  menuSubtitle: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },
  footerNote: {
    textAlign: 'center',
    fontSize: p(11),
    color: COLORS.textLight,
    fontFamily: 'Poppins-Regular',
    marginTop: p(6),
    marginBottom: p(28),
  },

  // Skeleton Loader Styles
  skeletonProfileHeader: {
    alignItems: 'center',
    paddingVertical: p(20),
  },
  skeletonAvatarContainer: {
    alignItems: 'center',
    marginBottom: p(10),
    position: 'relative',
  },
  skeletonCameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    borderWidth: 2,
    borderColor: '#fff',
  },
  skeletonUserName: {
    marginBottom: p(3),
  },
  skeletonUserEmail: {
    marginTop: p(3),
  },
  skeletonSection: {
    backgroundColor: '#fff',
    borderRadius: p(8),
    padding: p(12),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skeletonSectionTitle: {
    marginBottom: p(12),
  },
  skeletonActionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: p(10),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  skeletonActionContent: {
    flex: 1,
    marginLeft: p(10),
  },
  skeletonActionTitle: {
    marginBottom: p(1),
  },
  skeletonActionSubtitle: {
    marginTop: p(1),
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    padding: p(12),
  },
  errorText: {
    marginTop: p(8),
    fontSize: fontSizes.sm,
    color: COLORS.red,
    fontFamily: 'Poppins-Regular',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: p(12),
    backgroundColor: COLORS.green,
    paddingVertical: p(8),
    paddingHorizontal: p(16),
    borderRadius: p(6),
  },
  retryButtonText: {
    color: '#fff',
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-SemiBold',
  },
});

export default DeliveryProfileScreen;
