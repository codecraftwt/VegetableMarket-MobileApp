import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Platform,
  Modal,
  KeyboardAvoidingView,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import { SkeletonLoader } from '../../../components';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import ConfirmationModal from '../../../components/ConfirmationModal';
import { 
  fetchFarmById, 
  updateFarm, 
  deleteFarmImage,
  addImageCaption,
  setMainImage,
  clearFarmsError, 
  clearFarmsSuccess,
  clearSelectedFarm 
} from '../../../redux/slices/farmsSlice';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { requestCameraPermissionAndroid, requestStoragePermissionAndroid } from '../../../utils/permissions';
import { showAlert } from '../../../components/AppAlert';

const EditFarmScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { selectedFarm, loading, error, success, message } = useSelector(state => state.farms);
  
  const { farmId } = route.params;
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
  });
  const [images, setImages] = useState([]);
  const [existingImages, setExistingImages] = useState([]);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showDeleteImageModal, setShowDeleteImageModal] = useState(false);
  const [imageToDelete, setImageToDelete] = useState(null);
  const [showCaptionModal, setShowCaptionModal] = useState(false);
  const [imageForCaption, setImageForCaption] = useState(null);
  const [captionText, setCaptionText] = useState('');

  useEffect(() => {
    // Fetch farm details when component mounts
    if (farmId) {
      dispatch(fetchFarmById(farmId));
    }
  }, [dispatch, farmId]);

  // Populate form when farm data is loaded
  useEffect(() => {
    if (selectedFarm) {
      setFormData({
        name: selectedFarm.name || '',
        description: selectedFarm.description || '',
      });
      setExistingImages(selectedFarm.images || []);
    }
  }, [selectedFarm]);

  useEffect(() => {
    // Handle success and error states
    if (success && message) {
      setShowSuccessModal(true);
      dispatch(clearFarmsSuccess());
    }
  }, [success, message, dispatch]);

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
    }
  }, [error]);

  // Clear selected farm when component unmounts
  useEffect(() => {
    return () => {
      dispatch(clearSelectedFarm());
    };
  }, [dispatch]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };


  const handleTakePhoto = async () => {
    const hasPermission = await requestCameraPermissionAndroid();
    if (!hasPermission) {
      showAlert('Permission Denied', 'Camera permission is required to take photos');
      return;
    }

    const options = {
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 1000,
      maxHeight: 1000,
    };

    launchCamera(options, (response) => {
      if (response.didCancel || response.error) {
        return;
      }

      if (response.assets && response.assets[0]) {
        const newImage = {
          uri: response.assets[0].uri,
          type: response.assets[0].type,
          name: response.assets[0].fileName || `farm_image_${Date.now()}.jpg`,
        };
        setImages(prev => [...prev, newImage]);
      }
    });
  };

  const handleSelectFromGallery = async () => {
    try {
      // Check permissions first - only for Android versions below 13
      if (Platform.OS === 'android') {
        const androidVersion = Platform.Version;

        // For Android 13+, no permission check needed
        if (androidVersion < 33) {
          const hasStoragePermission = await requestStoragePermissionAndroid();
          if (!hasStoragePermission) {
            showAlert('Permission Denied', 'Photo access permission is required to select images from your gallery.');
            return;
          }
        }
        // Android 13+ doesn't need permission for photo picker
      }

      // Try with basic options first
      const options = {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        selectionLimit: 5 - images.length,
        maxWidth: 1000,
        maxHeight: 1000,
        presentationStyle: 'fullScreen',
        includeExtra: false,
      };
      const response = await launchImageLibrary(options);

      if (response.didCancel) {
        return;
      }

      if (response.errorCode) {
        
        // If it's the intent error, try with different options
        if (response.errorMessage?.includes('No Activity found to handle Intent')) {
          await tryAlternativeGallery();
          return;
        }
        
        let errorMsg = 'Failed to access gallery. ';
        
        if (response.errorMessage?.includes('permission')) {
          errorMsg += 'Please grant photo access permission in your device settings.';
        } else {
          errorMsg += response.errorMessage || 'Please try again.';
        }
        
        showAlert('Gallery Error', errorMsg);
        return;
      }

      if (response.assets && response.assets.length > 0) {
        const newImages = response.assets.map(asset => ({
          uri: asset.uri,
          type: asset.type,
          name: asset.fileName || `farm_image_${Date.now()}.jpg`,
        }));
        setImages(prev => [...prev, ...newImages]);
      } else {
        console.error('No assets in gallery response');
        showAlert('Error', 'No image selected. Please try again.');
      }
    } catch (error) {
      console.error('Gallery error:', error);
      
      // If it's the intent error, try alternative method
      if (error.message?.includes('No Activity found to handle Intent')) {
        await tryAlternativeGallery();
        return;
      }
      
      let errorMsg = 'Failed to access gallery. ';
      
      if (error.message?.includes('permission')) {
        errorMsg += 'Please grant photo access permission in your device settings.';
      } else {
        errorMsg += error.message || 'Please try again.';
      }
      
      showAlert('Gallery Error', errorMsg);
    }
  };

  const tryAlternativeGallery = async () => {
    try {      
      const alternativeOptions = {
        mediaType: 'photo',
        quality: 0.7,
        includeBase64: false,
        selectionLimit: 5 - images.length,
        maxWidth: 600,
        maxHeight: 600,
        presentationStyle: 'pageSheet',
        includeExtra: false,
        storageOptions: {
          skipBackup: true,
          path: 'images',
        },
      };

      const response = await launchImageLibrary(alternativeOptions);

      if (response.didCancel) {
        return;
      }

      if (response.errorCode) {
        showAlert('Gallery Error', 'No gallery app found on your device. Please install a gallery app or use the camera instead.');
        return;
      }

      if (response.assets && response.assets.length > 0) {
        const newImages = response.assets.map(asset => ({
          uri: asset.uri,
          type: asset.type,
          name: asset.fileName || `farm_image_${Date.now()}.jpg`,
        }));
        setImages(prev => [...prev, ...newImages]);
      } else {
        console.error('No assets in alternative gallery response');
        showAlert('Error', 'No image selected. Please try again.');
      }
    } catch (error) {
      console.error('Alternative gallery error:', error);
      showAlert('Gallery Error', 'No gallery app found on your device. Please install a gallery app or use the camera instead.');
    }
  };

  const handleRemoveNewImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleRemoveExistingImage = (imageId) => {
    const image = existingImages.find(img => img.id === imageId);
    setImageToDelete(image);
    setShowDeleteImageModal(true);
  };

  const confirmDeleteImage = () => {
    if (imageToDelete) {
      dispatch(deleteFarmImage(imageToDelete.id));
    }
    setShowDeleteImageModal(false);
    setImageToDelete(null);
  };

  const handleAddCaption = (image) => {
    setImageForCaption(image);
    setCaptionText(image.caption || '');
    setShowCaptionModal(true);
  };

  const handleSetMainImage = (imageId) => {
    dispatch(setMainImage(imageId));
  };

  const confirmAddCaption = () => {
    if (imageForCaption && captionText.trim()) {
      dispatch(addImageCaption({ 
        imageId: imageForCaption.id, 
        caption: captionText.trim() 
      }));
    }
    setShowCaptionModal(false);
    setImageForCaption(null);
    setCaptionText('');
  };

  const handleSubmit = () => {
    // Validation
    if (!formData.name.trim()) {
      showAlert('Validation Error', 'Please enter farm name');
      return;
    }

    if (!formData.description.trim()) {
      showAlert('Validation Error', 'Please enter farm description');
      return;
    }

    if (images.length === 0 && existingImages.length === 0) {
      showAlert('Validation Error', 'Please add at least one image');
      return;
    }

    // Create FormData for API
    const submitData = new FormData();
    submitData.append('name', formData.name.trim());
    submitData.append('description', formData.description.trim());
    
    images.forEach((image, index) => {
      submitData.append('images[]', {
        uri: image.uri,
        type: image.type || 'image/jpeg',
        name: image.name,
      });
    });

    dispatch(updateFarm({ farmId, farmData: submitData }));
  };

  const closeCaptionModal = () => {
    setShowCaptionModal(false);
    setImageForCaption(null);
    setCaptionText('');
  };

  const SectionHeader = ({ icon, title, subtitle }) => (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionIcon}>
        <Ionicons name={icon} size={p(18)} color={COLORS.green} />
      </View>
      <View style={styles.flex1}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );

  const renderForm = () => (
    <View style={styles.section}>
      <SectionHeader icon="leaf-outline" title="Farm details" subtitle="Update your farm information" />

      <Text style={styles.inputLabel}>
        Farm name<Text style={styles.required}> *</Text>
      </Text>
      <TextInput
        style={styles.textInput}
        value={formData.name}
        onChangeText={(value) => handleInputChange('name', value)}
        placeholder="e.g. Green Valley Farm"
        placeholderTextColor={COLORS.textLight}
      />

      <Text style={[styles.inputLabel, styles.mt]}>
        Description<Text style={styles.required}> *</Text>
      </Text>
      <TextInput
        style={[styles.textInput, styles.textArea]}
        value={formData.description}
        onChangeText={(value) => handleInputChange('description', value)}
        placeholder="Location, crops grown, farming practices…"
        placeholderTextColor={COLORS.textLight}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
      />
    </View>
  );

  const renderImagePicker = () => (
    <View style={styles.section}>
      <SectionHeader
        icon="images-outline"
        title="Farm photos"
        subtitle={`${existingImages.length + images.length} photo${existingImages.length + images.length === 1 ? '' : 's'}`}
      />

      <View style={styles.pickerButtons}>
        <TouchableOpacity style={styles.pickerButton} onPress={handleTakePhoto} activeOpacity={0.8}>
          <Ionicons name="camera-outline" size={p(18)} color={COLORS.green} />
          <Text style={styles.pickerButtonText}>Take photo</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.pickerButton} onPress={handleSelectFromGallery} activeOpacity={0.8}>
          <Ionicons name="image-outline" size={p(18)} color={COLORS.green} />
          <Text style={styles.pickerButtonText}>From gallery</Text>
        </TouchableOpacity>
      </View>

      {existingImages.length > 0 && (
        <>
          <Text style={styles.subLabel}>Current photos</Text>
          <View style={styles.imagesGrid}>
            {existingImages.map((image) => (
              <View key={image.id} style={styles.imageItem}>
                <View>
                  <Image source={{ uri: `https://kisancart.in/storage/${image.image_path}` }} style={styles.imagePreview} />
                  {image.is_main === 1 && (
                    <View style={styles.mainBadge}>
                      <Ionicons name="star" size={p(9)} color={COLORS.text} />
                      <Text style={styles.mainBadgeText}>Main</Text>
                    </View>
                  )}
                  <TouchableOpacity
                    style={styles.removeImageButton}
                    onPress={() => handleRemoveExistingImage(image.id)}
                    hitSlop={6}
                  >
                    <Ionicons name="close" size={p(12)} color={COLORS.white} />
                  </TouchableOpacity>
                </View>
                <View style={styles.imageActions}>
                  <TouchableOpacity style={styles.imageActionButton} onPress={() => handleAddCaption(image)} hitSlop={4}>
                    <Ionicons name="create-outline" size={p(14)} color={COLORS.green} />
                  </TouchableOpacity>
                  {image.is_main !== 1 && (
                    <TouchableOpacity style={styles.imageActionButton} onPress={() => handleSetMainImage(image.id)} hitSlop={4}>
                      <Ionicons name="star-outline" size={p(14)} color="#D9A100" />
                    </TouchableOpacity>
                  )}
                </View>
                {image.caption ? (
                  <Text style={styles.captionText} numberOfLines={2}>{image.caption}</Text>
                ) : null}
              </View>
            ))}
          </View>
          <Text style={styles.hint}>✎ add caption  ·  ☆ set as main photo</Text>
        </>
      )}

      {images.length > 0 && (
        <>
          <Text style={styles.subLabel}>New photos</Text>
          <View style={styles.imagesGrid}>
            {images.map((image, index) => (
              <View key={index} style={styles.imageItem}>
                <View>
                  <Image source={{ uri: image.uri }} style={styles.imagePreview} />
                  <View style={styles.newBadge}>
                    <Text style={styles.newBadgeText}>New</Text>
                  </View>
                  <TouchableOpacity style={styles.removeImageButton} onPress={() => handleRemoveNewImage(index)} hitSlop={6}>
                    <Ionicons name="close" size={p(12)} color={COLORS.white} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );

  const renderSkeletonLoader = () => (
    <View style={styles.content}>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(18)} width="40%" borderRadius={p(4)} />
        <SkeletonLoader height={p(48)} width="100%" borderRadius={p(12)} />
        <SkeletonLoader height={p(100)} width="100%" borderRadius={p(12)} />
      </View>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(18)} width="35%" borderRadius={p(4)} />
        <SkeletonLoader height={p(88)} width="100%" borderRadius={p(12)} />
      </View>
    </View>
  );

  const header = (
    <CustomerHeader
      title="Edit Farm"
      showBackButton={true}
      showNotification={true}
      onBackPress={() => navigation.navigate('FarmDetails', { farmId })}
      onNotificationPress={handleNotificationPress}
      navigation={navigation}
    />
  );

  if (loading && !selectedFarm) {
    return (
      <View style={styles.container}>
        {header}
        {renderSkeletonLoader()}
      </View>
    );
  }

  if (!selectedFarm) {
    return (
      <View style={styles.container}>
        {header}
        <View style={styles.errorContainer}>
          <View style={styles.errorIcon}>
            <Ionicons name="leaf-outline" size={p(40)} color={COLORS.green} />
          </View>
          <Text style={styles.errorTitle}>Farm not found</Text>
          <Text style={styles.errorMessage}>The farm you're trying to edit could not be found.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {header}

      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {renderForm()}
          {renderImagePicker()}
        </ScrollView>

        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="checkmark-circle-outline" size={p(20)} color={COLORS.white} />
            )}
            <Text style={styles.submitButtonText}>{loading ? 'Saving…' : 'Save changes'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        message={message}
        onClose={() => {
          setShowSuccessModal(false);
          dispatch(clearFarmsSuccess());
          // Navigate back to farm details after successful update (not for image deletion)
          if (message && !message.includes('Image deleted')) {
            navigation.goBack();
          }
        }}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        message={error}
        onClose={() => {
          setShowErrorModal(false);
          dispatch(clearFarmsError());
        }}
      />

      {/* Delete Image Confirmation Modal */}
      <ConfirmationModal
        visible={showDeleteImageModal}
        title="Delete photo?"
        message="This photo will be permanently removed from your farm."
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={confirmDeleteImage}
        onCancel={() => {
          setShowDeleteImageModal(false);
          setImageToDelete(null);
        }}
        confirmButtonStyle="destructive"
        icon="delete-alert"
      />

      {/* Caption Modal */}
      <Modal visible={showCaptionModal} transparent animationType="fade" onRequestClose={closeCaptionModal}>
        <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.modalOverlay} onPress={closeCaptionModal}>
            <Pressable style={styles.captionCard} onPress={() => {}}>
              <View style={styles.captionIcon}>
                <Ionicons name="create-outline" size={p(24)} color={COLORS.green} />
              </View>
              <Text style={styles.captionTitle}>Photo caption</Text>
              <Text style={styles.captionSubtitle}>Describe what this photo shows</Text>
              <TextInput
                style={styles.captionInput}
                value={captionText}
                onChangeText={setCaptionText}
                placeholder="e.g. Tomato field in December"
                placeholderTextColor={COLORS.textLight}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
              <View style={styles.captionButtons}>
                <TouchableOpacity style={[styles.captionButton, styles.captionCancel]} onPress={closeCaptionModal}>
                  <Text style={styles.captionCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.captionButton, styles.captionSave]} onPress={confirmAddCaption}>
                  <Text style={styles.captionSaveText}>Save</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(24), gap: p(14) },
  mt: { marginTop: p(14) },

  section: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: p(16) },
  sectionIcon: {
    width: p(38),
    height: p(38),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(12),
  },
  sectionTitle: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text },
  sectionSubtitle: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: -p(2) },

  inputLabel: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginBottom: p(6) },
  required: { color: COLORS.red },
  textInput: {
    minHeight: p(48),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    backgroundColor: '#FAFAFA',
    paddingHorizontal: p(12),
    paddingVertical: p(10),
    fontSize: p(14),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
  },
  textArea: { minHeight: p(110) },

  // Photos
  pickerButtons: { flexDirection: 'row', gap: p(10) },
  pickerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(46),
    borderRadius: p(12),
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.green,
    backgroundColor: '#F7FFF8',
  },
  pickerButtonText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  subLabel: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted, marginTop: p(16), marginBottom: p(8) },
  imagesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: p(12) },
  imageItem: { width: p(88) },
  imagePreview: { width: p(88), height: p(88), borderRadius: p(12), backgroundColor: '#F0F0F0' },
  mainBadge: {
    position: 'absolute',
    left: p(4),
    top: p(4),
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(2),
    backgroundColor: COLORS.yellow,
    borderRadius: p(10),
    paddingHorizontal: p(6),
    paddingVertical: p(1),
  },
  mainBadgeText: { fontSize: p(9), fontFamily: 'Poppins-Bold', color: COLORS.text },
  newBadge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(37,111,239,0.85)',
    borderBottomLeftRadius: p(12),
    borderBottomRightRadius: p(12),
    paddingVertical: p(2),
    alignItems: 'center',
  },
  newBadgeText: { fontSize: p(10), fontFamily: 'Poppins-SemiBold', color: COLORS.white },
  removeImageButton: {
    position: 'absolute',
    top: -p(6),
    right: -p(6),
    width: p(22),
    height: p(22),
    borderRadius: p(11),
    backgroundColor: COLORS.text,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageActions: { flexDirection: 'row', gap: p(6), marginTop: p(6) },
  imageActionButton: {
    flex: 1,
    height: p(28),
    borderRadius: p(8),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionText: { fontSize: p(10), lineHeight: p(14), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(4) },
  hint: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textLight, marginTop: p(10) },

  // Bottom bar
  bottomBar: {
    backgroundColor: COLORS.white,
    paddingHorizontal: p(14),
    paddingTop: p(10),
    paddingBottom: p(14),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(50),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
  },
  submitButtonDisabled: { backgroundColor: '#8BC49A' },
  submitButtonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },

  // Not found
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: p(32) },
  errorIcon: {
    width: p(88),
    height: p(88),
    borderRadius: p(44),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(16) },
  errorMessage: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, textAlign: 'center', marginTop: p(4) },

  // Skeleton
  skeletonSection: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
    gap: p(10),
  },

  // Caption modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: p(28),
  },
  captionCard: {
    width: '100%',
    maxWidth: p(340),
    backgroundColor: COLORS.white,
    borderRadius: p(20),
    padding: p(20),
    alignItems: 'center',
  },
  captionIcon: {
    width: p(52),
    height: p(52),
    borderRadius: p(26),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(12),
  },
  captionTitle: { fontSize: p(17), fontFamily: 'Poppins-Bold', color: COLORS.text },
  captionSubtitle: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(2) },
  captionInput: {
    width: '100%',
    minHeight: p(84),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    backgroundColor: '#FAFAFA',
    padding: p(12),
    marginTop: p(14),
    fontSize: p(14),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
  },
  captionButtons: { flexDirection: 'row', gap: p(10), width: '100%', marginTop: p(18) },
  captionButton: { flex: 1, height: p(46), borderRadius: p(12), alignItems: 'center', justifyContent: 'center' },
  captionCancel: { backgroundColor: COLORS.bg },
  captionSave: { backgroundColor: COLORS.green },
  captionCancelText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  captionSaveText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },
});

export default EditFarmScreen;
