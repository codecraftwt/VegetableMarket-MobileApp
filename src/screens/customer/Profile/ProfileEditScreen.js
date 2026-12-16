import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, Modal, FlatList } from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import { SuccessModal, ErrorModal, ConfirmationModal } from '../../../components';
import ChangePhoneModal from '../../../components/ChangePhoneModal';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import { fetchProfile, updateProfile, changePassword, deleteProfile } from '../../../redux/slices/profileSlice';
import { addAddress, updateAddress } from '../../../redux/slices/addressesSlice';
import { ROLES, logoutUser } from '../../../redux/slices/authSlice';
import { Country, State, City } from 'country-state-city';

// Helper functions using country-state-city package
const getCountries = () => {
  return Country.getAllCountries().map(country => country.name);
};

const getStatesByCountry = (countryName) => {
  if (!countryName) return [];
  
  // Find country by name
  const country = Country.getAllCountries().find(c => c.name === countryName);
  if (!country) return [];
  
  // Get states for this country
  return State.getStatesOfCountry(country.isoCode).map(state => state.name);
};

const getDistrictsByCountryAndState = (countryName, stateName) => {
  // For now, we'll return cities as districts since the package doesn't have district-level data
  // You can enhance this later with a custom district mapping if needed
  return getCitiesByCountryAndState(countryName, stateName);
};

const getCitiesByCountryAndState = (countryName, stateName) => {
  if (!countryName || !stateName) return [];
  
  // Find country by name
  const country = Country.getAllCountries().find(c => c.name === countryName);
  if (!country) return [];
  
  // Find state by name
  const state = State.getStatesOfCountry(country.isoCode).find(s => s.name === stateName);
  if (!state) return [];
  
  // Get cities for this state
  return City.getCitiesOfState(country.isoCode, state.isoCode).map(city => city.name);
};

// Custom Dropdown Component
const CustomDropdown = ({ label, value, options, onSelect, placeholder, style }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [searchText, setSearchText] = useState('');

  // Check if dropdown should be disabled (no options available)
  const isDisabled = !options || options.length === 0;

  const filteredOptions = useMemo(() => {
    if (!searchText.trim()) return options || [];
    return (options || []).filter(option => 
      option.toLowerCase().includes(searchText.toLowerCase())
    );
  }, [options, searchText]);

  const handleSelect = (selectedValue) => {
    onSelect(selectedValue);
    setIsVisible(false);
    setSearchText('');
  };

  const handlePress = () => {
    if (!isDisabled) {
      setIsVisible(true);
    }
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.dropdownItem}
      onPress={() => handleSelect(item)}
    >
      <Text style={styles.dropdownItemText}>{item}</Text>
    </TouchableOpacity>
  );

  return (
    <>
      <TouchableOpacity
        style={[
          styles.dropdownButton, 
          style,
          isDisabled && styles.dropdownButtonDisabled
        ]}
        onPress={handlePress}
        disabled={isDisabled}
      >
        <Text style={[
          styles.dropdownButtonText,
          !value && styles.dropdownPlaceholderText,
          isDisabled && styles.dropdownDisabledText
        ]}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={p(15)} color={isDisabled ? COLORS.textLight : COLORS.textMuted} />
      </TouchableOpacity>

      <Modal
        visible={isVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select {label}</Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => {
                  setIsVisible(false);
                  setSearchText('');
                }}
              >
                <Ionicons name="close" size={p(18)} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            
            {options && options.length > 0 && (
              <View style={styles.searchWrap}>
                <Ionicons name="search" size={p(16)} color={COLORS.textLight} />
                <TextInput
                  style={styles.searchInput}
                  value={searchText}
                  onChangeText={setSearchText}
                  placeholder={`Search ${label.toLowerCase()}...`}
                  placeholderTextColor={COLORS.textLight}
                  autoCapitalize="none"
                />
              </View>
            )}

            <FlatList
              data={filteredOptions}
              renderItem={renderItem}
              keyExtractor={(item, index) => index.toString()}
              style={styles.optionsList}
              showsVerticalScrollIndicator={true}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>
                    {searchText ? `No ${label.toLowerCase()} found` : `No ${label.toLowerCase()} available`}
                  </Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>
    </>
  );
};

const ProfileEditScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const profileState = useSelector(state => state.profile);
  const addressesState = useSelector(state => state.addresses);
  const authState = useSelector(state => state.auth);
  const { user, address, profile, loading, updateLoading, changePasswordLoading, deleteProfileLoading } = profileState;
  const { addLoading: addAddressLoading, addError: addAddressError, updateLoading: updateAddressLoading, updateError: updateAddressError } = addressesState;
  const { user: authUser } = authState;
  const [activeTab, setActiveTab] = useState('profile');
  const [isAddingNewAddress, setIsAddingNewAddress] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const editDataLoadedRef = useRef(false);

  // Check if user is a customer
  const isCustomer = useMemo(() => {
    return authUser?.role_id === ROLES.CUSTOMER.id;
  }, [authUser]);

  // Check if we should start with address tab (e.g., from checkout)
  useEffect(() => {
    if (route.params?.activeTab) {
      setActiveTab(route.params.activeTab);
    }
  }, [route.params]);

  // Handle editing specific address from AllAddressesScreen - separate useEffect
  useEffect(() => {
    if (route.params?.editAddress) {
      const address = route.params.editAddress;

      // Set all flags immediately
      setEditingAddressId(address.id);
      setIsEditMode(true);
      editDataLoadedRef.current = true;

      const newAddressData = {
        addressLabel: address.address_label || '',
        addressLine: address.address_line || '',
        city: address.city || '',
        taluka: address.taluka || '',
        district: address.district || '',
        state: address.state || '',
        country: address.country || '',
        pincode: address.pincode || '',
      };
      setAddressData(newAddressData);
    }
  }, [route.params?.editAddress]);

  // Handle adding new address from AllAddressesScreen - separate useEffect
  useEffect(() => {
    if (route.params?.addNewAddress) {
      setIsAddingNewAddress(true);
      setEditingAddressId(null);
      setIsEditMode(false);
      editDataLoadedRef.current = false;
      setAddressData({
        addressLabel: '',
        addressLine: '',
        city: '',
        taluka: '',
        district: '',
        state: '',
        country: '',
        pincode: '',
      });
    }
  }, [route.params?.addNewAddress]);

  // Local state for form data
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    alternativePhone: '',
    bio: '',
  });

  // Local state for address data
  const [addressData, setAddressData] = useState({
    addressLabel: '',
    addressLine: '',
    city: '',
    taluka: '',
    district: '',
    state: '',
    country: '',
    pincode: '',
  });

  // Modal states
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showConfirmProfileModal, setShowConfirmProfileModal] = useState(false);
  const [showConfirmAddressModal, setShowConfirmAddressModal] = useState(false);
  const [showConfirmAddAddressModal, setShowConfirmAddAddressModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  // Mobile number changes go through OTP (ChangePhoneModal → POST profile/phone)
  const [showChangePhone, setShowChangePhone] = useState(false);
  const stayOnSuccessClose = useRef(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        alternativePhone: user.alternative_phone || '',
        bio: profile?.bio || '',
      });
    }
  }, [user, profile]);

  useEffect(() => {
    // Opened to add a new address or edit a specific one: never prefill with the saved profile address.
    // (Checked from route params because the isAddingNewAddress state isn't updated yet on the first render.)
    if (route.params?.addNewAddress || route.params?.editAddress) return;

    // Only load profile address data if we're not editing a specific address and not in edit mode and edit data hasn't been loaded
    if (address && !isAddingNewAddress && !editingAddressId && !isEditMode && !editDataLoadedRef.current) {
      const newAddressData = {
        addressLabel: address.address_label || '',
        addressLine: address.address_line || '',
        city: address.city || '',
        taluka: address.taluka || '',
        district: address.district || '',
        state: address.state || '',
        country: address.country || '',
        pincode: address.pincode || '',
      };
      setAddressData(newAddressData);
    } else {
      console.log('BLOCKING profile address loading - edit data loaded or other conditions');
    }
  }, [address, isAddingNewAddress, editingAddressId, isEditMode, route.params?.addNewAddress, route.params?.editAddress]);

  // Handle update address error
  useEffect(() => {
    if (updateAddressError) {
      setErrorMessage(updateAddressError);
      setShowErrorModal(true);
    }
  }, [updateAddressError]);

  // Fetch profile data when component mounts
  useEffect(() => {
    dispatch(fetchProfile());
  }, [dispatch]);

  const handleBackPress = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  // Validation function
  const validateProfileData = useCallback(() => {
    const errors = {};

    // Name validation
    if (!formData.name.trim()) {
      errors.name = 'Name is required';
    } else if (formData.name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters';
    } else if (formData.name.trim().length > 50) {
      errors.name = 'Name must be less than 50 characters';
    } else if (!/^[a-zA-Z\s]+$/.test(formData.name.trim())) {
      errors.name = 'Name can only contain letters and spaces';
    }

    // Email validation (optional)
    if (!formData.email.trim()) {
      // optional: nothing to check
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errors.email = 'Please enter a valid email address';
    } else if (formData.email.trim().length > 100) {
      errors.email = 'Email must be less than 100 characters';
    }

    // Phone validation
    if (!formData.phone.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!/^\d{10}$/.test(formData.phone)) {
      errors.phone = 'Please enter a valid 10-digit phone number';
    }

    // Other number (optional)
    if (formData.alternativePhone) {
      if (!/^\d{10}$/.test(formData.alternativePhone)) {
        errors.alternativePhone = 'Other number must be a valid 10-digit number';
      } else if (formData.alternativePhone === formData.phone) {
        errors.alternativePhone = 'Other number must be different from your mobile number';
      }
    }

    // Bio validation (optional but if provided, validate)
    if (formData.bio.trim() && formData.bio.trim().length > 500) {
      errors.bio = 'Bio must be less than 500 characters';
    }

    return errors;
  }, [formData]);

  const validateAddressData = useCallback(() => {
    const errors = {};

    // Address Label validation
    if (!addressData.addressLabel.trim()) {
      errors.addressLabel = 'Address label is required';
    } else if (addressData.addressLabel.trim().length > 50) {
      errors.addressLabel = 'Address label must be less than 50 characters';
    }

    // Address Line validation
    if (!addressData.addressLine.trim()) {
      errors.addressLine = 'Address line is required';
    } else if (addressData.addressLine.trim().length > 200) {
      errors.addressLine = 'Address line must be less than 200 characters';
    }

    // City validation
    if (!addressData.city.trim()) {
      errors.city = 'City is required';
    } else if (addressData.city.trim().length > 50) {
      errors.city = 'City must be less than 50 characters';
    }

    // Taluka validation
    if (!addressData.taluka.trim()) {
      errors.taluka = 'Taluka is required';
    } else if (addressData.taluka.trim().length > 50) {
      errors.taluka = 'Taluka must be less than 50 characters';
    }

    // District validation
    if (!addressData.district.trim()) {
      errors.district = 'District is required';
    } else if (addressData.district.trim().length > 50) {
      errors.district = 'District must be less than 50 characters';
    }

    // State validation
    if (!addressData.state.trim()) {
      errors.state = 'State is required';
    } else if (addressData.state.trim().length > 50) {
      errors.state = 'State must be less than 50 characters';
    }

    // Country validation
    if (!addressData.country.trim()) {
      errors.country = 'Country is required';
    } else if (addressData.country.trim().length > 50) {
      errors.country = 'Country must be less than 50 characters';
    }

    // Pincode validation
    if (!addressData.pincode.trim()) {
      errors.pincode = 'Pincode is required';
    } else if (!/^\d{6}$/.test(addressData.pincode)) {
      errors.pincode = 'Please enter a valid 6-digit pincode';
    }

    return errors;
  }, [addressData]);

  const handleSaveProfile = useCallback(async () => {
    try {
      // Validate profile data
      const profileErrors = validateProfileData();
      if (Object.keys(profileErrors).length > 0) {
        const errorMessages = Object.values(profileErrors).join('\n');
        setErrorMessage(errorMessages);
        setShowErrorModal(true);
        return;
      }

      // Check if address is complete
      const addressErrors = validateAddressData();
      if (Object.keys(addressErrors).length > 0) {
        setErrorMessage('Please complete your address information to update your profile. All address fields are required.');
        setShowErrorModal(true);
        return;
      }

      // Map the form data to match the API specification
      const updateData = {
        // Profile fields
        name: formData.name,
        phone: formData.phone,
        email: formData.email.trim(),
        alternative_phone: formData.alternativePhone,
        bio: formData.bio,

        // Address fields - map to the correct API field names
        address_label: addressData.addressLabel,
        address_line: addressData.addressLine,
        city: addressData.city,
        taluka: addressData.taluka,
        district: addressData.district,
        state: addressData.state,
        country: addressData.country,
        pincode: addressData.pincode,
      };

      await dispatch(updateProfile(updateData)).unwrap();

      // Refresh profile data after successful update
      dispatch(fetchProfile());

      // Show success modal
      setSuccessMessage('Profile updated successfully!');
      setShowSuccessModal(true);
    } catch (error) {
      console.error('Profile update error:', error);
      // Show error modal
      setErrorMessage((typeof error === 'string' ? error : error?.message) || 'Failed to update profile');
      setShowErrorModal(true);
    }
  }, [formData, addressData, dispatch, validateProfileData, validateAddressData]);

  const handleSaveAddress = useCallback(async () => {
    try {
      // Validate address data
      const addressErrors = validateAddressData();
      if (Object.keys(addressErrors).length > 0) {
        const errorMessages = Object.values(addressErrors).join('\n');
        setErrorMessage(errorMessages);
        setShowErrorModal(true);
        return;
      }

      // If editing an existing address, use the addresses API
      if (editingAddressId) {
        const updateData = {
          address_label: addressData.addressLabel,
          address_line: addressData.addressLine,
          city: addressData.city,
          taluka: addressData.taluka,
          district: addressData.district,
          state: addressData.state,
          country: addressData.country,
          pincode: addressData.pincode,
        };

        await dispatch(updateAddress({ addressId: editingAddressId, addressData: updateData })).unwrap();

        // Show success modal
        setSuccessMessage('Address updated successfully!');
        setShowSuccessModal(true);
      } else {
        // If updating profile address, use the profile API
        const updateData = {
          // Profile fields - keep existing values
          name: formData.name,
          phone: formData.phone,
          bio: formData.bio,

          // Address fields - map to the correct API field names
          address_label: addressData.addressLabel,
          address_line: addressData.addressLine,
          city: addressData.city,
          taluka: addressData.taluka,
          district: addressData.district,
          state: addressData.state,
          country: addressData.country,
          pincode: addressData.pincode,
        };

        await dispatch(updateProfile(updateData)).unwrap();

        // Refresh profile data after successful update
        dispatch(fetchProfile());

        // Show success modal
        setSuccessMessage('Address updated successfully!');
        setShowSuccessModal(true);
      }
    } catch (error) {
      console.error('Address update error:', error);
      // Show error modal
      setErrorMessage((typeof error === 'string' ? error : error?.message) || 'Failed to update address');
      setShowErrorModal(true);
    }
  }, [formData, addressData, dispatch, editingAddressId, validateAddressData]);

  const handleAddAddress = useCallback(async () => {
    // Only allow adding addresses for customers
    if (!isCustomer) {
      setErrorMessage('Adding new addresses is only available for customers');
      setShowErrorModal(true);
      return;
    }

    try {
      // Validate address data
      const addressErrors = validateAddressData();
      if (Object.keys(addressErrors).length > 0) {
        const errorMessages = Object.values(addressErrors).join('\n');
        setErrorMessage(errorMessages);
        setShowErrorModal(true);
        return;
      }

      // Map the address data to match the API specification
      const newAddressData = {
        address_label: addressData.addressLabel,
        address_line: addressData.addressLine,
        city: addressData.city,
        taluka: addressData.taluka,
        district: addressData.district,
        state: addressData.state,
        country: addressData.country,
        pincode: addressData.pincode,
      };

      await dispatch(addAddress(newAddressData)).unwrap();

      // Refresh profile data to get the new address
      dispatch(fetchProfile());

      // Show success modal
      setSuccessMessage('Address added successfully!');
      setShowSuccessModal(true);

      // Reset the adding new address state after showing success modal
      // This will be handled in the success modal close handler
    } catch (error) {
      console.error('Add address error:', error);
      // Show error modal
      setErrorMessage(error.message || 'Failed to add address');
      setShowErrorModal(true);
    }
  }, [addressData, dispatch, isCustomer, validateAddressData]);

  // Modal handlers
  const handleSuccessModalClose = useCallback(() => {
    setShowSuccessModal(false);

    // Phone-number change: just close, stay on this screen
    if (stayOnSuccessClose.current) {
      stayOnSuccessClose.current = false;
      return;
    }

    // Check if we came from CheckoutScreen (when adding address)
    if (route.params?.fromCheckout) {
      // Navigate back to CheckoutScreen
      navigation.navigate('Checkout');
    } else if (route.params?.editAddress) {
      // If editing address from AllAddressesScreen, go back to AllAddressesScreen
      navigation.navigate('AllAddresses');
    } else if (route.params?.addNewAddress) {
      // If adding new address from AllAddressesScreen, go back to AllAddressesScreen
      navigation.navigate('AllAddresses');
    } else if (isAddingNewAddress) {
      // If we were adding a new address, stay on the same screen but reset the adding state
      setIsAddingNewAddress(false);
      // Reset address data to show the newly added address
      if (address) {
        setAddressData({
          addressLabel: address.address_label || '',
          addressLine: address.address_line || '',
          city: address.city || '',
          taluka: address.taluka || '',
          district: address.district || '',
          state: address.state || '',
          country: address.country || '',
          pincode: address.pincode || '',
        });
      }
    } else {
      // For profile updates, stay on the same screen instead of going back
      // This prevents navigation back to register screen
      // Just close the modal and stay on ProfileEditScreen
    }
  }, [navigation, isAddingNewAddress, route.params?.fromCheckout, route.params?.editAddress, route.params?.addNewAddress, address]);

  const handleConfirmProfileSave = useCallback(() => {
    setShowConfirmProfileModal(false);
    handleSaveProfile();
  }, [handleSaveProfile]);

  const handleConfirmAddressSave = useCallback(() => {
    setShowConfirmAddressModal(false);
    handleSaveAddress();
  }, [handleSaveAddress]);

  const handleConfirmAddAddress = useCallback(() => {
    setShowConfirmAddAddressModal(false);
    handleAddAddress();
  }, [handleAddAddress]);

  const handleAddNewAddress = useCallback(() => {
    // Only allow adding new addresses for customers
    if (!isCustomer) {
      setErrorMessage('Adding new addresses is only available for customers');
      setShowErrorModal(true);
      return;
    }

    setIsAddingNewAddress(true);
    setEditingAddressId(null); // Clear editing address ID when adding new
    setIsEditMode(false); // Clear edit mode flag
    editDataLoadedRef.current = false; // Reset edit data loaded flag
    setAddressData({
      addressLabel: '',
      addressLine: '',
      city: '',
      taluka: '',
      district: '',
      state: '',
      country: '',
      pincode: '',
    });
  }, [isCustomer]);

  const handleCancelAddAddress = useCallback(() => {
    setIsAddingNewAddress(false);
    setIsEditMode(false); // Clear edit mode flag
    editDataLoadedRef.current = false; // Reset edit data loaded flag
    if (address) {
      setAddressData({
        addressLabel: address.address_label || '',
        addressLine: address.address_line || '',
        city: address.city || '',
        taluka: address.taluka || '',
        district: address.district || '',
        state: address.state || '',
        country: address.country || '',
        pincode: address.pincode || '',
      });
    }
  }, [address]);

  const [focusedField, setFocusedField] = useState(null);

  // "Change password" tab — POST /change-password
  // current_password only when the account has one (accounts made with an SMS code have none)
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  // Eye button per password field
  const [visiblePw, setVisiblePw] = useState({ current: false, next: false, confirm: false });
  const eyeButton = key => (
    <TouchableOpacity onPress={() => setVisiblePw(prev => ({ ...prev, [key]: !prev[key] }))} hitSlop={8} activeOpacity={0.7}>
      <Ionicons name={visiblePw[key] ? 'eye-off-outline' : 'eye-outline'} size={p(19)} color={COLORS.textMuted} />
    </TouchableOpacity>
  );
  // Opened only for an address (from Checkout / All Addresses): no tabs, just the address form
  const addressOnly = activeTab === 'address';

  const handleChangePassword = useCallback(async () => {
    const { current, next, confirm } = passwords;
    let problem = null;
    if (!next || !confirm) problem = 'Please enter and repeat your new password.';
    else if (next.length < 8) problem = 'New password must be at least 8 characters.';
    else if (next !== confirm) problem = 'New passwords do not match.';
    else if (current && current === next) problem = 'New password must be different from the current one.';
    if (problem) {
      setErrorMessage(problem);
      setShowErrorModal(true);
      return;
    }
    try {
      const result = await dispatch(
        changePassword({ currentPassword: current, newPassword: next, confirmPassword: confirm }),
      ).unwrap();
      setPasswords({ current: '', next: '', confirm: '' });
      stayOnSuccessClose.current = true;
      setSuccessMessage(result?.message || 'Password changed successfully.');
      setShowSuccessModal(true);
    } catch (error) {
      // e.g. "Current password is incorrect"
      setErrorMessage((typeof error === 'string' ? error : error?.message) || 'Failed to change password');
      setShowErrorModal(true);
    }
  }, [passwords, dispatch]);

  // "Delete my account": POST /profile/delete (deactivates), then POST /logout (revokes this token)
  const [showDeleteSection, setShowDeleteSection] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const handleDeleteAccount = useCallback(async () => {
    setShowConfirmDelete(false);
    try {
      await dispatch(deleteProfile()).unwrap();
      await dispatch(logoutUser());
      navigation.reset({ index: 0, routes: [{ name: 'App' }] });
    } catch (error) {
      setErrorMessage((typeof error === 'string' ? error : error?.message) || 'Failed to delete your account');
      setShowErrorModal(true);
    }
  }, [dispatch, navigation]);

  const renderTabButton = (title, tab, icon) => {
    const active = activeTab === tab;
    return (
      <TouchableOpacity
        style={[styles.tabButton, active && styles.activeTabButton]}
        onPress={() => setActiveTab(tab)}
        activeOpacity={0.8}
      >
        <Ionicons name={active ? icon : `${icon}-outline`} size={p(17)} color={active ? COLORS.green : COLORS.textMuted} />
        <Text style={[styles.tabButtonText, active && styles.activeTabButtonText]}>{title}</Text>
      </TouchableOpacity>
    );
  };

  // Optimized form handlers with validation
  const handleNameChange = useCallback((text) => {
    // Only allow letters and spaces, limit length
    const processedText = text.replace(/[^a-zA-Z\s]/g, '').slice(0, 50);
    setFormData(prev => ({ ...prev, name: processedText }));
  }, []);

  const handleEmailChange = useCallback((text) => {
    // Limit email length
    const processedText = text.slice(0, 100);
    setFormData(prev => ({ ...prev, email: processedText }));
  }, []);

  const handlePhoneChange = useCallback((text) => {
    // Only allow numbers and limit to 10 digits
    const processedText = text.replace(/[^0-9]/g, '').slice(0, 10);
    setFormData(prev => ({ ...prev, phone: processedText }));
  }, []);

  const handleAlternativePhoneChange = useCallback((text) => {
    const processedText = text.replace(/[^0-9]/g, '').slice(0, 10);
    setFormData(prev => ({ ...prev, alternativePhone: processedText }));
  }, []);

  const handleBioChange = useCallback((text) => {
    // Limit bio length
    const processedText = text.slice(0, 500);
    setFormData(prev => ({ ...prev, bio: processedText }));
  }, []);

  // Plain render function (not a component) so TextInputs keep focus while typing
  const renderField = useCallback((key, { label, icon, required, optional, multiline, prefix, hint, right, ...inputProps }) => {
    const focused = focusedField === key;
    return (
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>
          {label}
          {required ? <Text style={styles.requiredAsterisk}> *</Text> : null}
          {optional ? <Text style={styles.optionalText}> (optional)</Text> : null}
        </Text>
        <View style={styles.fieldRow}>
        {prefix ? (
          <View style={styles.prefixBox}>
            <Text style={styles.prefixText}>{prefix}</Text>
          </View>
        ) : null}
        <View style={[styles.inputWrap, styles.flex1, multiline && styles.inputWrapMultiline, focused && styles.inputFocused, inputProps.editable === false && styles.inputReadOnly]}>
          {icon ? (
            <Ionicons
              name={icon}
              size={p(17)}
              color={focused ? COLORS.green : COLORS.textLight}
              style={multiline ? styles.multilineIcon : null}
            />
          ) : null}
          <TextInput
            style={[styles.input, multiline && styles.bioInput]}
            placeholderTextColor={COLORS.textLight}
            onFocus={() => setFocusedField(key)}
            onBlur={() => setFocusedField(f => (f === key ? null : f))}
            multiline={multiline}
            {...inputProps}
          />
          {right}
        </View>
        </View>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
    );
  }, [focusedField]);

  const ProfileTab = useMemo(() => (
    <View style={styles.tabContent}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderIcon}>
          <Ionicons name="person-outline" size={p(18)} color={COLORS.green} />
        </View>
        <View style={styles.flex1}>
          <Text style={styles.sectionTitle}>Personal information</Text>
          <Text style={styles.sectionSubtitle}>Keep your details up to date</Text>
        </View>
      </View>

      {renderField('name', {
        label: 'Full name',
        icon: 'person-outline',
        value: formData.name,
        onChangeText: handleNameChange,
        placeholder: 'Enter your full name',
        autoCapitalize: 'words',
        returnKeyType: 'next',
        blurOnSubmit: false,
        maxLength: 50,
      })}

      {renderField('phone', {
        label: 'Mobile number',
        prefix: '+91',
        value: formData.phone,
        onChangeText: handlePhoneChange,
        placeholder: '10-digit mobile number',
        keyboardType: 'phone-pad',
        maxLength: 10,
        // Read-only: a new number must be verified by SMS (ChangePhoneModal)
        editable: false,
      })}
      <View style={styles.changePhoneRow}>
        <Text style={styles.changePhoneHint}>To change it, verify the new number with a code we send by SMS.</Text>
        <TouchableOpacity onPress={() => setShowChangePhone(true)} activeOpacity={0.7} hitSlop={8}>
          <Text style={styles.changePhoneText}>Change</Text>
        </TouchableOpacity>
      </View>

      {renderField('alternativePhone', {
        label: 'Other number',
        optional: true,
        prefix: '+91',
        value: formData.alternativePhone,
        onChangeText: handleAlternativePhoneChange,
        placeholder: 'Another number we can call',
        keyboardType: 'phone-pad',
        returnKeyType: 'next',
        blurOnSubmit: false,
        maxLength: 10,
      })}

      {renderField('email', {
        label: 'Email',
        optional: true,
        icon: 'mail-outline',
        value: formData.email,
        onChangeText: handleEmailChange,
        placeholder: 'you@example.com',
        keyboardType: 'email-address',
        autoCapitalize: 'none',
        returnKeyType: 'next',
        blurOnSubmit: false,
        maxLength: 100,
        hint: 'We send order updates and receipts here. You can also log in with it.',
      })}

      {/* Bio is only for farmers and delivery partners (POST /profile) — not shown to customers */}
    </View>
  ), [formData, handleNameChange, handleEmailChange, handlePhoneChange, handleAlternativePhoneChange, handleBioChange, renderField]);

  // Optimized address handlers with validation
  const handleAddressLabelChange = useCallback((text) => {
    const processedText = text.slice(0, 50);
    setAddressData(prev => ({ ...prev, addressLabel: processedText }));
  }, []);

  const handleAddressLineChange = useCallback((text) => {
    const processedText = text.slice(0, 200);
    setAddressData(prev => ({ ...prev, addressLine: processedText }));
  }, []);

  const handleCityChange = useCallback((selectedCity) => {
    setAddressData(prev => ({ ...prev, city: selectedCity }));
  }, []);

  const handleTalukaChange = useCallback((text) => {
    const processedText = text.slice(0, 50);
    setAddressData(prev => ({ ...prev, taluka: processedText }));
  }, []);

  const handleDistrictChange = useCallback((selectedDistrict) => {
    setAddressData(prev => ({ ...prev, district: selectedDistrict }));
  }, []);

  const handleStateChange = useCallback((selectedState) => {
    setAddressData(prev => ({ 
      ...prev, 
      state: selectedState,
      district: '', // Reset district when state changes
      city: '' // Reset city when state changes
    }));
  }, []);

  const handleCountryChange = useCallback((selectedCountry) => {
    setAddressData(prev => ({ 
      ...prev, 
      country: selectedCountry,
      state: '', // Always reset state when country changes
      district: '', // Always reset district when country changes
      city: '' // Always reset city when country changes
    }));
  }, []);

  // Dynamic options based on selections
  const availableCountries = useMemo(() => getCountries(), []);
  
  const availableStates = useMemo(() => {
    return getStatesByCountry(addressData.country);
  }, [addressData.country]);
  
  const availableDistricts = useMemo(() => {
    return getDistrictsByCountryAndState(addressData.country, addressData.state);
  }, [addressData.country, addressData.state]);
  
  const availableCities = useMemo(() => {
    return getCitiesByCountryAndState(addressData.country, addressData.state);
  }, [addressData.country, addressData.state]);

  const handlePincodeChange = useCallback((text) => {
    // Only allow numbers and limit to 6 digits
    const processedText = text.replace(/[^0-9]/g, '').slice(0, 6);
    setAddressData(prev => ({ ...prev, pincode: processedText }));
  }, []);

  const renderRequiredLabel = useCallback((label) => (
    <Text style={styles.inputLabel}>
      {label}
      <Text style={styles.requiredAsterisk}> *</Text>
    </Text>
  ), []);

  const AddressTab = useMemo(() => {
    return (
      <View style={styles.tabContent}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderIcon}>
            <Ionicons name="location-outline" size={p(18)} color={COLORS.green} />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.sectionTitle}>
              {isAddingNewAddress ? 'Add new address' : editingAddressId ? 'Edit address' : 'Delivery address'}
            </Text>
            <Text style={styles.sectionSubtitle}>Where should we deliver?</Text>
          </View>
          {isAddingNewAddress ? (
            <TouchableOpacity style={styles.cancelButton} onPress={handleCancelAddAddress} activeOpacity={0.8}>
              <Ionicons name="close" size={p(14)} color={COLORS.red} />
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          ) : isCustomer ? (
            <TouchableOpacity
              style={styles.seeAllButton}
              onPress={() => navigation.navigate('AllAddresses')}
              activeOpacity={0.8}
            >
              <Text style={styles.seeAllButtonText}>See all</Text>
              <Ionicons name="chevron-forward" size={p(13)} color={COLORS.green} />
            </TouchableOpacity>
          ) : null}
        </View>

        {renderField('addressLabel', {
          label: 'Address label',
          required: true,
          icon: 'bookmark-outline',
          value: addressData.addressLabel,
          onChangeText: handleAddressLabelChange,
          placeholder: 'e.g. Home, Farm, Office',
          autoCapitalize: 'words',
          returnKeyType: 'next',
          blurOnSubmit: false,
          maxLength: 50,
        })}

        {renderField('addressLine', {
          label: 'Address line',
          required: true,
          icon: 'home-outline',
          value: addressData.addressLine,
          onChangeText: handleAddressLineChange,
          placeholder: 'House no., street, area',
          autoCapitalize: 'words',
          returnKeyType: 'next',
          blurOnSubmit: false,
          maxLength: 200,
        })}

        {/* Row 1: Country and State */}
        <View style={styles.row}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: p(10) }]}>
            {renderRequiredLabel('Country')}
            <CustomDropdown
              label="Country"
              value={addressData.country}
              options={availableCountries}
              onSelect={handleCountryChange}
              placeholder="Select Country"
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            {renderRequiredLabel('State/Province')}
            <CustomDropdown
              label="State"
              value={addressData.state}
              options={availableStates}
              onSelect={handleStateChange}
              placeholder={
                !addressData.country ? "Select Country first" :
                availableStates.length === 0 ? "No states available" :
                "Select State/Province"
              }
            />
          </View>
        </View>

        {/* Row 2: District and City */}
        <View style={styles.row}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: p(10) }]}>
            {renderRequiredLabel('District')}
            <CustomDropdown
              label="District"
              value={addressData.district}
              options={availableDistricts}
              onSelect={handleDistrictChange}
              placeholder={
                !addressData.country ? "Select Country first" :
                !addressData.state ? "Select State first" :
                availableDistricts.length === 0 ? "No districts available" :
                "Select District"
              }
            />
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            {renderRequiredLabel('City/Village')}
            <CustomDropdown
              label="City"
              value={addressData.city}
              options={availableCities}
              onSelect={handleCityChange}
              placeholder={
                !addressData.country ? "Select Country first" :
                !addressData.state ? "Select State first" :
                availableCities.length === 0 ? "No cities available" :
                "Select City"
              }
            />
          </View>
        </View>

        {/* Row 3: Taluka and Pincode */}
        <View style={styles.row}>
          <View style={[styles.inputGroup, { flex: 1, marginRight: p(10) }]}>
            {renderRequiredLabel('Taluka')}
            <View style={[styles.inputWrap, focusedField === 'taluka' && styles.inputFocused]}>
              <TextInput
                style={styles.input}
                value={addressData.taluka}
                onChangeText={handleTalukaChange}
                placeholder="Enter taluka"
                placeholderTextColor={COLORS.textLight}
                onFocus={() => setFocusedField('taluka')}
                onBlur={() => setFocusedField(f => (f === 'taluka' ? null : f))}
                autoCapitalize="words"
                returnKeyType="next"
                blurOnSubmit={false}
                maxLength={50}
              />
            </View>
          </View>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            {renderRequiredLabel('Pincode')}
            <View style={[styles.inputWrap, focusedField === 'pincode' && styles.inputFocused]}>
              <TextInput
                style={styles.input}
                value={addressData.pincode}
                onChangeText={handlePincodeChange}
                placeholder="6-digit pincode"
                placeholderTextColor={COLORS.textLight}
                onFocus={() => setFocusedField('pincode')}
                onBlur={() => setFocusedField(f => (f === 'pincode' ? null : f))}
                keyboardType="numeric"
                returnKeyType="done"
                blurOnSubmit={true}
                maxLength={6}
              />
            </View>
          </View>
        </View>

        {!isAddingNewAddress && isCustomer && (
          <TouchableOpacity style={styles.addNewButton} onPress={handleAddNewAddress} activeOpacity={0.8}>
            <Ionicons name="add-circle-outline" size={p(18)} color={COLORS.green} />
            <Text style={styles.addNewButtonText}>Add new address</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }, [
    focusedField,
    renderField,
    navigation,
    isAddingNewAddress,
    handleCancelAddAddress,
    addressData,
    handleAddressLabelChange,
    handleAddressLineChange,
    handleCityChange,
    handleTalukaChange,
    handleDistrictChange,
    handleStateChange,
    handleCountryChange,
    handlePincodeChange,
    addAddressLoading,
    updateLoading,
    isCustomer,
    handleAddNewAddress,
    editingAddressId,
    updateAddressLoading,
    availableCountries,
    availableStates,
    availableDistricts,
    availableCities,
    renderRequiredLabel
  ]);

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Edit Profile"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={false}
        backgroundColor={COLORS.customerHeader}
      />

      {profileState.error ? (
        <View style={styles.errorContainer}>
          <View style={styles.errorIcon}>
            <Ionicons name="alert-circle-outline" size={p(34)} color={COLORS.red} />
          </View>
          <Text style={styles.errorText}>Failed to load profile</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => dispatch(fetchProfile())} activeOpacity={0.85}>
            <Ionicons name="refresh" size={p(16)} color={COLORS.white} />
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* Tab Navigation: Profile | Change password (addresses are managed in Addresses) */}
          {!addressOnly && (
            <View style={styles.tabContainer}>
              {renderTabButton('Profile', 'profile', 'person')}
              {renderTabButton('Change password', 'password', 'lock-closed')}
            </View>
          )}

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.flex1}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
          >
            <ScrollView
              style={styles.content}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="always"
              bounces={false}
              removeClippedSubviews={false}
            >
              {activeTab === 'profile' ? ProfileTab : activeTab === 'password' ? (
                <>
                <View style={styles.tabContent}>
                  <View style={styles.cardHeader}>
                    <View style={styles.cardHeaderIcon}>
                      <Ionicons name="lock-closed-outline" size={p(18)} color={COLORS.green} />
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.sectionTitle}>Change password</Text>
                      <Text style={styles.sectionSubtitle}>Use at least 8 characters</Text>
                    </View>
                  </View>
                  {renderField('currentPassword', {
                    label: 'Current password',
                    optional: true,
                    icon: 'lock-closed-outline',
                    value: passwords.current,
                    onChangeText: t => setPasswords(prev => ({ ...prev, current: t.slice(0, 50) })),
                    placeholder: 'Your current password',
                    secureTextEntry: !visiblePw.current,
                    right: eyeButton('current'),
                    autoCapitalize: 'none',
                    hint: 'Signed up with an SMS code and never set a password? Leave this empty.',
                  })}
                  {renderField('newPassword', {
                    label: 'New password',
                    icon: 'key-outline',
                    value: passwords.next,
                    onChangeText: t => setPasswords(prev => ({ ...prev, next: t.slice(0, 50) })),
                    placeholder: 'At least 8 characters',
                    secureTextEntry: !visiblePw.next,
                    right: eyeButton('next'),
                    autoCapitalize: 'none',
                  })}
                  {renderField('confirmPassword', {
                    label: 'Repeat new password',
                    icon: 'key-outline',
                    value: passwords.confirm,
                    onChangeText: t => setPasswords(prev => ({ ...prev, confirm: t.slice(0, 50) })),
                    placeholder: 'Repeat new password',
                    secureTextEntry: !visiblePw.confirm,
                    right: eyeButton('confirm'),
                    autoCapitalize: 'none',
                  })}
                  <TouchableOpacity
                    style={[styles.changePasswordButton, changePasswordLoading && styles.saveButtonDisabled]}
                    onPress={handleChangePassword}
                    disabled={changePasswordLoading}
                    activeOpacity={0.85}
                  >
                    {changePasswordLoading ? (
                      <ActivityIndicator size="small" color={COLORS.greenDark} />
                    ) : (
                      <Text style={styles.changePasswordButtonText}>Change password</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {/* Delete my account (collapsible, like the website) - disabled for now
                <View style={styles.deleteCard}>
                  <TouchableOpacity style={styles.deleteHeader} onPress={() => setShowDeleteSection(v => !v)} activeOpacity={0.7}>
                    <Ionicons name={showDeleteSection ? 'caret-down' : 'caret-forward'} size={p(14)} color={COLORS.red} />
                    <Text style={styles.deleteTitle}>Delete my account</Text>
                  </TouchableOpacity>
                  {showDeleteSection && (
                    <>
                      <Text style={styles.deleteText}>
                        Your account will be deactivated and you won't be able to log in with it again.
                        Orders already placed are not affected.
                      </Text>
                      <TouchableOpacity
                        style={[styles.deleteButton, deleteProfileLoading && styles.saveButtonDisabled]}
                        onPress={() => setShowConfirmDelete(true)}
                        disabled={deleteProfileLoading}
                        activeOpacity={0.85}
                      >
                        {deleteProfileLoading ? (
                          <ActivityIndicator size="small" color={COLORS.white} />
                        ) : (
                          <Text style={styles.deleteButtonText}>Delete my account</Text>
                        )}
                      </TouchableOpacity>
                    </>
                  )}
                </View>
                */}
                </>
              ) : AddressTab}
            </ScrollView>

            {/* Sticky save bar (Change password tab has its own buttons) */}
            {activeTab !== 'password' && (
            <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, p(12)) }]}>
              {(() => {
                const isProfile = activeTab === 'profile';
                const busy = isProfile
                  ? updateLoading
                  : isAddingNewAddress
                    ? addAddressLoading
                    : updateLoading || updateAddressLoading;
                const label = isProfile ? 'Save profile' : isAddingNewAddress ? 'Add address' : 'Save address';
                const onPress = isProfile
                  ? () => setShowConfirmProfileModal(true)
                  : isAddingNewAddress
                    ? () => setShowConfirmAddAddressModal(true)
                    : () => setShowConfirmAddressModal(true);
                return (
                  <TouchableOpacity
                    style={[styles.saveButton, busy && styles.saveButtonDisabled]}
                    onPress={onPress}
                    disabled={busy}
                    activeOpacity={0.85}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <>
                        <Ionicons name="checkmark-circle-outline" size={p(18)} color={COLORS.white} />
                        <Text style={styles.saveButtonText}>{label}</Text>
                      </>
                    )}
                  </TouchableOpacity>
                );
              })()}
            </View>
            )}
          </KeyboardAvoidingView>
        </>
      )}

      <ChangePhoneModal
        visible={showChangePhone}
        currentPhone={formData.phone}
        onClose={() => setShowChangePhone(false)}
        onChanged={(newPhone, message) => {
          setShowChangePhone(false);
          setFormData(prev => ({ ...prev, phone: newPhone }));
          dispatch(fetchProfile());
          stayOnSuccessClose.current = true;
          setSuccessMessage(message);
          setShowSuccessModal(true);
        }}
      />

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        title="Success!"
        message={successMessage}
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

      {/* Confirm account deletion - disabled for now
      <ConfirmationModal
        visible={showConfirmDelete}
        onClose={() => setShowConfirmDelete(false)}
        title="Delete account?"
        message="Your account will be deactivated and you will be logged out. This can't be undone from the app."
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleDeleteAccount}
        onCancel={() => setShowConfirmDelete(false)}
        type="danger"
      />
      */}

      {/* Confirm Profile Save Modal */}
      <ConfirmationModal
        visible={showConfirmProfileModal}
        onClose={() => setShowConfirmProfileModal(false)}
        title="Confirm Save"
        message="Are you sure you want to save your profile changes?"
        confirmText="Save"
        cancelText="Cancel"
        onConfirm={handleConfirmProfileSave}
        onCancel={() => setShowConfirmProfileModal(false)}
        type="info"
      />

      {/* Confirm Address Save Modal */}
      <ConfirmationModal
        visible={showConfirmAddressModal}
        onClose={() => setShowConfirmAddressModal(false)}
        title="Confirm Save"
        message="Are you sure you want to save your address changes?"
        confirmText="Save"
        cancelText="Cancel"
        onConfirm={handleConfirmAddressSave}
        onCancel={() => setShowConfirmAddressModal(false)}
        type="info"
      />

      {/* Confirm Add Address Modal */}
      <ConfirmationModal
        visible={showConfirmAddAddressModal}
        onClose={() => setShowConfirmAddAddressModal(false)}
        title="Confirm Add Address"
        message="Are you sure you want to add this new address?"
        confirmText="Add"
        cancelText="Cancel"
        onConfirm={handleConfirmAddAddress}
        onCancel={() => setShowConfirmAddAddressModal(false)}
        type="info"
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

  flex1: { flex: 1 },

  // Tab Navigation
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    marginHorizontal: p(14),
    marginTop: p(14),
    borderRadius: p(14),
    padding: p(4),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: p(10),
    borderRadius: p(10),
    gap: p(6),
  },
  activeTabButton: { backgroundColor: COLORS.greenLight },
  tabButtonText: { fontSize: p(13), color: COLORS.textMuted, fontFamily: 'Poppins-SemiBold' },
  activeTabButtonText: { color: COLORS.green, fontFamily: 'Poppins-SemiBold' },

  // Card
  tabContent: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    padding: p(16),
    marginTop: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    paddingBottom: p(14),
    marginBottom: p(16),
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  cardHeaderIcon: {
    width: p(38),
    height: p(38),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: p(15), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  sectionSubtitle: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular', marginTop: p(1) },

  // Inputs
  inputGroup: { marginBottom: p(14) },
  inputLabel: { fontSize: p(12), color: COLORS.text, marginBottom: p(6), fontFamily: 'Poppins-SemiBold' },
  requiredAsterisk: { color: COLORS.red, fontFamily: 'Poppins-SemiBold' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    minHeight: p(48),
    paddingHorizontal: p(12),
    backgroundColor: '#FAFAFA',
    borderRadius: p(12),
    borderWidth: 1.2,
    borderColor: COLORS.border,
  },
  inputWrapMultiline: { alignItems: 'flex-start', paddingVertical: p(10) },
  multilineIcon: { marginTop: p(2) },
  inputFocused: { borderColor: COLORS.green, backgroundColor: COLORS.white },
  input: {
    flex: 1,
    fontSize: p(14),
    color: COLORS.text,
    fontFamily: 'Poppins-Regular',
    paddingVertical: p(10),
  },
  bioInput: { height: p(90), paddingVertical: 0, textAlignVertical: 'top' },
  counterText: {
    alignSelf: 'flex-end',
    marginTop: -p(8),
    fontSize: p(11),
    color: COLORS.textLight,
    fontFamily: 'Poppins-Regular',
  },
  row: { flexDirection: 'row' },

  // Sticky save bar
  bottomBar: {
    backgroundColor: COLORS.white,
    paddingHorizontal: p(14),
    paddingTop: p(12),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(50),
    backgroundColor: COLORS.green,
    borderRadius: p(14),
  },
  saveButtonText: { color: COLORS.white, fontSize: p(15), fontFamily: 'Poppins-SemiBold' },
  saveButtonDisabled: { opacity: 0.6 },

  // Address header actions
  seeAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(2),
    paddingVertical: p(5),
    paddingHorizontal: p(10),
    borderRadius: p(20),
    backgroundColor: COLORS.greenLight,
  },
  seeAllButtonText: { color: COLORS.green, fontSize: p(12), fontFamily: 'Poppins-SemiBold' },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    paddingVertical: p(5),
    paddingHorizontal: p(10),
    borderRadius: p(20),
    backgroundColor: '#FDECEE',
  },
  cancelButtonText: { color: COLORS.red, fontSize: p(12), fontFamily: 'Poppins-SemiBold' },

  // Add new address
  addNewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(46),
    borderRadius: p(12),
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: COLORS.green,
    backgroundColor: '#F7FBF8',
    marginTop: p(4),
  },
  addNewButtonText: { color: COLORS.green, fontSize: p(14), fontFamily: 'Poppins-SemiBold' },

  // Error state
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: p(24),
  },
  errorIcon: {
    width: p(68),
    height: p(68),
    borderRadius: p(34),
    backgroundColor: '#FDECEE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    marginTop: p(14),
    fontSize: p(15),
    color: COLORS.text,
    fontFamily: 'Poppins-SemiBold',
    textAlign: 'center',
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    marginTop: p(16),
    backgroundColor: COLORS.green,
    paddingVertical: p(10),
    paddingHorizontal: p(24),
    borderRadius: p(12),
  },
  retryButtonText: { color: COLORS.white, fontSize: p(14), fontFamily: 'Poppins-SemiBold' },

  // Custom Dropdown
  dropdownButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: p(6),
    minHeight: p(48),
    paddingHorizontal: p(12),
    backgroundColor: '#FAFAFA',
    borderRadius: p(12),
    borderWidth: 1.2,
    borderColor: COLORS.border,
  },
  dropdownButtonText: { flex: 1, fontSize: p(13), color: COLORS.text, fontFamily: 'Poppins-Regular' },
  dropdownPlaceholderText: { color: COLORS.textLight },
  dropdownButtonDisabled: { backgroundColor: '#F3F3F3', opacity: 0.7 },
  dropdownDisabledText: { color: COLORS.textLight },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderRadius: p(18),
    width: '88%',
    maxHeight: '72%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: p(16),
    paddingVertical: p(14),
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  modalTitle: { fontSize: p(16), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  modalCloseButton: {
    width: p(32),
    height: p(32),
    borderRadius: p(16),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
    margin: p(14),
    marginBottom: p(6),
    paddingHorizontal: p(12),
    height: p(44),
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: { flex: 1, fontSize: p(14), color: COLORS.text, fontFamily: 'Poppins-Regular', paddingVertical: 0 },
  optionsList: { maxHeight: p(320), paddingHorizontal: p(14) },
  dropdownItem: {
    paddingVertical: p(13),
    paddingHorizontal: p(6),
    borderBottomWidth: 1,
    borderBottomColor: '#F3F3F3',
  },
  dropdownItemText: { fontSize: p(14), color: COLORS.text, fontFamily: 'Poppins-Regular' },
  emptyContainer: { alignItems: 'center', padding: p(20) },
  emptyText: { fontSize: p(13), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },
  changePhoneRow: { flexDirection: 'row', alignItems: 'flex-start', gap: p(10), marginTop: -p(6), marginBottom: p(12) },
  changePhoneHint: { flex: 1, fontSize: p(11.5), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  changePhoneText: { fontSize: p(12.5), lineHeight: p(16), fontFamily: 'Poppins-Bold', color: COLORS.green },
  fieldRow: { flexDirection: 'row', alignItems: 'stretch', gap: p(8) },
  prefixBox: {
    paddingHorizontal: p(12),
    borderRadius: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefixText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  inputReadOnly: { backgroundColor: COLORS.bg },
  optionalText: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  fieldHint: { fontSize: p(11.5), lineHeight: p(16), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(5) },
  changePasswordButton: {
    marginTop: p(4),
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    minWidth: p(170),
    height: p(46),
    paddingHorizontal: p(20),
    borderRadius: p(12),
    borderWidth: 1.5,
    borderColor: COLORS.greenDark,
    backgroundColor: COLORS.white,
  },
  changePasswordButtonText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.greenDark },
  deleteCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(14),
    marginTop: p(12),
    marginBottom: p(24),
  },
  deleteHeader: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  deleteTitle: { fontSize: p(14.5), fontFamily: 'Poppins-SemiBold', color: COLORS.red },
  deleteText: { fontSize: p(12), lineHeight: p(18), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(10) },
  deleteButton: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    height: p(42),
    paddingHorizontal: p(18),
    borderRadius: p(10),
    backgroundColor: COLORS.red,
    marginTop: p(12),
  },
  deleteButtonText: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.white },
});

export default ProfileEditScreen;
