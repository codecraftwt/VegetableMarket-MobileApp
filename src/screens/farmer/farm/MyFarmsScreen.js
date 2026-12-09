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
import CustomerHeader from '../../../components/CustomerHeader';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import ErrorModal from '../../../components/ErrorModal';
import ConfirmationModal from '../../../components/ConfirmationModal';
import { fetchFarms, deleteFarm, clearFarmsError, clearFarmsSuccess } from '../../../redux/slices/farmsSlice';
import { SkeletonLoader } from '../../../components';

const MyFarmsScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { farms, loading, error} = useSelector(state => state.farms);
  
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [farmToDelete, setFarmToDelete] = useState(null);
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [selectedFarm, setSelectedFarm] = useState(null);
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    // Fetch farms data from API
    dispatch(fetchFarms());
  }, [dispatch]);

  // Handle navigation focus to refresh data
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      // Refresh farms data when screen comes into focus
      dispatch(fetchFarms());
      // Clear any success state when coming back to this screen
      dispatch(clearFarmsSuccess());
    });

    return unsubscribe;
  }, [navigation, dispatch]);

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
    }
  }, [error]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleAddFarm = () => {
    navigation.navigate('AddFarm');
  };

  const handleEditFarm = (farm) => {
    navigation.navigate('EditFarm', { farmId: farm.id });
  };

  const handleDeleteFarm = (farm) => {
    setFarmToDelete(farm);
    setShowDeleteModal(true);
  };

  const confirmDeleteFarm = () => {
    if (farmToDelete) {
      dispatch(deleteFarm(farmToDelete.id));
      setFarmToDelete(null);
    }
    setShowDeleteModal(false);
  };

  const handleViewFarmDetails = (farm) => {
    navigation.navigate('FarmDetails', { farmId: farm.id });
  };

  const handleOptionsPress = (farm, event) => {
    setSelectedFarm(farm);
    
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
    if (selectedFarm) {
      switch (option) {
        case 'view':
          handleViewFarmDetails(selectedFarm);
          break;
        case 'edit':
          handleEditFarm(selectedFarm);
          break;
        case 'delete':
          handleDeleteFarm(selectedFarm);
          break;
      }
    }
    setSelectedFarm(null);
  };

  const handleBackPress = () => {
    // Pop all screens until we reach the initial screen
    navigation.popToTop();
  };

  const renderFarmCard = (farm) => {
    const imageUrl = farm.main_image
      ? `https://kisancart.in/storage/${farm.main_image.image_path}`
      : farm.images && farm.images.length > 0
        ? `https://kisancart.in/storage/${farm.images[0].image_path}`
        : 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=400';

    const truncatedDescription = farm.description
      ? farm.description.length > 150
        ? farm.description.substring(0, 150) + '...'
        : farm.description
      : 'No description available';

    const imageCount = farm.images?.length || 0;

    return (
      <TouchableOpacity
        key={farm.id}
        style={styles.farmCard}
        onPress={() => handleViewFarmDetails(farm)}
        activeOpacity={0.85}
      >
        <View style={styles.imageContainer}>
          <Image source={{ uri: imageUrl }} style={styles.farmImage} />
          <View style={styles.imageTopRow}>
            <View style={styles.statusPill}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>Active</Text>
            </View>
            <TouchableOpacity
              style={styles.optionsButton}
              onPress={(event) => {
                event.stopPropagation();
                handleOptionsPress(farm, event);
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="ellipsis-vertical" size={p(16)} color={COLORS.text} />
            </TouchableOpacity>
          </View>
          {imageCount > 1 && (
            <View style={styles.imageCount}>
              <Ionicons name="images-outline" size={p(11)} color={COLORS.white} />
              <Text style={styles.imageCountText}>{imageCount}</Text>
            </View>
          )}
        </View>

        <View style={styles.farmContent}>
          <Text style={styles.farmName} numberOfLines={1}>{farm.name}</Text>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={p(14)} color={COLORS.green} />
            <Text style={styles.locationText} numberOfLines={1}>{farm.location || 'Location not specified'}</Text>
          </View>

          <Text style={styles.descriptionText} numberOfLines={3}>{truncatedDescription}</Text>

          {farm.description && farm.description.length > 150 && (
            <View style={styles.cardFooter}>
              <TouchableOpacity
                style={styles.moreInfoButton}
                onPress={(event) => {
                  event.stopPropagation();
                  handleViewFarmDetails(farm);
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.moreInfoText}>More info</Text>
                <Ionicons name="chevron-forward" size={p(14)} color={COLORS.green} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderSkeletonLoader = () => (
    <View style={styles.content}>
      {[1, 2].map((index) => (
        <View key={index} style={styles.farmCard}>
          <SkeletonLoader height={p(160)} width="100%" borderRadius={0} />
          <View style={styles.skeletonContent}>
            <SkeletonLoader height={p(18)} width="55%" borderRadius={p(4)} />
            <SkeletonLoader height={p(13)} width="40%" borderRadius={p(4)} />
            <SkeletonLoader height={p(13)} width="90%" borderRadius={p(4)} />
          </View>
        </View>
      ))}
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIcon}>
        <Ionicons name="leaf-outline" size={p(42)} color={COLORS.green} />
      </View>
      <Text style={styles.emptyTitle}>No farms added</Text>
      <Text style={styles.emptySubtitle}>
        Add your first farm location to manage your agricultural operations
      </Text>
      <TouchableOpacity style={styles.primaryButton} onPress={handleAddFarm} activeOpacity={0.85}>
        <Ionicons name="add" size={p(18)} color={COLORS.white} />
        <Text style={styles.primaryButtonText}>Add your first farm</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="My Farms"
        showBackButton={true}
        showNotification={true}
        onBackPress={handleBackPress}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      {loading && farms.length === 0 ? (
        renderSkeletonLoader()
      ) : farms.length === 0 ? (
        renderEmptyState()
      ) : (
        <ScrollView style={styles.flex1} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Your farm locations</Text>
            <Text style={styles.headerSubtitle}>
              {farms.length} farm{farms.length === 1 ? '' : 's'}
            </Text>
          </View>
          {farms.map(renderFarmCard)}
        </ScrollView>
      )}

      {farms.length > 0 && (
        <TouchableOpacity style={styles.fab} onPress={handleAddFarm} activeOpacity={0.85}>
          <Ionicons name="add" size={p(22)} color={COLORS.white} />
          <Text style={styles.fabText}>Add farm</Text>
        </TouchableOpacity>
      )}

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        message={error}
        onClose={() => {
          setShowErrorModal(false);
          dispatch(clearFarmsError());
        }}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        visible={showDeleteModal}
        title="Delete farm?"
        message={`"${farmToDelete?.name}" will be permanently removed.`}
        confirmText="Delete"
        onConfirm={confirmDeleteFarm}
        onCancel={() => {
          setShowDeleteModal(false);
          setFarmToDelete(null);
        }}
        onClose={() => {
          setShowDeleteModal(false);
          setFarmToDelete(null);
        }}
        type="danger"
      />

      {/* Options Modal */}
      <Modal
        visible={showOptionsModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setShowOptionsModal(false);
          setSelectedFarm(null);
        }}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => {
            setShowOptionsModal(false);
            setSelectedFarm(null);
          }}
        >
          <View style={[styles.optionsModalContainer, { left: modalPosition.x, top: modalPosition.y }]}>
            <TouchableOpacity style={styles.optionItem} onPress={() => handleOptionSelect('view')}>
              <Ionicons name="eye-outline" size={p(17)} color={COLORS.text} />
              <Text style={styles.optionText}>View details</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.optionItem} onPress={() => handleOptionSelect('edit')}>
              <Ionicons name="create-outline" size={p(17)} color={COLORS.green} />
              <Text style={styles.optionText}>Edit farm</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.optionItem} onPress={() => handleOptionSelect('delete')}>
              <Ionicons name="trash-outline" size={p(17)} color={COLORS.red} />
              <Text style={[styles.optionText, { color: COLORS.red }]}>Delete farm</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(96), gap: p(14) },

  header: { marginBottom: -p(2) },
  headerTitle: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text },
  headerSubtitle: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: -p(2) },

  // Card
  farmCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  imageContainer: { height: p(170), backgroundColor: '#EFEFEF' },
  farmImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  imageTopRow: {
    position: 'absolute',
    top: p(10),
    left: p(10),
    right: p(10),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(5),
    backgroundColor: COLORS.white,
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(3),
  },
  statusDot: { width: p(7), height: p(7), borderRadius: p(4), backgroundColor: COLORS.green },
  statusText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  optionsButton: {
    width: p(32),
    height: p(32),
    borderRadius: p(16),
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageCount: {
    position: 'absolute',
    right: p(10),
    bottom: p(10),
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: p(20),
    paddingHorizontal: p(8),
    paddingVertical: p(3),
  },
  imageCountText: { fontSize: p(10), fontFamily: 'Poppins-SemiBold', color: COLORS.white },

  farmContent: { padding: p(14) },
  farmName: { fontSize: p(17), fontFamily: 'Poppins-Bold', color: COLORS.text },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: p(4), marginTop: p(2) },
  locationText: { flex: 1, fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  descriptionText: {
    fontSize: p(12),
    lineHeight: p(18),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    marginTop: p(8),
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: p(10),
    paddingTop: p(10),
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  moreInfoButton: { flexDirection: 'row', alignItems: 'center', gap: p(2) },
  moreInfoText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },

  skeletonContent: { padding: p(14), gap: p(8) },

  // Empty
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: p(32) },
  emptyIcon: {
    width: p(96),
    height: p(96),
    borderRadius: p(48),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(16) },
  emptySubtitle: {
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

  // Floating add button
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

  // Options menu
  modalOverlay: { flex: 1 },
  optionsModalContainer: {
    position: 'absolute',
    minWidth: p(150),
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    paddingVertical: p(4),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
  },
  optionItem: { flexDirection: 'row', alignItems: 'center', gap: p(10), paddingHorizontal: p(16), paddingVertical: p(11) },
  optionText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
});

export default MyFarmsScreen;
