import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import { SuccessModal, ErrorModal, ConfirmationModal } from '../../../components';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAllAddresses, setPrimaryAddress, deleteAddress } from '../../../redux/slices/addressesSlice';
import { ROLES } from '../../../redux/slices/authSlice';

const AllAddressesScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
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

  const getLabelIcon = (label = '') => {
    const l = label.toLowerCase();
    if (l.includes('home') || l.includes('house')) return 'home-outline';
    if (l.includes('office') || l.includes('work')) return 'briefcase-outline';
    if (l.includes('farm')) return 'leaf-outline';
    return 'location-outline';
  };

  // Plain render function (no remounts)
  const renderAddressCard = (address, isPrimary) => (
    <View key={address.id} style={[styles.addressCard, isPrimary && styles.primaryAddressCard]}>
      <View style={styles.cardTop}>
        <View style={[styles.labelIcon, isPrimary && styles.labelIconPrimary]}>
          <Ionicons
            name={getLabelIcon(address.address_label)}
            size={p(18)}
            color={isPrimary ? COLORS.white : COLORS.green}
          />
        </View>
        <View style={styles.flex1}>
          <View style={styles.labelRow}>
            <Text style={styles.addressLabel} numberOfLines={1}>
              {address.address_label || 'Unnamed address'}
            </Text>
            {isPrimary && (
              <View style={styles.primaryBadge}>
                <Ionicons name="checkmark-circle" size={p(12)} color={COLORS.green} />
                <Text style={styles.primaryBadgeText}>Primary</Text>
              </View>
            )}
          </View>
          <Text style={styles.addressText}>{formatAddress(address)}</Text>
        </View>
      </View>

      <View style={styles.cardActions}>
        {!isPrimary ? (
          <TouchableOpacity
            style={[styles.setPrimaryButton, setPrimaryLoading && styles.actionButtonDisabled]}
            onPress={() => handleSetPrimary(address)}
            disabled={setPrimaryLoading}
            activeOpacity={0.8}
          >
            {setPrimaryLoading ? (
              <ActivityIndicator size="small" color={COLORS.green} />
            ) : (
              <>
                <Ionicons name="star-outline" size={p(14)} color={COLORS.green} />
                <Text style={styles.setPrimaryButtonText}>Set as primary</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <Text style={styles.deliverHint}>Default for deliveries</Text>
        )}

        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.iconAction}
            onPress={() => handleEditAddress(address)}
            activeOpacity={0.8}
          >
            <Ionicons name="create-outline" size={p(17)} color={COLORS.text} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconAction, styles.iconActionDanger, deleteLoading && styles.actionButtonDisabled]}
            onPress={() => handleDeleteAddress(address)}
            disabled={deleteLoading}
            activeOpacity={0.8}
          >
            {deleteLoading ? (
              <ActivityIndicator size="small" color={COLORS.red} />
            ) : (
              <Ionicons name="trash-outline" size={p(17)} color={COLORS.red} />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const EmptyState = useMemo(() => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name="location-outline" size={p(40)} color={COLORS.green} />
      </View>
      <Text style={styles.emptyTitle}>No addresses yet</Text>
      <Text style={styles.emptySubtitle}>
        Add an address so we know where to deliver your fresh vegetables.
      </Text>
      {isCustomer && (
        <TouchableOpacity style={styles.addFirstAddressButton} onPress={handleAddNewAddress} activeOpacity={0.85}>
          <Ionicons name="add" size={p(18)} color={COLORS.white} />
          <Text style={styles.addFirstAddressButtonText}>Add address</Text>
        </TouchableOpacity>
      )}
    </View>
  ), [isCustomer, handleAddNewAddress]);

  const sortedAddresses = useMemo(() => {
    if (!primaryAddress) return addresses;
    return [...addresses].sort((a, b) => (b.id === primaryAddress.id) - (a.id === primaryAddress.id));
  }, [addresses, primaryAddress]);

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="My Addresses"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={false}
        backgroundColor={COLORS.customerHeader}
      />

      {loading && addresses.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.green} />
          <Text style={styles.loadingText}>Loading addresses...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <View style={styles.errorIcon}>
            <Ionicons name="alert-circle-outline" size={p(34)} color={COLORS.red} />
          </View>
          <Text style={styles.errorText}>Failed to load addresses</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => dispatch(fetchAllAddresses())} activeOpacity={0.85}>
            <Ionicons name="refresh" size={p(16)} color={COLORS.white} />
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : addresses.length === 0 ? (
        EmptyState
      ) : (
        <>
          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <Text style={styles.countText}>
              {addresses.length} saved {addresses.length === 1 ? 'address' : 'addresses'}
            </Text>
            {sortedAddresses.map(address =>
              renderAddressCard(address, !!primaryAddress && primaryAddress.id === address.id),
            )}
          </ScrollView>

          {isCustomer && (
            <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, p(12)) }]}>
              <TouchableOpacity style={styles.addNewAddressButton} onPress={handleAddNewAddress} activeOpacity={0.85}>
                <Ionicons name="add-circle-outline" size={p(19)} color={COLORS.white} />
                <Text style={styles.addNewAddressButtonText}>Add new address</Text>
              </TouchableOpacity>
            </View>
          )}
        </>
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
        title="Set primary address"
        message={`Use "${selectedAddress?.address_label}" as your primary address?`}
        confirmText="Set primary"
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
        title="Delete address"
        message={`Delete "${addressToDelete?.address_label || 'this address'}"? This cannot be undone.`}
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
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { flex: 1, paddingHorizontal: p(14) },
  scrollContent: { flexGrow: 1, paddingTop: p(14), paddingBottom: p(20) },
  countText: {
    fontSize: p(12),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-SemiBold',
    marginBottom: p(10),
    marginLeft: p(2),
  },

  // Address card
  addressCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    padding: p(14),
    marginBottom: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  primaryAddressCard: { borderColor: COLORS.green, borderWidth: 1.5 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: p(12) },
  labelIcon: {
    width: p(40),
    height: p(40),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelIconPrimary: { backgroundColor: COLORS.green },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: p(8), marginBottom: p(3) },
  addressLabel: { flexShrink: 1, fontSize: p(15), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  primaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(3),
    backgroundColor: COLORS.greenLight,
    paddingHorizontal: p(8),
    paddingVertical: p(2),
    borderRadius: p(10),
  },
  primaryBadgeText: { color: COLORS.green, fontSize: p(10), fontFamily: 'Poppins-SemiBold' },
  addressText: { fontSize: p(13), color: COLORS.textMuted, lineHeight: p(19), fontFamily: 'Poppins-Regular' },

  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: p(12),
    paddingTop: p(12),
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  setPrimaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(5),
    paddingVertical: p(6),
    paddingHorizontal: p(12),
    borderRadius: p(20),
    borderWidth: 1,
    borderColor: '#CDEBD2',
    backgroundColor: COLORS.white,
  },
  setPrimaryButtonText: { color: COLORS.green, fontSize: p(12), fontFamily: 'Poppins-SemiBold' },
  deliverHint: { fontSize: p(12), color: COLORS.textLight, fontFamily: 'Poppins-Regular' },
  actionButtons: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  iconAction: {
    width: p(36),
    height: p(36),
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },
  iconActionDanger: { borderColor: '#F8D3D7', backgroundColor: '#FFF7F8' },
  actionButtonDisabled: { opacity: 0.6 },

  // Sticky add button
  bottomBar: {
    backgroundColor: COLORS.white,
    paddingHorizontal: p(14),
    paddingTop: p(12),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  addNewAddressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(50),
    borderRadius: p(14),
    backgroundColor: COLORS.green,
  },
  addNewAddressButtonText: { color: COLORS.white, fontSize: p(15), fontFamily: 'Poppins-SemiBold' },

  // Empty state
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: p(32) },
  emptyIconCircle: {
    width: p(88),
    height: p(88),
    borderRadius: p(44),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: p(17), color: COLORS.text, fontFamily: 'Poppins-SemiBold', marginTop: p(16), marginBottom: p(6) },
  emptySubtitle: {
    fontSize: p(13),
    color: COLORS.textMuted,
    fontFamily: 'Poppins-Regular',
    textAlign: 'center',
    lineHeight: p(19),
    marginBottom: p(22),
  },
  addFirstAddressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.green,
    paddingVertical: p(12),
    paddingHorizontal: p(26),
    borderRadius: p(14),
  },
  addFirstAddressButtonText: { color: COLORS.white, fontSize: p(14), fontFamily: 'Poppins-SemiBold' },

  // Loading / error
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: p(24) },
  loadingText: { marginTop: p(12), fontSize: p(13), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },
  errorIcon: {
    width: p(68),
    height: p(68),
    borderRadius: p(34),
    backgroundColor: '#FDECEE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: { marginTop: p(14), fontSize: p(15), color: COLORS.text, fontFamily: 'Poppins-SemiBold', textAlign: 'center' },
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
});

export default AllAddressesScreen;
