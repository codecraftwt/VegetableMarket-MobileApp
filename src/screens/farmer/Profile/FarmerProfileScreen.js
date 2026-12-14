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
import { CustomModal, SuccessModal, ErrorModal, ConfirmationModal } from '../../../components';
import Icon from 'react-native-vector-icons/FontAwesome';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import { logout, logoutUser, ROLES } from '../../../redux/slices/authSlice';
import { fetchProfile, updateProfile, deleteProfile } from '../../../redux/slices/profileSlice';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { requestCameraPermissionAndroid, requestStoragePermissionAndroid } from '../../../utils/permissions';

const FarmerProfileScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { user } = useSelector(state => state.auth);
  const profileState = useSelector(state => state.profile);
  const { address, profile, loading, deleteProfileLoading, deleteProfileError } = profileState;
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
    dispatch(fetchProfile());
  }, [dispatch]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleHelpCenterPress = () => {
    navigation.navigate('HelpCenter');
  };

  const handleLogout = () => {
    setShowLogoutModal(true);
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
      if (profile?.bio) updateData.bio = profile.bio;

      // Add address fields if they exist
      if (address) {
        if (address.address_label) updateData.address_label = address.address_label;
        if (address.address_line) updateData.address_line = address.address_line;
        if (address.city) updateData.city = address.city;
        if (address.taluka) updateData.taluka = address.taluka;
        if (address.district) updateData.district = address.district;
        if (address.state) updateData.state = address.state;
        if (address.country) updateData.country = address.country;
        if (address.pincode) updateData.pincode = address.pincode;
      }

      const result = await dispatch(updateProfile(updateData)).unwrap();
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
        const androidVersion = Platform.Version;

        if (androidVersion < 33) {
          const hasStoragePermission = await requestStoragePermissionAndroid();
          if (!hasStoragePermission) {
            setErrorMessage('Storage permission is required to select photos.');
            setShowErrorModal(true);
            return;
          }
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

  // Role name from the account (role_id), e.g. "Farmer"
  const roleName = Object.values(ROLES).find(role => role.id === user?.role_id)?.name;

  const ProfileHeader = () => (
    <View style={styles.profileHeader}>
      <View style={styles.avatarContainer}>
        <TouchableOpacity style={styles.avatar} onPress={handleCameraPress}>
          {profile?.profile_picture ? (
            <Image
              source={{ uri: `https://kisancart.in/storage/${profile.profile_picture}` }}
              style={styles.profileImage}
            />
          ) : (
            <Ionicons name="leaf-outline" size={p(36)} color={COLORS.green} />
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.cameraIconOverlay, isProcessingImage && styles.cameraIconDisabled]}
          onPress={handleCameraPress}
          disabled={isProcessingImage}
        >
          {isProcessingImage ? (
            <SkeletonLoader type="category" width={14} height={14} borderRadius={7} />
          ) : (
            <Ionicons name="camera" size={p(14)} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
      <Text style={styles.userName}>{user?.name || 'Farmer'}</Text>
      {roleName ? <Text style={styles.roleText}>{roleName}</Text> : null}
      <Text style={styles.userEmail}>{user?.email || 'Loading...'}</Text>
    </View>
  );

  const MenuRow = ({ icon, title, subtitle, onPress, danger, last, right, disabled }) => (
    <TouchableOpacity
      style={[styles.menuRow, !last && styles.menuRowBorder]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={disabled || !onPress}
    >
      <View style={[styles.menuIcon, danger && styles.menuIconDanger]}>
        <Icon name={icon} size={p(16)} color={danger ? COLORS.red : COLORS.green} />
      </View>
      <View style={styles.menuContent}>
        <Text style={[styles.menuTitle, danger && styles.menuTitleDanger]}>{title}</Text>
        {subtitle ? <Text style={styles.menuSubtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right || <Icon name="chevron-right" size={p(13)} color={COLORS.textLight} />}
    </TouchableOpacity>
  );

  const QuickActionsSection = () => (
    <>
      <View style={styles.menuCard}>
        <MenuRow
          icon="user"
          title="Manage profile"
          subtitle="Edit personal information & address"
          onPress={() => navigation.navigate('ProfileEdit')}
        />
        <MenuRow
          icon="leaf"
          title="My farms"
          subtitle="Manage your farm locations"
          onPress={() => navigation.navigate('MyFarms')}
        />
        <MenuRow
          icon="life-ring"
          title="Help & support"
          subtitle="FAQs and customer care"
          onPress={handleHelpCenterPress}
        />
        <MenuRow
          icon="lock"
          title="Change password"
          subtitle="Update your account password"
          onPress={() => navigation.navigate('ChangePassword')}
          last
        />
      </View>

      <View style={styles.dangerCard}>
        <TouchableOpacity
          style={[styles.centerRow, styles.menuRowBorder]}
          onPress={handleLogout}
          activeOpacity={0.7}
        >
          <Ionicons name="log-out-outline" size={p(18)} color={COLORS.red} />
          <Text style={styles.centerRowText}>Log out</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.centerRow}
          onPress={handleDeleteAccount}
          disabled={deleteProfileLoading}
          activeOpacity={0.7}
        >
          {deleteProfileLoading ? (
            <SkeletonLoader type="category" width={16} height={16} borderRadius={8} />
          ) : (
            <Ionicons name="trash-outline" size={p(17)} color={COLORS.red} />
          )}
          <Text style={styles.centerRowText}>
            {deleteProfileLoading ? 'Deleting account…' : 'Delete account'}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.footerNote}>Kisan Cart • Made for fresh living</Text>
    </>
  );

  return (
    <View style={styles.container}>
      <FarmerHeader
        title="Profile"
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      {loading ? (
        <View style={styles.content}>
          {/* Skeleton loader for profile header */}
          <View style={styles.skeletonProfileHeader}>
            <View style={styles.skeletonAvatarContainer}>
              <SkeletonLoader type="category" width={p(100)} height={p(100)} borderRadius={p(50)} />
              <View style={styles.skeletonCameraIcon}>
                <SkeletonLoader type="category" width={p(40)} height={p(40)} borderRadius={p(20)} />
              </View>
            </View>
            <SkeletonLoader type="text" width="60%" height={p(24)} style={styles.skeletonUserName} />
            <SkeletonLoader type="text" width="40%" height={p(16)} style={styles.skeletonUserEmail} />
          </View>

          {/* Skeleton loader for quick actions */}
          <View style={styles.skeletonSection}>
            <SkeletonLoader type="text" width="40%" height={p(20)} style={styles.skeletonSectionTitle} />
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <View key={item} style={styles.skeletonActionItem}>
                <SkeletonLoader type="category" width={p(40)} height={p(40)} borderRadius={p(20)} />
                <View style={styles.skeletonActionContent}>
                  <SkeletonLoader type="text" width="70%" height={p(16)} style={styles.skeletonActionTitle} />
                  <SkeletonLoader type="text" width="50%" height={p(12)} style={styles.skeletonActionSubtitle} />
                </View>
                <SkeletonLoader type="category" width={p(16)} height={p(16)} borderRadius={p(8)} />
              </View>
            ))}
          </View>
        </View>
      ) : profileState.error ? (
        <View style={styles.errorContainer}>
          <Icon name="exclamation-triangle" size={50} color="#dc3545" />
          <Text style={styles.errorText}>Failed to load profile</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => dispatch(fetchProfile())}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <ProfileHeader />
          <QuickActionsSection />
        </ScrollView>
      )}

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
  profileHeader: {
    alignItems: 'center',
    paddingVertical: p(24),
  },
  avatarContainer: {
    alignItems: 'center',
    marginBottom: p(12),
  },
  avatar: {
    width: p(84),
    height: p(84),
    borderRadius: p(42),
    borderWidth: 2,
    borderColor: COLORS.green,
    backgroundColor: COLORS.greenLight,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  profileImage: {
    width: '100%',
    height: '100%',
    borderRadius: p(42),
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
    borderColor: '#fff',
  },
  cameraIconDisabled: {
    backgroundColor: '#95a5a6',
    opacity: 0.7,
  },
  userName: {
    fontSize: fontSizes.lg,
    color: '#1a1a1a',
    marginBottom: p(4),
    fontFamily: 'Poppins-Bold',
  },
  userEmail: {
    fontSize: fontSizes.sm,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: p(12),
    paddingVertical: p(12),
  },
  menuRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  menuIcon: {
    width: p(38),
    height: p(38),
    borderRadius: p(11),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(12),
  },
  menuIconDanger: { backgroundColor: '#FDECEE' },
  menuContent: { flex: 1 },
  menuTitle: { fontSize: p(13), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  menuTitleDanger: { color: COLORS.red },
  dangerCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: '#F5C2C7',
    marginBottom: p(14),
    overflow: 'hidden',
  },
  // Centered Log out / Delete account rows
  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    paddingVertical: p(15),
  },
  centerRowText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.red },
  menuSubtitle: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },
  menuCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: p(14),
    overflow: 'hidden',
  },
  footerNote: {
    textAlign: 'center',
    fontSize: p(11),
    color: COLORS.textLight,
    fontFamily: 'Poppins-Regular',
    marginTop: p(6),
    marginBottom: p(28),
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    flex: 1,
    paddingHorizontal: p(14),
  },
  skeletonProfileHeader: {
    alignItems: 'center',
    paddingVertical: p(24),
  },
  skeletonAvatarContainer: {
    alignItems: 'center',
    marginBottom: p(12),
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
    marginBottom: p(4),
  },
  skeletonUserEmail: {
    marginTop: p(4),
  },
  skeletonSection: {
    backgroundColor: '#fff',
    borderRadius: p(8),
    padding: p(16),
    marginBottom: p(16),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  skeletonSectionTitle: {
    marginBottom: p(16),
  },
  skeletonActionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: p(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  skeletonActionContent: {
    flex: 1,
    marginLeft: p(12),
  },
  skeletonActionTitle: {
    marginBottom: p(2),
  },
  skeletonActionSubtitle: {
    marginTop: p(2),
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f6fbf7',
    padding: p(16),
  },
  errorText: {
    marginTop: p(8),
    fontSize: fontSizes.sm,
    color: '#dc3545',
    fontFamily: 'Poppins-Regular',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: p(16),
    backgroundColor: '#019a34',
    paddingVertical: p(8),
    paddingHorizontal: p(16),
    borderRadius: p(8),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-SemiBold',
  },
  roleText: {
    fontSize: p(13),
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.green,
    textAlign: 'center',
    marginTop: p(2),
  },
});

export default FarmerProfileScreen;
