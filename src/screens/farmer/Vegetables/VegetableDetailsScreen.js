import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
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
import { fetchVegetableById, fetchFarmerVegetables, deleteVegetable, clearFarmerVegetablesError, clearFarmerVegetablesSuccess, clearSelectedVegetable } from '../../../redux/slices/farmerVegetablesSlice';

const VegetableDetailsScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { selectedVegetable, loadingVegetable, error, success, message } = useSelector(state => state.farmerVegetables);
  
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [showActionModal, setShowActionModal] = useState(false);
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 });
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const thumbnailScrollRef = React.useRef(null);

  const { vegetableId } = route.params;

  // Helper function to get vegetable name reliably
  const getVegetableName = () => {
    return selectedVegetable?.name || 'this vegetable';
  };

  useEffect(() => {
    // Clear any existing selected vegetable data when navigating to a new vegetable
    dispatch(clearSelectedVegetable());
    
    // Fetch vegetables list for fallback name lookup
    dispatch(fetchFarmerVegetables());
    
    // Always fetch the specific vegetable when component mounts or vegetableId changes
    if (vegetableId) {
      dispatch(fetchVegetableById(vegetableId));
    }
  }, [dispatch, vegetableId]);

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
    }
  }, [error]);

  useEffect(() => {
    // Handle success and error states
    if (success && message) {
      setShowSuccessModal(true);
      dispatch(clearFarmerVegetablesSuccess());
      
      // If it's a delete success, navigate back after showing success modal
      if (message.includes('deleted successfully')) {
        setTimeout(() => {
          navigation.goBack();
        }, 2000);
      }
    }
  }, [success, message, dispatch, navigation]);

  // Handle navigation focus to refresh data
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      // Refresh vegetable data when screen comes into focus (e.g., returning from edit screen)
      if (vegetableId) {
        dispatch(fetchVegetableById(vegetableId));
      }
    });

    return unsubscribe;
  }, [navigation, dispatch, vegetableId]);

  // Reset image index when vegetable changes
  useEffect(() => {
    setCurrentImageIndex(0);
  }, [vegetableId]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleThreeDotsPress = (event) => {
    event.stopPropagation();
    
    // Get the position of the touch event
    const { pageX, pageY } = event.nativeEvent;
    setModalPosition({ x: pageX - 100, y: pageY + 10 });
    setShowActionModal(true);
  };

  const handleEditVegetableFromModal = () => {
    setShowActionModal(false);
    navigation.navigate('EditVegetable', { vegetableId });
  };

  const handleDeleteVegetableFromModal = () => {
    setShowActionModal(false);
    setShowConfirmationModal(true);
  };

  const handleConfirmDelete = () => {
    setShowConfirmationModal(false);
    if (vegetableData?.id) {
      dispatch(deleteVegetable(vegetableData.id));
    } else if (vegetableId) {
      dispatch(deleteVegetable(vegetableId));
    }
  };

  const handleCancelDelete = () => {
    setShowConfirmationModal(false);
  };

  const handleCloseActionModal = () => {
    setShowActionModal(false);
  };

  const handleImagePress = (index) => {
    setCurrentImageIndex(index);
    // Auto-scroll to the selected thumbnail
    if (thumbnailScrollRef.current && vegetableData?.images?.length > 1) {
      const thumbnailWidth = p(50) + p(10); // thumbnail width + margin
      const scrollOffset = index * thumbnailWidth;
      thumbnailScrollRef.current.scrollTo({ 
        x: scrollOffset, 
        animated: true 
      });
    }
  };

  const renderVegetableImage = () => {
    const images = vegetableData?.images || [];
    if (images.length === 0) {
      return (
        <View style={styles.noImageContainer}>
          <Ionicons name="image-outline" size={p(48)} color={COLORS.textLight} />
          <Text style={styles.noImageText}>No photos added yet</Text>
        </View>
      );
    }

    return (
      <View>
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: `https://kisancart.in/storage/${images[currentImageIndex].image_path}` }}
            style={styles.vegetableImage}
            resizeMode="cover"
          />
          {vegetableData.is_organic === 1 && (
            <View style={styles.organicBadge}>
              <Ionicons name="leaf" size={p(11)} color={COLORS.white} />
              <Text style={styles.organicBadgeText}>Organic</Text>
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
          <ScrollView
            ref={thumbnailScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbnailContent}
          >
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

  const renderSummary = () => {
    const qty = Number(vegetableData.quantity_available) || 0;
    const inStock = qty > 0;
    const isActive = vegetableData.status === 'active';
    return (
      <View style={styles.card}>
        {vegetableData.category?.name ? (
          <View style={styles.categoryChip}>
            <Ionicons name="pricetag-outline" size={p(11)} color={COLORS.green} />
            <Text style={styles.categoryChipText}>{vegetableData.category.name}</Text>
          </View>
        ) : null}
        <Text style={styles.vegetableName}>{vegetableData.name}</Text>
        <Text style={styles.priceText}>
          ₹{parseFloat(vegetableData.price_per_kg)}
          <Text style={styles.priceUnit}> / {vegetableData.unit_type}</Text>
        </Text>

        <View style={styles.pillsRow}>
          <View style={[styles.pill, isActive ? styles.pillGreen : styles.pillAmber]}>
            <View style={[styles.pillDot, { backgroundColor: isActive ? COLORS.green : '#B7791F' }]} />
            <Text style={[styles.pillText, { color: isActive ? COLORS.green : '#B7791F' }]}>
              {isActive ? 'Active' : 'Paused'}
            </Text>
          </View>
          <View style={[styles.pill, inStock ? styles.pillGreen : styles.pillRed]}>
            <Ionicons
              name={inStock ? 'checkmark-circle' : 'close-circle'}
              size={p(13)}
              color={inStock ? COLORS.green : COLORS.red}
            />
            <Text style={[styles.pillText, { color: inStock ? COLORS.green : COLORS.red }]}>
              {inStock ? 'In stock' : 'Out of stock'}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderFacts = () => {
    const facts = [
      {
        icon: 'cube-outline',
        label: 'Available stock',
        value: `${vegetableData.quantity_available} ${vegetableData.unit_type}`,
      },
      { icon: 'star-outline', label: 'Grade', value: vegetableData.grade ? `Grade ${vegetableData.grade}` : '—' },
      {
        icon: 'calendar-outline',
        label: 'Harvest date',
        value: vegetableData.harvest_date
          ? new Date(vegetableData.harvest_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
          : '—',
      },
      { icon: 'leaf-outline', label: 'Organic', value: vegetableData.is_organic === 1 ? 'Yes' : 'No' },
    ];
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Details</Text>
        <View style={styles.factsGrid}>
          {facts.map(fact => (
            <View key={fact.label} style={styles.factItem}>
              <View style={styles.factIcon}>
                <Ionicons name={fact.icon} size={p(16)} color={COLORS.green} />
              </View>
              <View style={styles.flex1}>
                <Text style={styles.factLabel}>{fact.label}</Text>
                <Text style={styles.factValue} numberOfLines={1}>{fact.value}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderDescription = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Description</Text>
      <Text style={styles.descriptionText}>
        {vegetableData.description || 'No description available'}
      </Text>
    </View>
  );

  const renderSkeletonLoader = () => (
    <View style={styles.skeletonContainer}>
      <SkeletonLoader height={p(260)} width="100%" borderRadius={0} />
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(14)} width="30%" borderRadius={p(4)} />
        <SkeletonLoader height={p(24)} width="60%" borderRadius={p(4)} />
        <SkeletonLoader height={p(20)} width="35%" borderRadius={p(4)} />
      </View>
      <View style={styles.skeletonSection}>
        <SkeletonLoader height={p(90)} width="100%" borderRadius={p(8)} />
      </View>
    </View>
  );

  const header = (
    <CustomerHeader
      title="Vegetable Details"
      showBackButton={true}
      showNotification={true}
      onBackPress={() => navigation.goBack()}
      onNotificationPress={handleNotificationPress}
      navigation={navigation}
    />
  );

  // Show skeleton loader when loading specific vegetable data
  if (loadingVegetable || !selectedVegetable) {
    return (
      <View style={styles.container}>
        {header}
        {renderSkeletonLoader()}
      </View>
    );
  }

  const vegetableData = selectedVegetable;

  return (
    <View style={styles.container}>
      {header}

      <ScrollView style={styles.flex1} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {renderVegetableImage()}
        <View style={styles.body}>
          {renderSummary()}
          {renderFacts()}
          {renderDescription()}
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.deleteButton} onPress={() => setShowConfirmationModal(true)} activeOpacity={0.8}>
          <Ionicons name="trash-outline" size={p(18)} color={COLORS.red} />
          <Text style={styles.deleteButtonText}>Delete</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.editButton}
          onPress={() => navigation.navigate('EditVegetable', { vegetableId })}
          activeOpacity={0.85}
        >
          <Ionicons name="create-outline" size={p(18)} color={COLORS.white} />
          <Text style={styles.editButtonText}>Edit vegetable</Text>
        </TouchableOpacity>
      </View>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        message={message}
        onClose={() => {
          setShowSuccessModal(false);
          dispatch(clearFarmerVegetablesSuccess());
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

      {/* Confirmation Modal */}
      <ConfirmationModal
        visible={showConfirmationModal}
        title="Delete Vegetable"
        message={`Are you sure you want to delete "${getVegetableName()}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        confirmButtonStyle="destructive"
        icon="delete-alert"
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        onClose={handleCancelDelete}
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
  imageContainer: { height: p(260), backgroundColor: '#EEE' },
  vegetableImage: { width: '100%', height: '100%' },
  organicBadge: {
    position: 'absolute',
    top: p(12),
    left: p(12),
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    backgroundColor: COLORS.green,
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(4),
  },
  organicBadgeText: { color: COLORS.white, fontSize: p(11), fontFamily: 'Poppins-SemiBold' },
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
  imageCounterText: { color: COLORS.white, fontSize: p(11), fontFamily: 'Poppins-SemiBold' },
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
  noImageContainer: {
    height: p(200),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFEFEF',
  },
  noImageText: { marginTop: p(8), fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },

  // Cards
  card: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
  },
  cardTitle: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text, marginBottom: p(10) },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: p(4),
    backgroundColor: COLORS.greenLight,
    borderRadius: p(6),
    paddingHorizontal: p(8),
    paddingVertical: p(3),
  },
  categoryChipText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  vegetableName: { fontSize: p(24), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(6) },
  priceText: { fontSize: p(22), fontFamily: 'Poppins-Bold', color: COLORS.green },
  priceUnit: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  pillsRow: { flexDirection: 'row', gap: p(8), marginTop: p(12) },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(5),
    borderRadius: p(20),
    borderWidth: 1,
    paddingHorizontal: p(10),
    paddingVertical: p(4),
  },
  pillGreen: { backgroundColor: COLORS.greenLight, borderColor: '#CDEBD2' },
  pillAmber: { backgroundColor: '#FFF6E5', borderColor: '#F7DFAE' },
  pillRed: { backgroundColor: '#FDECEE', borderColor: '#F7C9CE' },
  pillDot: { width: p(7), height: p(7), borderRadius: p(4) },
  pillText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold' },

  // Facts
  factsGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: p(14) },
  factItem: { width: '50%', flexDirection: 'row', alignItems: 'center', paddingRight: p(8) },
  factIcon: {
    width: p(36),
    height: p(36),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  factLabel: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  factValue: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },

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
  deleteButtonText: { color: COLORS.red, fontSize: p(14), fontFamily: 'Poppins-Bold' },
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
  editButtonText: { color: COLORS.white, fontSize: p(15), fontFamily: 'Poppins-Bold' },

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

export default VegetableDetailsScreen;
