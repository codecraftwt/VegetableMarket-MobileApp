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
import { requestStoragePermissionAndroid } from '../../../utils/permissions';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import { CustomModal, SkeletonLoader } from '../../../components';
import { 
  updateVegetable, 
  fetchVegetableById,
  clearFarmerVegetablesError, 
  clearFarmerVegetablesSuccess,
} from '../../../redux/slices/farmerVegetablesSlice';
import { fetchVegetableCategories } from '../../../redux/slices/vegetablesSlice';
import { showAlert } from '../../../components/AppAlert';

const EditVegetableScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { loading, error, success, message, selectedVegetable } = useSelector(state => state.farmerVegetables);
  const { categories, categoriesLoading, categoriesError } = useSelector(state => state.vegetables);
  
  const { vegetableId } = route.params;

  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [selectedImages, setSelectedImages] = useState([]);
  const [existingImages, setExistingImages] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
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
    grade: 'A',
  });

  // Categories are now fetched from API via Redux

  const unitTypes = ['kg', 'qty', 'bunch', 'packet'];
  const grades = ['A', 'B', 'C'];

  const normalizeUnitTypeForForm = (unitType) => {
    if (unitType === 'packets') {
      return 'packet';
    }

    return unitType || 'kg';
  };

  const normalizeUnitTypeForSubmit = (unitType) => {
    // The edit screen exposes "packet", but the create flow and backend payloads
    // are aligned around quantity-based units. Normalize here to avoid update
    // validation failures when users choose packet-style units.
    if (unitType === 'packet' || unitType === 'packets') {
      return 'qty';
    }

    return unitType;
  };

  useEffect(() => {
    // Clear any lingering success state when component mounts
    dispatch(clearFarmerVegetablesSuccess());
    
    // Fetch categories from API
    dispatch(fetchVegetableCategories());
    
    // Fetch vegetable details when component mounts
    if (vegetableId) {
      dispatch(fetchVegetableById(vegetableId));
    }
  }, [dispatch, vegetableId]);

  useEffect(() => {
    if (selectedVegetable) {
      setFormData({
        name: selectedVegetable.name || '',
        description: selectedVegetable.description || '',
        category_id: selectedVegetable.category_id?.toString() || '',
        price: selectedVegetable.price_per_kg || '',
        unit_type: normalizeUnitTypeForForm(selectedVegetable.unit_type),
        stock: selectedVegetable.stock_kg?.toString() || '',
        availablestock: selectedVegetable.quantity_available?.toString() || '',
        is_organic: selectedVegetable.is_organic?.toString() || '0',
        harvest_date: selectedVegetable.harvest_date || '',
        grade: selectedVegetable.grade || 'A',
      });
      
      if (selectedVegetable.images) {
        setExistingImages(selectedVegetable.images);
      }
    }
  }, [selectedVegetable]);

  useEffect(() => {
    if (success && message && isSubmitting) {
      setShowSuccessModal(true);
      setIsSubmitting(false);
      // Clear the success state immediately to prevent re-triggering
      dispatch(clearFarmerVegetablesSuccess());
    }
  }, [success, message, isSubmitting, dispatch]);

  useEffect(() => {
    if (error && isSubmitting) {
      setShowErrorModal(true);
      setIsSubmitting(false);
    }
  }, [error, isSubmitting]);

  // Don't clear selected vegetable when component unmounts to preserve state for VegetableDetailsScreen

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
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

  const openCamera = () => {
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
        const newImage = {
          uri: response.assets[0].uri,
          type: response.assets[0].type,
          name: response.assets[0].fileName || 'image.jpg',
        };
        setSelectedImages(prev => [...prev, newImage]);
      }
    });
  };


  const openImageLibrary = async () => {
    try {
      // Check permissions first - only for Android versions below 13
      if (Platform.OS === 'android') {
        const androidVersion = Platform.Version;

        if (androidVersion < 33) {
          const hasStoragePermission = await requestStoragePermissionAndroid();
          if (!hasStoragePermission) {
            showAlert('Permission Denied', 'Photo access permission is required to select images from your gallery.');
            return;
          }
        }
      }

      const options = Platform.OS === 'ios' ? {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        selectionLimit: 5 - existingImages.length - selectedImages.length,
        maxWidth: 1000,
        maxHeight: 1000,
        presentationStyle: 'pageSheet',
      } : {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        selectionLimit: 5 - existingImages.length - selectedImages.length,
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
          name: asset.fileName || 'image.jpg',
        }));
        setSelectedImages(prev => [...prev, ...newImages]);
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
        selectionLimit: 5 - existingImages.length - selectedImages.length,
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
          name: asset.fileName || 'image.jpg',
        }));
        setSelectedImages(prev => [...prev, ...newImages]);
      } else {
        console.error('No assets in alternative gallery response');
        showAlert('Error', 'No image selected. Please try again.');
      }
    } catch (error) {
      console.error('Alternative gallery error:', error);
      showAlert('Gallery Error', 'No gallery app found on your device. Please install a gallery app or use the camera instead.');
    }
  };

  const removeSelectedImage = (index) => {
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

  const validateForm = () => {
    if (!formData.name.trim()) {
      showAlert('Error', 'Please enter vegetable name');
      return false;
    }
    if (!formData.description.trim()) {
      showAlert('Error', 'Please enter description');
      return false;
    }
    if (!formData.category_id) {
      showAlert('Error', 'Please select category');
      return false;
    }
    if (!formData.price || parseFloat(formData.price) <= 0) {
      showAlert('Error', 'Please enter valid price');
      return false;
    }
    if (!formData.stock || parseFloat(formData.stock) <= 0) {
      showAlert('Error', 'Please enter valid stock');
      return false;
    }
    if (!formData.availablestock || parseFloat(formData.availablestock) <= 0) {
      showAlert('Error', 'Please enter valid available stock');
      return false;
    }
    if (!formData.harvest_date) {
      showAlert('Error', 'Please select harvest date');
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setIsSubmitting(true);
    
    const submitData = new FormData();
    submitData.append('name', formData.name);
    submitData.append('description', formData.description);
    submitData.append('category_id', formData.category_id);
    submitData.append('price', formData.price);
    submitData.append('unit_type', normalizeUnitTypeForSubmit(formData.unit_type));
    submitData.append('stock', formData.stock);
    submitData.append('availablestock', formData.availablestock);
    submitData.append('is_organic', formData.is_organic);
    submitData.append('harvest_date', formData.harvest_date);
    submitData.append('grade', formData.grade);

    // Add new images - use lowercase 'images[]' like AddVegetableScreen
    selectedImages.forEach((image, index) => {
      submitData.append('images[]', {
        uri: image.uri,
        type: image.type,
        name: image.name,
      });
    });
    dispatch(updateVegetable({ vegetableId, vegetableData: submitData }));
  };

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const renderSkeletonLoader = () => (
    <View style={styles.skeletonContainer}>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(20)} width="30%" borderRadius={p(4)} />
        <SkeletonLoader height={p(50)} width="100%" borderRadius={p(8)} />
      </View>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(20)} width="25%" borderRadius={p(4)} />
        <SkeletonLoader height={p(100)} width="100%" borderRadius={p(8)} />
      </View>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(20)} width="35%" borderRadius={p(4)} />
        <View style={styles.skeletonRow}>
          <SkeletonLoader height={p(50)} width="48%" borderRadius={p(8)} />
          <SkeletonLoader height={p(50)} width="48%" borderRadius={p(8)} />
        </View>
      </View>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(20)} width="40%" borderRadius={p(4)} />
        <View style={styles.skeletonRow}>
          <SkeletonLoader height={p(50)} width="48%" borderRadius={p(8)} />
          <SkeletonLoader height={p(50)} width="48%" borderRadius={p(8)} />
        </View>
      </View>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(20)} width="30%" borderRadius={p(4)} />
        <SkeletonLoader height={p(100)} width="100%" borderRadius={p(8)} />
      </View>
    </View>
  );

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

  const totalImages = existingImages.length + selectedImages.length;

  const renderImagePicker = () => (
    <View style={styles.section}>
      <SectionHeader icon="images-outline" title="Photos" subtitle={`Up to 5 photos (${totalImages}/5)`} />
      <View style={styles.imagesGrid}>
        {existingImages.map((image, index) => (
          <View key={`existing-${index}`} style={styles.imageItem}>
            <Image source={{ uri: `https://kisancart.in/storage/${image.image_path}` }} style={styles.selectedImage} />
            <View style={styles.coverBadge}>
              <Text style={styles.coverBadgeText}>{index === 0 ? 'Cover' : 'Current'}</Text>
            </View>
          </View>
        ))}
        {selectedImages.map((image, index) => (
          <View key={`new-${index}`} style={styles.imageItem}>
            <Image source={{ uri: image.uri }} style={styles.selectedImage} />
            <View style={[styles.coverBadge, styles.newBadge]}>
              <Text style={styles.coverBadgeText}>New</Text>
            </View>
            <TouchableOpacity style={styles.removeImageButton} onPress={() => removeSelectedImage(index)} hitSlop={6}>
              <Ionicons name="close" size={p(12)} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        ))}
        {totalImages < 5 && (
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
            <Text style={[styles.segmentText, selected && styles.segmentTextSelected]} numberOfLines={1}>
              {option.name}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const UNIT_LABELS = { kg: 'Per kg', qty: 'Per piece', bunch: 'Bunch', packet: 'Packet' };
  const unitLabel = formData.unit_type || 'kg';

  const header = (
    <CustomerHeader
      title="Edit Vegetable"
      showBackButton={true}
      showNotification={true}
      onBackPress={() => navigation.goBack()}
      onNotificationPress={handleNotificationPress}
      navigation={navigation}
    />
  );

  if (loading && !selectedVegetable) {
    return (
      <View style={styles.container}>
        {header}
        {renderSkeletonLoader()}
      </View>
    );
  }

  if (!selectedVegetable && !loading) {
    return (
      <View style={styles.container}>
        {header}
        <View style={styles.notFound}>
          <View style={styles.notFoundIcon}>
            <Ionicons name="leaf-outline" size={p(40)} color={COLORS.green} />
          </View>
          <Text style={styles.notFoundTitle}>Vegetable not found</Text>
          <Text style={styles.notFoundText}>It may have been deleted. Go back and try again.</Text>
          <TouchableOpacity style={styles.notFoundButton} onPress={() => navigation.goBack()}>
            <Text style={styles.notFoundButtonText}>Go back</Text>
          </TouchableOpacity>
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
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollViewContent}
          keyboardShouldPersistTaps="handled"
        >
          {renderImagePicker()}

          <View style={styles.section}>
            <SectionHeader icon="leaf-outline" title="Basic details" subtitle="Name, description and category" />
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
            <SectionHeader icon="pricetag-outline" title="Pricing & stock" subtitle="Update price and available quantity" />
            <Label required>Sell by</Label>
            {renderSegment('unit_type', unitTypes.map(type => ({ id: type, name: UNIT_LABELS[type] || type })))}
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
            <Label required>Grade</Label>
            {renderChips('grade', grades.map(grade => ({ id: grade, name: `Grade ${grade}` })))}
            <View style={styles.spacer} />
            <Label required>Harvest date</Label>
            <TouchableOpacity style={styles.inputWrap} onPress={() => setShowDatePicker(true)} activeOpacity={0.7}>
              <Ionicons name="calendar-outline" size={p(18)} color={COLORS.green} />
              <Text style={[styles.dateText, !formData.harvest_date && { color: COLORS.textLight }]}>
                {formatDate(formData.harvest_date)}
              </Text>
              <Ionicons name="chevron-down" size={p(16)} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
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
            <Text style={styles.submitButtonText}>{loading ? 'Saving changes…' : 'Save changes'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        title="Vegetable Updated Successfully!"
        message={message || 'Your vegetable has been updated successfully.'}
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
  newBadge: { backgroundColor: 'rgba(37,111,239,0.85)' },

  // Skeleton
  skeletonContainer: { padding: p(14), gap: p(14) },
  skeletonSection: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
    gap: p(12),
  },
  skeletonRow: { flexDirection: 'row', justifyContent: 'space-between', gap: p(10) },

  // Not found
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: p(32) },
  notFoundIcon: {
    width: p(88),
    height: p(88),
    borderRadius: p(44),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundTitle: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(16) },
  notFoundText: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, textAlign: 'center', marginTop: p(4) },
  notFoundButton: {
    marginTop: p(18),
    backgroundColor: COLORS.green,
    borderRadius: p(10),
    paddingHorizontal: p(24),
    paddingVertical: p(10),
  },
  notFoundButtonText: { color: COLORS.white, fontSize: p(14), fontFamily: 'Poppins-Bold' },

  submitButtonText: { color: COLORS.white, fontSize: p(15), fontFamily: 'Poppins-Bold' },
});

export default EditVegetableScreen;
