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
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import CustomerHeader from '../../../components/CustomerHeader';
import Icon from 'react-native-vector-icons/FontAwesome';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import { requestCameraPermissionAndroid, requestStoragePermissionAndroid } from '../../../utils/permissions';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import { CustomModal } from '../../../components';
import { addVegetable, clearFarmerVegetablesError, clearFarmerVegetablesSuccess } from '../../../redux/slices/farmerVegetablesSlice';
import { fetchVegetableCategories } from '../../../redux/slices/vegetablesSlice';
import { showAlert } from '../../../components/AppAlert';

const AddVegetableScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { loading, error, success, message } = useSelector(state => state.farmerVegetables);
  const { categories, categoriesLoading, categoriesError } = useSelector(state => state.vegetables);
  
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [selectedImages, setSelectedImages] = useState([]);
  const [showDatePicker, setShowDatePicker] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category_id: '',
    price: '',
    unit_type: 'kg',
    stock: '',
    availablestock: '',
    is_organic: '0',
    harvest_date: '',
    grade: '',
  });

  // Categories are now fetched from API via Redux

  const unitTypes = ['kg', 'qty'];
  const grades = ['A', 'B', 'C'];

  useEffect(() => {
    // Clear any lingering success state when component mounts
    dispatch(clearFarmerVegetablesSuccess());
    // Fetch categories from API when component mounts
    dispatch(fetchVegetableCategories());
  }, [dispatch]);

  useEffect(() => {
    if (success && message) {
      setShowSuccessModal(true);
      // Clear the success state immediately to prevent re-triggering
      dispatch(clearFarmerVegetablesSuccess());
    }
  }, [success, message, dispatch]);

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
    }
  }, [error]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };


  const handleImagePicker = () => {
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
      openImageLibrary();
    }, Platform.OS === 'ios' ? 300 : 100);
  };

  const openCamera = async () => {
    const hasPermission = await requestCameraPermissionAndroid();
    if (!hasPermission) {
      showAlert('Permission denied', 'Camera permission is required to take photos');
      return;
    }

    const options = Platform.OS === 'ios' ? {
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 1000,
      maxHeight: 1000,
      presentationStyle: 'pageSheet',
    } : {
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
        setSelectedImages(prev => [...prev, response.assets[0]]);
      }
    });
  };

  const openImageLibrary = async () => {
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

      const options = Platform.OS === 'ios' ? {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        selectionLimit: 5 - selectedImages.length,
        maxWidth: 1000,
        maxHeight: 1000,
        presentationStyle: 'pageSheet',
      } : {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        selectionLimit: 5 - selectedImages.length,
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
        setSelectedImages(prev => [...prev, ...response.assets]);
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
        selectionLimit: 5 - selectedImages.length,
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
        setSelectedImages(prev => [...prev, ...response.assets]);
      } else {
        console.error('No assets in alternative gallery response');
        showAlert('Error', 'No image selected. Please try again.');
      }
    } catch (error) {
      console.error('Alternative gallery error:', error);
      showAlert('Gallery Error', 'No gallery app found on your device. Please install a gallery app or use the camera instead.');
    }
  };

  const removeImage = (index) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) {
      const dateString = selectedDate.toISOString().split('T')[0];
      handleInputChange('harvest_date', dateString);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Select harvest date';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      showAlert('Validation Error', 'Please enter vegetable name');
      return false;
    }
    if (!formData.description.trim()) {
      showAlert('Validation Error', 'Please enter description');
      return false;
    }
    if (!formData.category_id) {
      showAlert('Validation Error', 'Please select a category');
      return false;
    }
    if (!formData.price.trim()) {
      showAlert('Validation Error', 'Please enter price');
      return false;
    }
    if (!formData.stock.trim()) {
      showAlert('Validation Error', 'Please enter stock quantity');
      return false;
    }
    if (!formData.availablestock.trim()) {
      showAlert('Validation Error', 'Please enter available stock');
      return false;
    }
    if (selectedImages.length === 0) {
      showAlert('Validation Error', 'Please select at least one image');
      return false;
    }
    return true;
  };

  const handleSubmit = () => {
    if (!validateForm()) {
      return;
    }

    const submitData = new FormData();
    
    // Add form fields
    submitData.append('name', formData.name.trim());
    submitData.append('description', formData.description.trim());
    submitData.append('category_id', formData.category_id);
    submitData.append('price', formData.price.trim());
    submitData.append('unit_type', formData.unit_type);
    submitData.append('stock', formData.stock.trim());
    submitData.append('availablestock', formData.availablestock.trim());
    submitData.append('is_organic', formData.is_organic);
    
    if (formData.harvest_date) {
      submitData.append('harvest_date', formData.harvest_date);
    }
    if (formData.grade) {
      submitData.append('grade', formData.grade);
    }

    // Add images - use lowercase 'images[]' like other screens
    selectedImages.forEach((image, index) => {
      submitData.append('images[]', {
        uri: image.uri,
        type: image.type,
        name: image.fileName || `vegetable_image_${index}.jpg`,
      });
    });

    dispatch(addVegetable(submitData));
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

  const Label = ({ children, required }) => (
    <Text style={styles.inputLabel}>
      {children}
      {required ? <Text style={styles.required}> *</Text> : null}
    </Text>
  );

  const renderImagePicker = () => (
    <View style={styles.section}>
      <SectionHeader icon="images-outline" title="Photos" subtitle={`Add up to 5 clear photos (${selectedImages.length}/5)`} />
      <View style={styles.imagesGrid}>
        {selectedImages.map((image, index) => (
          <View key={index} style={styles.imageItem}>
            <Image source={{ uri: image.uri }} style={styles.selectedImage} />
            {index === 0 && (
              <View style={styles.coverBadge}>
                <Text style={styles.coverBadgeText}>Cover</Text>
              </View>
            )}
            <TouchableOpacity style={styles.removeImageButton} onPress={() => removeImage(index)} hitSlop={6}>
              <Ionicons name="close" size={p(12)} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        ))}
        {selectedImages.length < 5 && (
          <TouchableOpacity style={styles.addImageTile} onPress={handleImagePicker} activeOpacity={0.7}>
            <Ionicons name="camera-outline" size={p(24)} color={COLORS.green} />
            <Text style={styles.addImageText}>Add photo</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderFormField = (label, field, placeholder, keyboardType = 'default', { required, prefix, suffix } = {}) => (
    <View style={styles.inputGroup}>
      <Label required={required}>{label}</Label>
      <View style={[styles.inputWrap, field === 'description' && styles.inputWrapMultiline]}>
        {prefix ? <Text style={styles.affix}>{prefix}</Text> : null}
        <TextInput
          style={[styles.textInput, field === 'description' && styles.textInputMultiline]}
          value={formData[field]}
          onChangeText={(value) => handleInputChange(field, value)}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textLight}
          keyboardType={keyboardType}
          multiline={field === 'description'}
          numberOfLines={field === 'description' ? 4 : 1}
          textAlignVertical={field === 'description' ? 'top' : 'center'}
        />
        {suffix ? <Text style={styles.affixMuted}>{suffix}</Text> : null}
      </View>
    </View>
  );

  // Chip-style single select
  const renderChips = (field, options, { withCheck } = {}) => (
    <View style={styles.chipsWrap}>
      {options.map((option) => {
        const selected = formData[field] === option.id;
        return (
          <TouchableOpacity
            key={option.id}
            style={[styles.chip, selected && styles.chipSelected]}
            onPress={() => handleInputChange(field, option.id)}
            activeOpacity={0.7}
          >
            {withCheck && selected ? <Ionicons name="checkmark-circle" size={p(14)} color={COLORS.green} /> : null}
            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{option.name}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  // Segmented control (2-3 options)
  const renderSegment = (field, options) => (
    <View style={styles.segment}>
      {options.map((option) => {
        const selected = formData[field] === option.id;
        return (
          <TouchableOpacity
            key={option.id}
            style={[styles.segmentItem, selected && styles.segmentItemSelected]}
            onPress={() => handleInputChange(field, option.id)}
            activeOpacity={0.8}
          >
            <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>{option.name}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const unitLabel = formData.unit_type || 'kg';

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Add Vegetable"
        showBackButton={true}
        showNotification={true}
        onBackPress={() => navigation.goBack()}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex1}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollViewContent}
          keyboardShouldPersistTaps="handled"
        >
          {renderImagePicker()}

          <View style={styles.section}>
            <SectionHeader icon="leaf-outline" title="Basic details" subtitle="What are you selling?" />
            {renderFormField('Vegetable name', 'name', 'e.g. Fresh Tomato', 'default', { required: true })}
            {renderFormField('Description', 'description', 'Describe taste, freshness, how it was grown…', 'default', { required: true })}
            <Label required>Category</Label>
            {categoriesLoading ? (
              <View style={styles.inlineInfo}>
                <ActivityIndicator size="small" color={COLORS.green} />
                <Text style={styles.inlineInfoText}>Loading categories…</Text>
              </View>
            ) : categoriesError ? (
              <View style={[styles.inlineInfo, styles.inlineError]}>
                <Ionicons name="alert-circle-outline" size={p(16)} color={COLORS.red} />
                <Text style={[styles.inlineInfoText, { color: COLORS.red }]}>Failed to load categories</Text>
              </View>
            ) : (
              renderChips('category_id', categories.map(c => ({ id: c.id.toString(), name: c.name })), { withCheck: true })
            )}
          </View>

          <View style={styles.section}>
            <SectionHeader icon="pricetag-outline" title="Pricing & stock" subtitle="Set your price and available quantity" />
            <Label>Sell by</Label>
            {renderSegment('unit_type', unitTypes.map(type => ({ id: type, name: type === 'kg' ? 'Per kg' : type === 'qty' ? 'Per piece' : type })))}
            <View style={styles.spacer} />
            {renderFormField('Price', 'price', '0', 'numeric', { required: true, prefix: '₹', suffix: `/ ${unitLabel}` })}
            <View style={styles.row}>
              <View style={styles.flex1}>
                {renderFormField('Total stock', 'stock', '0', 'numeric', { required: true, suffix: unitLabel })}
              </View>
              <View style={styles.flex1}>
                {renderFormField('Available', 'availablestock', '0', 'numeric', { required: true, suffix: unitLabel })}
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeader icon="ribbon-outline" title="Quality" subtitle="Help customers trust your produce" />
            <Label>Organic</Label>
            {renderSegment('is_organic', [
              { id: '0', name: 'No' },
              { id: '1', name: 'Yes, organic' },
            ])}
            <View style={styles.spacer} />
            <Label>Grade</Label>
            {renderChips('grade', grades.map(grade => ({ id: grade, name: `Grade ${grade}` })))}
            <View style={styles.spacer} />
            <Label>Harvest date</Label>
            <TouchableOpacity style={styles.inputWrap} onPress={() => setShowDatePicker(true)} activeOpacity={0.7}>
              <Ionicons name="calendar-outline" size={p(18)} color={COLORS.green} />
              <Text style={[styles.dateText, !formData.harvest_date && { color: COLORS.textLight }]}>
                {formatDate(formData.harvest_date)}
              </Text>
              <Ionicons name="chevron-down" size={p(16)} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Sticky submit bar */}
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
              <Ionicons name="add-circle-outline" size={p(20)} color={COLORS.white} />
            )}
            <Text style={styles.submitButtonText}>{loading ? 'Adding vegetable…' : 'Add vegetable'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        title="Vegetable Added Successfully!"
        message={message || 'Your vegetable has been added to your inventory.'}
        buttonText="Continue"
        onClose={() => {
          setShowSuccessModal(false);
        }}
        onButtonPress={() => {
          navigation.goBack();
        }}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        message={error}
        onClose={() => {
          setShowErrorModal(false);
          dispatch(clearFarmerVegetablesError());
        }}
      />

      {/* Photo Selection Modal */}
      <CustomModal
        visible={showPhotoModal}
        onClose={handleModalClose}
        onCameraPress={handleCameraOption}
        onGalleryPress={handleGalleryOption}
      />

      {/* Date Picker */}
      {showDatePicker && (
        <DateTimePicker
          value={formData.harvest_date ? new Date(formData.harvest_date) : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleDateChange}
          maximumDate={new Date()}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  scrollViewContent: { padding: p(14), paddingBottom: p(24), gap: p(14) },
  row: { flexDirection: 'row', gap: p(12) },
  spacer: { height: p(14) },

  section: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    padding: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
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

  inputGroup: { marginBottom: p(14) },
  inputLabel: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginBottom: p(6) },
  required: { color: COLORS.red },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: p(48),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    backgroundColor: '#FAFAFA',
    paddingHorizontal: p(12),
    gap: p(8),
  },
  inputWrapMultiline: { alignItems: 'flex-start', paddingVertical: p(10) },
  textInput: {
    flex: 1,
    fontSize: p(14),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    paddingVertical: p(10),
  },
  textInputMultiline: { minHeight: p(84), paddingVertical: 0 },
  affix: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  affixMuted: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  dateText: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-Regular', color: COLORS.text },

  // Chips
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: p(8) },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    paddingHorizontal: p(14),
    paddingVertical: p(8),
    borderRadius: p(20),
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  chipSelected: { borderColor: COLORS.green, backgroundColor: COLORS.greenLight },
  chipText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  chipTextSelected: { color: COLORS.green },

  // Segmented control
  segment: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    padding: p(4),
  },
  segmentItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: p(9), borderRadius: p(9) },
  segmentItemSelected: {
    backgroundColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  segmentTextSelected: { color: COLORS.green },

  inlineInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
    padding: p(12),
    borderRadius: p(10),
    backgroundColor: COLORS.bg,
  },
  inlineError: { backgroundColor: '#FDECEE' },
  inlineInfoText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Photos
  imagesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: p(10) },
  imageItem: { position: 'relative' },
  selectedImage: { width: p(88), height: p(88), borderRadius: p(12), backgroundColor: '#F0F0F0' },
  coverBadge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(12,131,31,0.85)',
    borderBottomLeftRadius: p(12),
    borderBottomRightRadius: p(12),
    paddingVertical: p(2),
    alignItems: 'center',
  },
  coverBadgeText: { color: COLORS.white, fontSize: p(10), fontFamily: 'Poppins-SemiBold' },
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
  addImageTile: {
    width: p(88),
    height: p(88),
    borderRadius: p(12),
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.green,
    backgroundColor: '#F7FFF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addImageText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.green, marginTop: p(4) },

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
    backgroundColor: COLORS.green,
    borderRadius: p(12),
    height: p(50),
  },
  submitButtonDisabled: { backgroundColor: '#8BC49A' },
  submitButtonText: { color: COLORS.white, fontSize: p(15), fontFamily: 'Poppins-Bold' },
});

export default AddVegetableScreen;
