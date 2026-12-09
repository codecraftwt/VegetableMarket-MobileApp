import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import { SuccessModal, ErrorModal, ConfirmationModal } from '../../../components';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAllAddresses, setPrimaryAddress, deleteAddress } from '../../../redux/slices/addressesSlice';
import { ROLES } from '../../../redux/slices/authSlice';

const AllAddressesScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const addressesState = useSelector(state => state.addresses);
  const authState = useSelector(state => state.auth);
  const { addresses, primaryAddress, loading, error, setPrimaryLoading, setPrimaryError, deleteLoading, deleteError } = addressesState;
  const { user: authUser } = authState;

  // Check if user is a customer
  const isCustomer = useMemo(() => {
    return authUser?.role_id === ROLES.CUSTOMER.id;
  }, [authUser]);

  // Modal states
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [addressToDelete, setAddressToDelete] = useState(null);

  // Fetch addresses when component mounts and when screen comes into focus
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      dispatch(fetchAllAddresses());
    });
    
    // Also fetch on initial mount
    dispatch(fetchAllAddresses());
    
    return unsubscribe;
  }, [dispatch, navigation]);

  // Handle set primary error
  useEffect(() => {
    if (setPrimaryError) {
      setErrorMessage(setPrimaryError);
      setShowErrorModal(true);
    }
  }, [setPrimaryError]);

  // Handle delete error
  useEffect(() => {
    if (deleteError) {
      setErrorMessage(deleteError);
      setShowErrorModal(true);
    }
  }, [deleteError]);

  const handleBackPress = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  const handleSetPrimary = useCallback((address) => {
    setSelectedAddress(address);
    setShowConfirmModal(true);
  }, []);

  const handleConfirmSetPrimary = useCallback(async () => {
    if (!selectedAddress) return;

    try {
      // Update the primary address via API
      await dispatch(setPrimaryAddress(selectedAddress.id)).unwrap();
      
      setShowConfirmModal(false);
      setSuccessMessage('Primary address updated successfully!');
      setShowSuccessModal(true);
    } catch (error) {
      console.error('Set primary address error:', error);
      setErrorMessage(error.message || 'Failed to set primary address');
      setShowErrorModal(true);
    }
  }, [selectedAddress, dispatch]);

  const handleEditAddress = useCallback((address) => {
    // Navigate to ProfileEditScreen with address tab active and address data
    navigation.navigate('ProfileEdit', {
      activeTab: 'address',
      editAddress: address
    });
  }, [navigation]);

  const handleAddNewAddress = useCallback(() => {
    // Navigate to ProfileEditScreen with address tab active for adding new address
    navigation.navigate('ProfileEdit', {
      activeTab: 'address',
      addNewAddress: true
    });
  }, [navigation]);

  const handleDeleteAddress = useCallback((address) => {
    // Prevent deleting the last address
    if (addresses.length === 1) {
      setErrorMessage('Cannot delete the last address. You must have at least one address.');
      setShowErrorModal(true);
      return;
    }
    
    setAddressToDelete(address);
    setShowDeleteConfirmModal(true);
  }, [addresses.length]);

  const handleConfirmDelete = useCallback(async () => {
    if (!addressToDelete) return;

    try {
      await dispatch(deleteAddress(addressToDelete.id)).unwrap();
      
      setShowDeleteConfirmModal(false);
      setAddressToDelete(null);
      setSuccessMessage('Address deleted successfully!');
      setShowSuccessModal(true);
    } catch (error) {
      console.error('Delete address error:', error);
      setErrorMessage(error.message || 'Failed to delete address');
      setShowErrorModal(true);
    }
  }, [addressToDelete, dispatch]);

  const handleCancelDelete = useCallback(() => {
    setShowDeleteConfirmModal(false);
    setAddressToDelete(null);
  }, []);

  const formatAddress = useCallback((address) => {
    const parts = [
      address.address_line,
      address.city,
      address.taluka,
      address.district,
      address.state,
      address.country,
      address.pincode
    ].filter(Boolean);
    
    return parts.join(', ');
  }, []);

  const AddressCard = useCallback(({ address, isPrimary }) => (
    <View style={[styles.addressCard, isPrimary && styles.primaryAddressCard]}>
      <View style={styles.addressHeader}>
        <View style={styles.addressTitleContainer}>
          <View style={styles.locationIconCircle}>
            <Icon name="map-marker" size={16} color={COLORS.green} />
          </View>
          <Text style={[styles.addressLabel, isPrimary && styles.primaryAddressLabel]}>
            {address.address_label || 'Unnamed Address'}
          </Text>
          {isPrimary && (
            <View style={styles.primaryBadge}>
              <Text style={styles.primaryBadgeText}>Primary</Text>
            </View>
          )}
        </View>
        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={[styles.deleteActionButton, deleteLoading && styles.actionButtonDisabled]}
            onPress={() => handleDeleteAddress(address)}
            disabled={deleteLoading}
          >
            {deleteLoading ? (
              <ActivityIndicator size="small" color={COLORS.red} />
            ) : (
              <Icon name="trash" size={16} color={COLORS.red} />
            )}
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.editActionButton}
            onPress={() => handleEditAddress(address)}
          >
            <Icon name="edit" size={16} color={COLORS.green} />
          </TouchableOpacity>
        </View>
      </View>
      
      <Text style={[styles.addressText, isPrimary && styles.primaryAddressText]}>
        {formatAddress(address)}
      </Text>
      
      {!isPrimary && (
        <TouchableOpacity 
          style={[styles.setPrimaryButton, setPrimaryLoading && styles.setPrimaryButtonDisabled]}
          onPress={() => handleSetPrimary(address)}
          disabled={setPrimaryLoading}
        >
          {setPrimaryLoading ? (
            <ActivityIndicator size="small" color={COLORS.green} />
          ) : (
            <>
              <Icon name="star" size={14} color={COLORS.green} />
              <Text style={styles.setPrimaryButtonText}>Set as Primary</Text>
            </>
          )}
        </TouchableOpacity>
      )}
    </View>
  ), [formatAddress, handleEditAddress, handleDeleteAddress, handleSetPrimary, setPrimaryLoading, deleteLoading]);

  const EmptyState = useMemo(() => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Icon name="map-marker" size={38} color={COLORS.green} />
      </View>
      <Text style={styles.emptyTitle}>No Addresses Found</Text>
      <Text style={styles.emptySubtitle}>
        You haven't added any addresses yet. Add your first address to get started.
      </Text>
      {isCustomer && (
        <TouchableOpacity 
          style={styles.addFirstAddressButton}
          onPress={handleAddNewAddress}
        >
          <Icon name="plus" size={16} color={COLORS.white} />
          <Text style={styles.addFirstAddressButtonText}>Add Address</Text>
        </TouchableOpacity>
      )}
    </View>
  ), [isCustomer, handleAddNewAddress]);

  return (
    <View style={styles.container}>
      <CustomerHeader 
        title="All Addresses"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={false}
      />
      
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.green} />
          <Text style={styles.loadingText}>Loading addresses...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Icon name="exclamation-triangle" size={48} color={COLORS.red} />
          <Text style={styles.errorText}>Failed to load addresses</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => dispatch(fetchAllAddresses())}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : addresses.length === 0 ? (
        EmptyState
      ) : (
        <ScrollView 
          style={styles.content} 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.addressesList}>
            {addresses.map((address) => (
              <AddressCard 
                key={address.id} 
                address={address} 
                isPrimary={primaryAddress && primaryAddress.id === address.id}
              />
            ))}
          </View>
          
          {isCustomer && (
            <TouchableOpacity 
              style={styles.addNewAddressButton}
              onPress={handleAddNewAddress}
            >
              <Icon name="plus" size={16} color={COLORS.green} />
              <Text style={styles.addNewAddressButtonText}>Add New Address</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Success!"
        message={successMessage}
        buttonText="Continue"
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

      {/* Confirm Set Primary Modal */}
      <ConfirmationModal
        visible={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Set Primary Address"
        message={`Are you sure you want to set "${selectedAddress?.address_label}" as your primary address?`}
        confirmText="Set Primary"
        cancelText="Cancel"
        onConfirm={handleConfirmSetPrimary}
        onCancel={() => setShowConfirmModal(false)}
        confirmButtonStyle="primary"
        icon="map-marker-check"
      />

      {/* Confirm Delete Modal */}
      <ConfirmationModal
        visible={showDeleteConfirmModal}
        onClose={handleCancelDelete}
        title="Delete Address"
        message={`Are you sure you want to delete "${addressToDelete?.address_label || 'this address'}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmButtonStyle="destructive"
        icon="delete-alert"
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
  
  // Addresses List
  addressesList: {
    marginTop: p(14),
  },
  addressCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  primaryAddressCard: {
    borderColor: COLORS.green,
    borderWidth: 1.5,
    backgroundColor: COLORS.white,
  },
  addressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: p(8),
  },
  addressTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  locationIconCircle: {
    width: p(28),
    height: p(28),
    borderRadius: p(14),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(8),
  },
  addressLabel: {
    fontSize: p(15),
    color: COLORS.text,
    fontFamily: 'Poppins-Bold',
    marginRight: p(8),
  },
  primaryAddressLabel: {
    color: COLORS.text,
  },
  primaryBadge: {
    backgroundColor: COLORS.greenLight,
    paddingHorizontal: p(8),
    paddingVertical: p(2),
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: '#D6EEDB',
  },
  primaryBadgeText: {
    color: COLORS.green,
    fontSize: p(11),
    fontFamily: 'Poppins-SemiBold',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
  },
  deleteActionButton: {
    padding: p(7),
    borderRadius: p(8),
    backgroundColor: '#FDECEE',
  },
  editActionButton: {
    padding: p(7),
    borderRadius: p(8),
    backgroundColor: COLORS.greenLight,
  },
  actionButtonDisabled: {
    opacity: 0.6,
  },
  addressText: {
    fontSize: fontSizes.sm,
    color: COLORS.textMuted,
    lineHeight: p(20),
    fontFamily: 'Poppins-Regular',
    marginBottom: p(8),
    paddingLeft: p(36),
  },
  primaryAddressText: {
    color: COLORS.textMuted,
    marginBottom: 0,
  },
  setPrimaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginLeft: p(36),
    paddingVertical: p(6),
    paddingHorizontal: p(12),
    borderRadius: p(8),
    backgroundColor: COLORS.greenLight,
    borderWidth: 1,
    borderColor: '#D6EEDB',
  },
  setPrimaryButtonText: {
    color: COLORS.green,
    fontSize: fontSizes.xs,
    fontFamily: 'Poppins-SemiBold',
    marginLeft: p(5),
  },
  setPrimaryButtonDisabled: {
    opacity: 0.6,
  },

  // Add New Address Button
  addNewAddressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    paddingVertical: p(14),
    paddingHorizontal: p(24),
    borderRadius: p(14),
    marginTop: p(12),
    borderWidth: 1.5,
    borderColor: COLORS.green,
    borderStyle: 'dashed',
  },
  addNewAddressButtonText: {
    color: COLORS.green,
    fontSize: p(14),
    fontFamily: 'Poppins-Bold',
    marginLeft: p(8),
  },

  // Empty State
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: p(32),
  },
  emptyIconCircle: {
    width: p(84),
    height: p(84),
    borderRadius: p(42),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: fontSizes.lg,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Bold',
    marginTop: p(16),
    marginBottom: p(8),
  },
  emptySubtitle: {
    fontSize: fontSizes.sm,
    color: '#666',
    fontFamily: 'Poppins-Regular',
    textAlign: 'center',
    lineHeight: p(20),
    marginBottom: p(24),
  },
  addFirstAddressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.green,
    paddingVertical: p(12),
    paddingHorizontal: p(24),
    borderRadius: p(10),
  },
  addFirstAddressButtonText: {
    color: COLORS.white,
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-Bold',
    marginLeft: p(8),
  },

  // Loading and Error States
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
  },
  loadingText: {
    marginTop: p(16),
    fontSize: fontSizes.sm,
    color: COLORS.text,
    fontFamily: 'Poppins-SemiBold',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    padding: p(16),
  },
  errorText: {
    marginTop: p(16),
    fontSize: fontSizes.sm,
    color: COLORS.red,
    fontFamily: 'Poppins-SemiBold',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: p(16),
    backgroundColor: COLORS.green,
    paddingVertical: p(10),
    paddingHorizontal: p(24),
    borderRadius: p(10),
  },
  retryButtonText: {
    color: '#fff',
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-Bold',
  },
});

export default AllAddressesScreen;
