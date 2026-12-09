import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
} from 'react-native';
import { SkeletonLoader } from '../../../components';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import ConfirmationModal from '../../../components/ConfirmationModal';
import { fetchFarmById, deleteFarm, clearFarmsError, clearFarmsSuccess, clearSelectedFarm } from '../../../redux/slices/farmsSlice';
import CustomerHeader from '../../../components/CustomerHeader';

const FarmDetailsScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { selectedFarm, loading, error, success, message } = useSelector(state => state.farms);
  
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 });
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  const { farmId } = route.params;

  useEffect(() => {
    // Clear any existing selected farm first
    dispatch(clearSelectedFarm());
    
    // Fetch farm details when component mounts
    if (farmId) {
      dispatch(fetchFarmById(farmId));
    }
  }, [dispatch, farmId]);

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
    }
  }, [error]);

  useEffect(() => {
    // Handle success and error states
    if (success && message) {
      if (message.includes('deleted') || message.includes('delete')) {
        setDeleteSuccess(true);
      }
      setShowSuccessModal(true);
      dispatch(clearFarmsSuccess());
    }
  }, [success, message, dispatch]);

  // Handle navigation focus to refresh data
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      // Refresh farm data when screen comes into focus
      if (farmId) {
        dispatch(fetchFarmById(farmId));
      }
    });

    return unsubscribe;
  }, [navigation, dispatch, farmId]);

  // Clear selected farm when component unmounts
  useEffect(() => {
    return () => {
      dispatch(clearSelectedFarm());
    };
  }, [dispatch]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleEditFarm = () => {
    navigation.navigate('EditFarm', { farmId: selectedFarm?.id });
  };

  const handleDeleteFarm = () => {
    setShowDeleteModal(true);
  };

  const confirmDeleteFarm = () => {
    if (selectedFarm) {
      dispatch(deleteFarm(selectedFarm.id));
    }
    setShowDeleteModal(false);
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    dispatch(clearFarmsSuccess());
    
    // Navigate back to MyFarms after successful deletion
    if (deleteSuccess) {
      setDeleteSuccess(false);
      navigation.goBack();
    }
  };

  const handleErrorModalClose = () => {
    setShowErrorModal(false);
    dispatch(clearFarmsError());
  };

  const handleImagePress = (index) => {
    setCurrentImageIndex(index);
  };

  const handleOptionsPress = (event) => {
    // Get the position of the button to position the modal
    event.target.measure((x, y, width, height, pageX, pageY) => {
      setModalPosition({
        x: pageX - 120, 
        y: pageY + height + 5,
      });
    });
    
    setShowOptionsModal(true);
  };

  const handleOptionSelect = (option) => {
    setShowOptionsModal(false);
    switch (option) {
      case 'edit':
        handleEditFarm();
        break;
      case 'delete':
        handleDeleteFarm();
        break;
    }
  };

  const renderImageGallery = () => {
    const images = selectedFarm?.images || [];
    if (images.length === 0) {
      return (
        <View style={styles.noImagesContainer}>
          <Ionicons name="image-outline" size={p(48)} color={COLORS.textLight} />
          <Text style={styles.noImagesText}>No photos added yet</Text>
        </View>
      );
    }

    const current = images[currentImageIndex] || images[0];
    return (
      <View>
        <View style={styles.mainImageContainer}>
          <Image
            source={{ uri: `https://kisancart.in/storage/${current.image_path}` }}
            style={styles.mainImage}
            resizeMode="cover"
          />
          {current.is_main === 1 && (
            <View style={styles.mainBadge}>
              <Ionicons name="star" size={p(11)} color={COLORS.text} />
              <Text style={styles.mainBadgeText}>Main photo</Text>
            </View>
          )}
          {images.length > 1 && (
            <View style={styles.imageCounter}>
              <Ionicons name="images-outline" size={p(12)} color={COLORS.white} />
              <Text style={styles.imageCounterText}>{currentImageIndex + 1}/{images.length}</Text>
            </View>
          )}
        </View>

        {images.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbnailContent}>
            {images.map((image, index) => (
              <TouchableOpacity
                key={image.id || index}
                style={[styles.thumbnail, index === currentImageIndex && styles.activeThumbnail]}
                onPress={() => handleImagePress(index)}
                activeOpacity={0.7}
              >
                <Image
                  source={{ uri: `https://kisancart.in/storage/${image.image_path}` }}
                  style={styles.thumbnailImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
    );
  };

  const renderFarmInfo = () => (
    <View style={styles.card}>
      <View style={styles.statusPill}>
        <View style={styles.statusDot} />
        <Text style={styles.statusText}>Active farm</Text>
      </View>
      <Text style={styles.farmName}>{selectedFarm?.name || 'N/A'}</Text>
      <View style={styles.locationRow}>
        <View style={styles.locationIcon}>
          <Ionicons name="location-outline" size={p(16)} color={COLORS.green} />
        </View>
        <View style={styles.flex1}>
          <Text style={styles.infoLabel}>Location</Text>
          <Text style={styles.infoValue}>{selectedFarm?.location || 'Location not specified'}</Text>
        </View>
      </View>
    </View>
  );

  const renderDescription = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Description</Text>
      <Text style={styles.descriptionText}>{selectedFarm?.description || 'No description available'}</Text>
    </View>
  );

  const renderSkeletonLoader = () => (
    <View style={styles.skeletonContainer}>
      <SkeletonLoader height={p(240)} width="100%" borderRadius={0} />
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(14)} width="30%" borderRadius={p(4)} />
        <SkeletonLoader height={p(22)} width="60%" borderRadius={p(4)} />
        <SkeletonLoader height={p(40)} width="100%" borderRadius={p(8)} />
      </View>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(80)} width="100%" borderRadius={p(8)} />
      </View>
    </View>
  );

  const header = (onBack) => (
    <CustomerHeader
      title="Farm Details"
      showBackButton={true}
      showNotification={true}
      onBackPress={onBack}
      onNotificationPress={handleNotificationPress}
      navigation={navigation}
    />
  );

  if (loading) {
    return (
      <View style={styles.container}>
        {header(() => navigation.goBack())}
        {renderSkeletonLoader()}
      </View>
    );
  }

  if (!selectedFarm && !deleteSuccess) {
    return (
      <View style={styles.container}>
        {header(() => navigation.goBack())}
        <View style={styles.errorContainer}>
          <View style={styles.errorIcon}>
            <Ionicons name="leaf-outline" size={p(40)} color={COLORS.green} />
          </View>
          <Text style={styles.errorTitle}>Farm not found</Text>
          <Text style={styles.errorMessage}>The farm you're looking for could not be found.</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Text style={styles.backButtonText}>Go back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {header(() => navigation.navigate('MyFarms'))}

      {selectedFarm && (
        <>
          <ScrollView style={styles.flex1} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {renderImageGallery()}
            <View style={styles.body}>
              {renderFarmInfo()}
              {renderDescription()}
            </View>
          </ScrollView>

          <View style={styles.bottomBar}>
            <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteFarm} activeOpacity={0.8}>
              <Ionicons name="trash-outline" size={p(18)} color={COLORS.red} />
              <Text style={styles.deleteButtonText}>Delete</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.editButton} onPress={handleEditFarm} activeOpacity={0.85}>
              <Ionicons name="create-outline" size={p(18)} color={COLORS.white} />
              <Text style={styles.editButtonText}>Edit farm</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        message={message}
        onClose={handleSuccessModalClose}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        message={error}
        onClose={handleErrorModalClose}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        visible={showDeleteModal}
        title="Delete farm?"
        message={`"${selectedFarm?.name}" and all its photos will be permanently removed.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={confirmDeleteFarm}
        onCancel={() => setShowDeleteModal(false)}
        onClose={() => setShowDeleteModal(false)}
        confirmButtonStyle="destructive"
        icon="delete-alert"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  scrollContent: { paddingBottom: p(24) },
  body: { padding: p(14), gap: p(12) },

  // Gallery
  mainImageContainer: { height: p(250), backgroundColor: '#EEE' },
  mainImage: { width: '100%', height: '100%' },
  mainBadge: {
    position: 'absolute',
    top: p(12),
    left: p(12),
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    backgroundColor: COLORS.yellow,
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(4),
  },
  mainBadgeText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  imageCounter: {
    position: 'absolute',
    right: p(12),
    bottom: p(12),
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(4),
  },
  imageCounterText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.white },
  thumbnailContent: { paddingHorizontal: p(14), paddingTop: p(12), gap: p(8) },
  thumbnail: {
    width: p(54),
    height: p(54),
    borderRadius: p(10),
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  activeThumbnail: { borderColor: COLORS.green },
  thumbnailImage: { width: '100%', height: '100%' },
  noImagesContainer: { height: p(200), alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFEFEF' },
  noImagesText: { marginTop: p(8), fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Cards
  card: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
  },
  cardTitle: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text, marginBottom: p(8) },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: p(5),
    backgroundColor: COLORS.greenLight,
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(3),
  },
  statusDot: { width: p(7), height: p(7), borderRadius: p(4), backgroundColor: COLORS.green },
  statusText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  farmName: { fontSize: p(22), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(6) },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: p(12),
    padding: p(10),
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
  },
  locationIcon: {
    width: p(34),
    height: p(34),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  infoLabel: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  infoValue: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  descriptionText: { fontSize: p(13), lineHeight: p(20), fontFamily: 'Poppins-Regular', color: '#4A4A4A' },

  // Bottom bar
  bottomBar: {
    flexDirection: 'row',
    gap: p(10),
    backgroundColor: COLORS.white,
    paddingHorizontal: p(14),
    paddingTop: p(10),
    paddingBottom: p(14),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    height: p(50),
    paddingHorizontal: p(18),
    borderRadius: p(12),
    borderWidth: 1,
    borderColor: '#F3B8BE',
    backgroundColor: '#FFF7F8',
  },
  deleteButtonText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.red },
  editButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(50),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
  },
  editButtonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },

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
  backButton: {
    marginTop: p(18),
    backgroundColor: COLORS.green,
    borderRadius: p(10),
    paddingHorizontal: p(24),
    paddingVertical: p(10),
  },
  backButtonText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },

  // Skeleton
  skeletonContainer: { gap: p(12) },
  skeletonSection: {
    marginHorizontal: p(14),
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
    gap: p(10),
  },
});

export default FarmDetailsScreen;
