import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import CustomerHeader from '../../../components/CustomerHeader';
import { SuccessModal, ErrorModal, ConfirmationModal } from '../../../components';
import Ionicons from 'react-native-vector-icons/Ionicons';
import SkeletonLoader from '../../../components/SkeletonLoader';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { 
  fetchAdvertisements, 
  deleteAdvertisement,
  clearAdvertisementError, 
  clearAdvertisementSuccess 
} from '../../../redux/slices/advertisementSlice';

const AdvertisementManagementScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { advertisements, loading, error, success, message, deleting } = useSelector((state) => state.advertisement);

  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showDeleteConfirmationModal, setShowDeleteConfirmationModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [advertisementToDelete, setAdvertisementToDelete] = useState(null);

  useEffect(() => {
    const loadAdvertisements = async () => {
      try {
        await dispatch(fetchAdvertisements()).unwrap();
      } catch (error) {
        console.log('Failed to load advertisements:', error);
      }
    };
    loadAdvertisements();
  }, [dispatch]);

  // Handle success/error states - Only handle delete success here
  useEffect(() => {
    if (success && message && message.includes('deleted') && !showSuccessModal) {
      setShowSuccessModal(true);
      dispatch(clearAdvertisementSuccess());
    }
  }, [success, message, dispatch, showSuccessModal]);

  useEffect(() => {
    if (error) {
      // Only show error modal if it's not a "no advertisements" case
      if (!error.includes('FarmerAdvertisementController') || !error.includes('does not exist')) {
        setShowErrorModal(true);
      }
      dispatch(clearAdvertisementError());
    }
  }, [error, dispatch]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleCreateAdvertisement = () => {
    navigation.navigate('CreateAdvertisement');
  };

  const handleEditAdvertisement = (advertisement) => {
    navigation.navigate('EditAdvertisement', { advertisement });
  };

  const handleDeleteAdvertisement = (advertisement) => {
    setAdvertisementToDelete(advertisement);
    setShowDeleteConfirmationModal(true);
  };

  const confirmDeleteAdvertisement = () => {
    if (advertisementToDelete) {
      dispatch(deleteAdvertisement(advertisementToDelete.id));
      setShowDeleteConfirmationModal(false);
      setAdvertisementToDelete(null);
    }
  };

  const cancelDeleteAdvertisement = () => {
    setShowDeleteConfirmationModal(false);
    setAdvertisementToDelete(null);
  };

  const onRefresh = () => {
    setRefreshing(true);
    dispatch(fetchAdvertisements()).finally(() => {
      setRefreshing(false);
    });
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return String(dateString);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // Soft status pill: [text, background, icon]
  const STATUS = {
    pending: ['#B7791F', '#FFF6E5', 'time-outline'],
    approved: [COLORS.green, COLORS.greenLight, 'checkmark-circle-outline'],
    active: ['#1565C0', '#E3F2FD', 'play-circle-outline'],
    rejected: [COLORS.red, '#FDECEE', 'close-circle-outline'],
    expired: [COLORS.textMuted, '#EFEFEF', 'stop-circle-outline'],
  };
  const getStatus = (status) => STATUS[(status || 'pending').toLowerCase()] || STATUS.pending;
  const prettyStatus = (status) => {
    const s = status || 'pending';
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  const StatusPill = ({ status, floating }) => {
    const [color, bg, icon] = getStatus(status);
    return (
      <View style={[styles.statusPill, { backgroundColor: bg }, floating && styles.statusPillFloating]}>
        <Ionicons name={icon} size={p(12)} color={color} />
        <Text style={[styles.statusText, { color }]}>{prettyStatus(status)}</Text>
      </View>
    );
  };

  const renderAdvertisementCard = (advertisement) => (
    <View key={advertisement.id} style={styles.adCard}>
      {advertisement.image ? (
        <View>
          <Image
            source={{ uri: `https://kisancart.in/storage/${advertisement.image}` }}
            style={styles.adImage}
            resizeMode="cover"
          />
          <View style={styles.imageOverlayRow}>
            <StatusPill status={advertisement.status} floating />
            <Text style={styles.idBadge}>#{advertisement.id}</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.adBody}>
        {!advertisement.image && (
          <View style={styles.inlineStatusRow}>
            <StatusPill status={advertisement.status} />
            <Text style={styles.idText}>#{advertisement.id}</Text>
          </View>
        )}

        <Text style={styles.adTitle} numberOfLines={2}>{advertisement.title}</Text>
        {advertisement.message ? (
          <Text style={styles.adMessage} numberOfLines={3}>{advertisement.message}</Text>
        ) : null}

        <View style={styles.dateRow}>
          <Ionicons name="calendar-outline" size={p(14)} color={COLORS.green} />
          <Text style={styles.dateText}>
            {formatDate(advertisement.from)}  →  {formatDate(advertisement.to)}
          </Text>
        </View>

        {advertisement.rejection_reason ? (
          <View style={styles.rejectionBox}>
            <Ionicons name="information-circle-outline" size={p(16)} color={COLORS.red} />
            <Text style={styles.rejectionText}>
              <Text style={styles.rejectionLabel}>Rejected: </Text>
              {advertisement.rejection_reason}
            </Text>
          </View>
        ) : null}

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={[styles.actionButton, styles.editButton]}
            onPress={() => handleEditAdvertisement(advertisement)}
            activeOpacity={0.8}
          >
            <Ionicons name="create-outline" size={p(16)} color={COLORS.green} />
            <Text style={[styles.actionText, { color: COLORS.green }]}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.deleteButton, deleting && styles.disabled]}
            onPress={() => handleDeleteAdvertisement(advertisement)}
            disabled={deleting}
            activeOpacity={0.8}
          >
            <Ionicons name="trash-outline" size={p(16)} color={COLORS.red} />
            <Text style={[styles.actionText, { color: COLORS.red }]}>{deleting ? 'Deleting…' : 'Delete'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.centerState}>
      <View style={styles.stateIcon}>
        <Ionicons name="megaphone-outline" size={p(40)} color={COLORS.green} />
      </View>
      <Text style={styles.stateTitle}>No advertisements yet</Text>
      <Text style={styles.stateText}>Promote your produce to more customers with your first advertisement.</Text>
      <TouchableOpacity style={styles.primaryButton} onPress={handleCreateAdvertisement} activeOpacity={0.85}>
        <Ionicons name="add" size={p(18)} color={COLORS.white} />
        <Text style={styles.primaryButtonText}>Create advertisement</Text>
      </TouchableOpacity>
    </View>
  );

  const renderLoadingSkeleton = () => (
    <View style={styles.content}>
      {[1, 2].map((item) => (
        <View key={item} style={styles.adCard}>
          <SkeletonLoader width="100%" height={p(150)} borderRadius={0} />
          <View style={styles.skeletonBody}>
            <SkeletonLoader width="65%" height={p(18)} borderRadius={p(4)} />
            <SkeletonLoader width="90%" height={p(12)} borderRadius={p(4)} />
            <SkeletonLoader width="50%" height={p(12)} borderRadius={p(4)} />
            <View style={styles.cardActions}>
              <SkeletonLoader width="48%" height={p(40)} borderRadius={p(10)} />
              <SkeletonLoader width="48%" height={p(40)} borderRadius={p(10)} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );

  const renderErrorState = () => (
    <View style={styles.centerState}>
      <View style={[styles.stateIcon, { backgroundColor: '#FDECEE' }]}>
        <Ionicons name="cloud-offline-outline" size={p(40)} color={COLORS.red} />
      </View>
      <Text style={styles.stateTitle}>Couldn't load advertisements</Text>
      <Text style={styles.stateText}>{error || 'Something went wrong. Please try again.'}</Text>
      <TouchableOpacity style={styles.primaryButton} onPress={() => dispatch(fetchAdvertisements())} activeOpacity={0.85}>
        <Ionicons name="refresh" size={p(18)} color={COLORS.white} />
        <Text style={styles.primaryButtonText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Advertisements"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      {loading && !refreshing ? (
        renderLoadingSkeleton()
      ) : error && !error.includes('FarmerAdvertisementController') ? (
        renderErrorState()
      ) : advertisements.length === 0 ? (
        renderEmptyState()
      ) : (
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.green]} tintColor={COLORS.green} />
          }
        >
          <View style={styles.listHeader}>
            <Text style={styles.listTitle}>Your advertisements</Text>
            <Text style={styles.listSubtitle}>
              {advertisements.length} advertisement{advertisements.length !== 1 ? 's' : ''}
            </Text>
          </View>
          {advertisements.map(renderAdvertisementCard)}
        </ScrollView>
      )}

      {advertisements.length > 0 && !loading && (
        <TouchableOpacity style={styles.fab} onPress={handleCreateAdvertisement} activeOpacity={0.85}>
          <Ionicons name="add" size={p(22)} color={COLORS.white} />
          <Text style={styles.fabText}>New advertisement</Text>
        </TouchableOpacity>
      )}

      {/* Success Modal - Only for delete operations */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Advertisement deleted"
        message={message || "Advertisement deleted successfully"}
        buttonText="OK"
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error"
        message={error || "Something went wrong. Please try again."}
        buttonText="Retry"
        onButtonPress={() => {
          setShowErrorModal(false);
          dispatch(fetchAdvertisements());
        }}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        visible={showDeleteConfirmationModal}
        onClose={cancelDeleteAdvertisement}
        title="Delete advertisement?"
        message={`"${advertisementToDelete?.title}" will be permanently removed.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={confirmDeleteAdvertisement}
        onCancel={cancelDeleteAdvertisement}
        confirmButtonStyle="destructive"
        icon="delete-alert"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(96), gap: p(14) },
  disabled: { opacity: 0.6 },

  listHeader: { marginBottom: -p(2) },
  listTitle: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text },
  listSubtitle: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: -p(2) },

  // Card
  adCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  adImage: { width: '100%', height: p(160), backgroundColor: '#EFEFEF' },
  imageOverlayRow: {
    position: 'absolute',
    top: p(10),
    left: p(10),
    right: p(10),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  idBadge: {
    fontSize: p(11),
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.white,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: p(20),
    paddingHorizontal: p(8),
    paddingVertical: p(2),
    overflow: 'hidden',
  },
  adBody: { padding: p(14) },
  inlineStatusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: p(8) },
  idText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.textLight },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: p(4),
    borderRadius: p(20),
    paddingHorizontal: p(9),
    paddingVertical: p(3),
  },
  statusPillFloating: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  statusText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold' },
  adTitle: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text },
  adMessage: { fontSize: p(13), lineHeight: p(19), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(4) },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(8),
    backgroundColor: COLORS.bg,
    borderRadius: p(10),
    paddingHorizontal: p(10),
    paddingVertical: p(8),
    marginTop: p(12),
  },
  dateText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  rejectionBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: p(6),
    backgroundColor: '#FDECEE',
    borderRadius: p(10),
    padding: p(10),
    marginTop: p(10),
  },
  rejectionLabel: { fontFamily: 'Poppins-SemiBold', color: COLORS.red },
  rejectionText: { flex: 1, fontSize: p(12), fontFamily: 'Poppins-Regular', color: '#8E1C24' },
  cardActions: { flexDirection: 'row', gap: p(10), marginTop: p(14) },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(40),
    borderRadius: p(10),
    borderWidth: 1,
  },
  editButton: { borderColor: '#CDEBD2', backgroundColor: '#F7FFF8' },
  deleteButton: { borderColor: '#F3B8BE', backgroundColor: '#FFF7F8' },
  actionText: { fontSize: p(13), fontFamily: 'Poppins-Bold' },

  // Empty / error
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: p(32) },
  stateIcon: {
    width: p(92),
    height: p(92),
    borderRadius: p(46),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(16), textAlign: 'center' },
  stateText: {
    fontSize: p(13),
    lineHeight: p(19),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(4),
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.green,
    borderRadius: p(12),
    paddingHorizontal: p(22),
    paddingVertical: p(12),
    marginTop: p(20),
  },
  primaryButtonText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },

  // Skeleton
  skeletonBody: { padding: p(14), gap: p(8) },

  // Floating button
  fab: {
    position: 'absolute',
    right: p(16),
    bottom: p(20),
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    backgroundColor: COLORS.green,
    borderRadius: p(28),
    paddingHorizontal: p(18),
    height: p(50),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  fabText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },
});

export default AdvertisementManagementScreen;
