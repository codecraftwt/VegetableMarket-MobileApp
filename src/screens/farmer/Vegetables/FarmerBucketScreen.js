import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
} from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import { SkeletonLoader } from '../../../components';
import Icon from 'react-native-vector-icons/FontAwesome';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { useDispatch, useSelector } from 'react-redux';
import SuccessModal from '../../../components/SuccessModal';
import ErrorModal from '../../../components/ErrorModal';
import ConfirmationModal from '../../../components/ConfirmationModal';
import { fetchFarmerVegetables, deleteVegetable, updateVegetableStatus, clearFarmerVegetablesError, clearFarmerVegetablesSuccess } from '../../../redux/slices/farmerVegetablesSlice';

const FarmerBucketScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { vegetables, loading, error, success, message } = useSelector(state => state.farmerVegetables);
  
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' or 'list'
  const [isViewChanging, setIsViewChanging] = useState(false);
  const [showActionModal, setShowActionModal] = useState(false);
  const [selectedVegetable, setSelectedVegetable] = useState(null);
  const [modalPosition, setModalPosition] = useState({ x: 0, y: 0 });
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredVegetables, setFilteredVegetables] = useState([]);
  const [currentImageIndices, setCurrentImageIndices] = useState({});
  const thumbnailScrollRefs = React.useRef({});

  useEffect(() => {
    // Clear any lingering success state when component mounts
    dispatch(clearFarmerVegetablesSuccess());
    // Fetch vegetables data from API
    dispatch(fetchFarmerVegetables());
  }, [dispatch]);

  // Handle navigation focus to refresh data
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      // Clear any lingering success state when screen comes into focus
      dispatch(clearFarmerVegetablesSuccess());
      // Refresh vegetables data when screen comes into focus
      dispatch(fetchFarmerVegetables());
    });

    return unsubscribe;
  }, [navigation, dispatch]);

  // Handle success and error states - only for delete operations
  useEffect(() => {
    if (success && message && message.includes('deleted')) {
      setShowSuccessModal(true);
    }
  }, [success, message, vegetables.length]);

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
    }
  }, [error]);

  // Filter vegetables based on search query
  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredVegetables(vegetables);
    } else {
      const filtered = vegetables.filter(vegetable =>
        vegetable.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        vegetable.category.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        vegetable.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredVegetables(filtered);
    }
  }, [vegetables, searchQuery]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleAddVegetable = () => {
    navigation.navigate('AddVegetable');
  };

  const handleVegetablePress = (vegetable) => {
    navigation.navigate('VegetableDetails', { vegetableId: vegetable.id });
  };

  const handleThreeDotsPress = (event, vegetable) => {
    event.stopPropagation();
    setSelectedVegetable(vegetable);
    
    // Get the position of the touch event
    const { pageX, pageY } = event.nativeEvent;
    setModalPosition({ x: pageX - 100, y: pageY + 10 });
    setShowActionModal(true);
  };

  const handleEditVegetable = () => {
    setShowActionModal(false);
    navigation.navigate('EditVegetable', { vegetableId: selectedVegetable.id });
  };

  const handleDeleteVegetable = () => {
    setShowActionModal(false);
    setShowConfirmationModal(true);
  };

  const handleConfirmDelete = () => {
    setShowConfirmationModal(false);
    if (selectedVegetable) {
      dispatch(deleteVegetable(selectedVegetable.id));
      // Clear selectedVegetable after initiating delete
      setSelectedVegetable(null);
    } else {
      console.log('No selected vegetable to delete');
    }
  };

  const handleCancelDelete = () => {
    setShowConfirmationModal(false);
    setSelectedVegetable(null);
  };

  const handleStatusPress = (vegetable) => {
    setSelectedVegetable(vegetable);
    setShowStatusModal(true);
  };

  const handleStatusChange = (newStatus) => {
    setShowStatusModal(false);
    if (selectedVegetable) {
      dispatch(updateVegetableStatus({ 
        vegetableId: selectedVegetable.id, 
        status: newStatus 
      }));
    }
  };

  const handleCancelStatusChange = () => {
    setShowStatusModal(false);
    setSelectedVegetable(null);
  };

  const handleCloseActionModal = () => {
    setShowActionModal(false);
    // Don't clear selectedVegetable here as it's needed for delete confirmation
  };

  const toggleViewMode = () => {
    setIsViewChanging(true);
    setViewMode(viewMode === 'cards' ? 'list' : 'cards');
    
    // Reset the view changing state after a short delay
    setTimeout(() => {
      setIsViewChanging(false);
    }, 100);
  };

  const handleSearchChange = (text) => {
    setSearchQuery(text);
  };

  const clearSearch = () => {
    setSearchQuery('');
  };

  const handleImagePress = (vegetableId, index) => {
    setCurrentImageIndices(prev => ({
      ...prev,
      [vegetableId]: index
    }));
    
    // Auto-scroll to the selected thumbnail for card view
    if (thumbnailScrollRefs.current[vegetableId]) {
      const thumbnailWidth = p(40) + p(6); // thumbnail width + margin
      const scrollOffset = index * thumbnailWidth;
      thumbnailScrollRefs.current[vegetableId].scrollTo({ 
        x: scrollOffset, 
        animated: true 
      });
    }
    
    // Auto-scroll to the selected thumbnail for list view
    if (thumbnailScrollRefs.current[`${vegetableId}_list`]) {
      const thumbnailWidth = p(20) + p(4); // thumbnail width + margin
      const scrollOffset = index * thumbnailWidth;
      thumbnailScrollRefs.current[`${vegetableId}_list`].scrollTo({ 
        x: scrollOffset, 
        animated: true 
      });
    }
  };

  const getCurrentImageIndex = (vegetableId) => {
    return currentImageIndices[vegetableId] || 0;
  };

  const IMAGE_BASE = 'https://kisancart.in/storage/';
  const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400';

  const getStockInfo = (vegetable) => {
    const qty = Number(vegetable.quantity_available) || 0;
    if (qty <= 0) {
      return { label: 'Out of stock', color: COLORS.red, bg: '#FDECEE', icon: 'close-circle' };
    }
    return { label: `${qty} ${vegetable.unit_type} in stock`, color: COLORS.green, bg: COLORS.greenLight, icon: 'checkmark-circle' };
  };

  const StatusPill = ({ vegetable }) => {
    const isActive = vegetable.status === 'active';
    return (
      <TouchableOpacity
        style={[styles.statusPill, isActive ? styles.statusPillActive : styles.statusPillPaused]}
        onPress={() => handleStatusPress(vegetable)}
        activeOpacity={0.7}
      >
        <View style={[styles.statusDot, { backgroundColor: isActive ? COLORS.green : '#B7791F' }]} />
        <Text style={[styles.statusPillText, { color: isActive ? COLORS.green : '#B7791F' }]}>
          {isActive ? 'Active' : 'Paused'}
        </Text>
        <Ionicons name="chevron-down" size={p(11)} color={isActive ? COLORS.green : '#B7791F'} />
      </TouchableOpacity>
    );
  };

  const renderThumbnails = (vegetable, images, currentIndex, key, small) => (
    <ScrollView
      ref={(ref) => {
        if (ref) {
          thumbnailScrollRefs.current[key] = ref;
        }
      }}
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator={false}
      style={small ? styles.listThumbnailContainer : styles.cardThumbnailContainer}
      contentContainerStyle={styles.thumbnailContent}
    >
      {images.map((image, index) => (
        <TouchableOpacity
          key={image.id || index}
          style={[
            small ? styles.listThumbnail : styles.cardThumbnail,
            index === currentIndex && styles.activeThumbnail,
          ]}
          onPress={(e) => {
            e.stopPropagation();
            handleImagePress(vegetable.id, index);
          }}
          activeOpacity={0.7}
        >
          <Image source={{ uri: `${IMAGE_BASE}${image.image_path}` }} style={styles.thumbnailImage} resizeMode="cover" />
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  const renderSearchBar = () => (
    <View style={styles.searchInputContainer}>
      <Ionicons name="search-outline" size={p(18)} color={COLORS.textMuted} />
      <TextInput
        style={styles.searchInput}
        placeholder="Search your vegetables"
        placeholderTextColor={COLORS.textLight}
        value={searchQuery}
        onChangeText={handleSearchChange}
      />
      {searchQuery.length > 0 && (
        <TouchableOpacity onPress={clearSearch} style={styles.clearButton} hitSlop={8}>
          <Ionicons name="close-circle" size={p(18)} color={COLORS.textLight} />
        </TouchableOpacity>
      )}
    </View>
  );

  const renderVegetableCard = (vegetable) => {
    const images = vegetable.images?.length > 0 ? vegetable.images : [];
    const currentIndex = getCurrentImageIndex(vegetable.id);
    const currentImageUrl = images.length > 0 ? `${IMAGE_BASE}${images[currentIndex].image_path}` : FALLBACK_IMAGE;
    const stock = getStockInfo(vegetable);

    return (
      <TouchableOpacity
        key={vegetable.id}
        style={styles.vegetableCard}
        onPress={() => handleVegetablePress(vegetable)}
        activeOpacity={0.85}
      >
        <View style={styles.imageContainer}>
          <Image source={{ uri: currentImageUrl }} style={styles.vegetableImage} />
          <View style={styles.imageTopRow}>
            {vegetable.is_organic === 1 ? (
              <View style={styles.organicBadge}>
                <Ionicons name="leaf" size={p(10)} color={COLORS.white} />
                <Text style={styles.organicBadgeText}>Organic</Text>
              </View>
            ) : <View />}
            <TouchableOpacity
              style={styles.menuButton}
              onPress={(event) => handleThreeDotsPress(event, vegetable)}
              activeOpacity={0.7}
            >
              <Ionicons name="ellipsis-vertical" size={p(16)} color={COLORS.text} />
            </TouchableOpacity>
          </View>
          <View style={styles.imageBottomRow}>
            <View style={[styles.stockBadge, { backgroundColor: stock.bg }]}>
              <Ionicons name={stock.icon} size={p(12)} color={stock.color} />
              <Text style={[styles.stockBadgeText, { color: stock.color }]}>{stock.label}</Text>
            </View>
            {images.length > 1 && (
              <View style={styles.imageCounter}>
                <Ionicons name="images-outline" size={p(11)} color={COLORS.white} />
                <Text style={styles.imageCounterText}>{currentIndex + 1}/{images.length}</Text>
              </View>
            )}
          </View>
        </View>

        {images.length > 1 && renderThumbnails(vegetable, images, currentIndex, vegetable.id, false)}

        <View style={styles.vegetableContent}>
          <View style={styles.titleRow}>
            <Text style={styles.vegetableName} numberOfLines={1}>{vegetable.name}</Text>
            <Text style={styles.priceText}>
              ₹{parseFloat(vegetable.price_per_kg)}
              <Text style={styles.priceUnit}> /{vegetable.unit_type}</Text>
            </Text>
          </View>

          <View style={styles.chipsRow}>
            {vegetable.category?.name ? (
              <View style={styles.chip}>
                <Ionicons name="pricetag-outline" size={p(11)} color={COLORS.textMuted} />
                <Text style={styles.chipText}>{vegetable.category.name}</Text>
              </View>
            ) : null}
            {vegetable.grade ? (
              <View style={styles.chip}>
                <Ionicons name="star" size={p(11)} color="#F5A623" />
                <Text style={styles.chipText}>Grade {vegetable.grade}</Text>
              </View>
            ) : null}
          </View>

          {vegetable.description ? (
            <Text style={styles.descriptionText} numberOfLines={2}>{vegetable.description}</Text>
          ) : null}

          <View style={styles.cardFooter}>
            <StatusPill vegetable={vegetable} />
            <View style={styles.detailsLink}>
              <Text style={styles.detailsLinkText}>View details</Text>
              <Ionicons name="chevron-forward" size={p(14)} color={COLORS.green} />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderVegetableListItem = (vegetable) => {
    const images = vegetable.images?.length > 0 ? vegetable.images : [];
    const currentIndex = getCurrentImageIndex(vegetable.id);
    const currentImageUrl = images.length > 0 ? `${IMAGE_BASE}${images[currentIndex].image_path}` : FALLBACK_IMAGE;
    const stock = getStockInfo(vegetable);

    return (
      <TouchableOpacity
        key={vegetable.id}
        style={styles.listItem}
        onPress={() => handleVegetablePress(vegetable)}
        activeOpacity={0.85}
      >
        <View style={styles.listImageWrap}>
          <Image source={{ uri: currentImageUrl }} style={styles.listImage} />
          {vegetable.is_organic === 1 && (
            <View style={styles.listOrganicDot}>
              <Ionicons name="leaf" size={p(9)} color={COLORS.white} />
            </View>
          )}
          {images.length > 1 && renderThumbnails(vegetable, images, currentIndex, `${vegetable.id}_list`, true)}
        </View>

        <View style={styles.listContent}>
          <View style={styles.listTitleRow}>
            <Text style={styles.listName} numberOfLines={1}>{vegetable.name}</Text>
            <TouchableOpacity
              style={styles.listMenuButton}
              onPress={(event) => handleThreeDotsPress(event, vegetable)}
              hitSlop={8}
            >
              <Ionicons name="ellipsis-vertical" size={p(15)} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
          <Text style={styles.listCategory}>{vegetable.category?.name}</Text>
          <Text style={styles.listPrice}>
            ₹{parseFloat(vegetable.price_per_kg)}<Text style={styles.priceUnit}> /{vegetable.unit_type}</Text>
          </Text>
          <View style={styles.listFooter}>
            <Text style={[styles.listStock, { color: stock.color }]} numberOfLines={1}>{stock.label}</Text>
            <StatusPill vegetable={vegetable} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderSkeletonLoader = () => (
    <View style={styles.content}>
      {[1, 2, 3].map((index) => (
        <View key={index} style={styles.skeletonCard}>
          <SkeletonLoader height={p(150)} width="100%" borderRadius={p(12)} />
          <View style={styles.skeletonContent}>
            <SkeletonLoader height={p(18)} width="60%" borderRadius={p(4)} />
            <SkeletonLoader height={p(14)} width="40%" borderRadius={p(4)} />
            <SkeletonLoader height={p(14)} width="80%" borderRadius={p(4)} />
          </View>
        </View>
      ))}
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name="leaf-outline" size={p(44)} color={COLORS.green} />
      </View>
      <Text style={styles.emptyTitle}>No vegetables yet</Text>
      <Text style={styles.emptySubtitle}>
        Add your first vegetable to start selling to customers
      </Text>
      <TouchableOpacity style={styles.primaryButton} onPress={handleAddVegetable} activeOpacity={0.85}>
        <Ionicons name="add" size={p(18)} color={COLORS.white} />
        <Text style={styles.primaryButtonText}>Add vegetable</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="My Vegetables"
        showBackButton={false}
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      {loading && vegetables.length === 0 ? (
        renderSkeletonLoader()
      ) : vegetables.length === 0 ? (
        renderEmptyState()
      ) : (
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <View style={styles.flex1}>
              <Text style={styles.headerTitle}>Your inventory</Text>
              <Text style={styles.headerSubtitle}>
                {filteredVegetables.length} item{filteredVegetables.length === 1 ? '' : 's'}
              </Text>
            </View>
            <View style={styles.viewToggle}>
              <TouchableOpacity
                style={[styles.toggleButton, viewMode === 'cards' && styles.toggleButtonActive]}
                onPress={() => viewMode !== 'cards' && toggleViewMode()}
              >
                <Ionicons name="grid-outline" size={p(15)} color={viewMode === 'cards' ? COLORS.white : COLORS.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleButton, viewMode === 'list' && styles.toggleButtonActive]}
                onPress={() => viewMode !== 'list' && toggleViewMode()}
              >
                <Ionicons name="list-outline" size={p(16)} color={viewMode === 'list' ? COLORS.white : COLORS.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {renderSearchBar()}

          {filteredVegetables.length === 0 && searchQuery.trim() !== '' ? (
            <View style={styles.noResultsContainer}>
              <Ionicons name="search-outline" size={p(48)} color="#ccc" />
              <Text style={styles.noResultsTitle}>No results found</Text>
              <Text style={styles.noResultsSubtitle}>No vegetables match "{searchQuery}"</Text>
              <TouchableOpacity style={styles.clearSearchButton} onPress={clearSearch}>
                <Text style={styles.clearSearchButtonText}>Clear search</Text>
              </TouchableOpacity>
            </View>
          ) : (
            !isViewChanging && filteredVegetables.map(viewMode === 'cards' ? renderVegetableCard : renderVegetableListItem)
          )}
        </ScrollView>
      )}

      {vegetables.length > 0 && (
        <TouchableOpacity style={styles.fab} onPress={handleAddVegetable} activeOpacity={0.85}>
          <Ionicons name="add" size={p(22)} color={COLORS.white} />
          <Text style={styles.fabText}>Add vegetable</Text>
        </TouchableOpacity>
      )}

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        title="Vegetable Deleted Successfully!"
        message={message || 'The vegetable has been deleted from your inventory.'}
        buttonText="Continue"
        onClose={() => {
          setShowSuccessModal(false);
          dispatch(clearFarmerVegetablesSuccess());
        }}
        onButtonPress={() => {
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

      {/* Action Modal */}
      {showActionModal && (
        <View style={styles.modalOverlay} onTouchEnd={handleCloseActionModal}>
          <View 
            style={[
              styles.actionModal, 
              { 
                left: modalPosition.x, 
                top: modalPosition.y 
              }
            ]}
          >
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={handleEditVegetable}
            >
              <Ionicons name="create-outline" size={18} color={COLORS.green} />
              <Text style={styles.actionButtonText}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={handleDeleteVegetable}
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.red} />
              <Text style={[styles.actionButtonText, styles.deleteText]}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Confirmation Modal */}
      <ConfirmationModal
        visible={showConfirmationModal}
        title="Delete Vegetable"
        message={`Are you sure you want to delete "${selectedVegetable?.name || 'this vegetable'}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        confirmButtonStyle="destructive"
        icon="delete-alert"
        onConfirm={() => {
          handleConfirmDelete();
        }}
        onCancel={handleCancelDelete}
        onClose={handleCancelDelete}
      />

      {/* Status Change Modal */}
      <ConfirmationModal
        visible={showStatusModal}
        title="Change Status"
        message={`Do you want to ${selectedVegetable?.status === 'active' ? 'pause' : 'activate'} "${selectedVegetable?.name || 'this vegetable'}"?`}
        confirmText={selectedVegetable?.status === 'active' ? 'Pause' : 'Activate'}
        cancelText="Cancel"
        confirmButtonStyle="primary"
        icon="help-circle"
        onConfirm={() => handleStatusChange(selectedVegetable?.status === 'active' ? 'paused' : 'active')}
        onCancel={handleCancelStatusChange}
        onClose={handleCancelStatusChange}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(90) },

  // Header + view toggle
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: p(12) },
  headerTitle: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text },
  headerSubtitle: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: -p(2) },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: p(10),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(3),
  },
  toggleButton: {
    width: p(34),
    height: p(30),
    borderRadius: p(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleButtonActive: { backgroundColor: COLORS.green },

  // Search
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: p(12),
    height: p(46),
    marginBottom: p(16),
  },
  searchInput: {
    flex: 1,
    marginLeft: p(8),
    fontSize: p(14),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    paddingVertical: 0,
  },
  clearButton: { padding: p(2) },

  // Card view
  vegetableCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: p(14),
    overflow: 'hidden',
  },
  imageContainer: { height: p(170), backgroundColor: '#F2F2F2' },
  vegetableImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  imageTopRow: {
    position: 'absolute',
    top: p(10),
    left: p(10),
    right: p(10),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  imageBottomRow: {
    position: 'absolute',
    bottom: p(10),
    left: p(10),
    right: p(10),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  organicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    backgroundColor: COLORS.green,
    borderRadius: p(20),
    paddingHorizontal: p(9),
    paddingVertical: p(3),
  },
  organicBadgeText: { color: COLORS.white, fontSize: p(11), fontFamily: 'Poppins-SemiBold' },
  menuButton: {
    width: p(32),
    height: p(32),
    borderRadius: p(16),
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    borderRadius: p(20),
    paddingHorizontal: p(9),
    paddingVertical: p(3),
  },
  stockBadgeText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold' },
  imageCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: p(20),
    paddingHorizontal: p(8),
    paddingVertical: p(3),
  },
  imageCounterText: { color: COLORS.white, fontSize: p(10), fontFamily: 'Poppins-SemiBold' },

  cardThumbnailContainer: { paddingHorizontal: p(12), paddingTop: p(10) },
  thumbnailContent: { gap: p(6) },
  cardThumbnail: {
    width: p(40),
    height: p(40),
    borderRadius: p(8),
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  activeThumbnail: { borderColor: COLORS.green },
  thumbnailImage: { width: '100%', height: '100%' },

  vegetableContent: { padding: p(14) },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  vegetableName: { flex: 1, fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text, marginRight: p(8) },
  priceText: { fontSize: p(17), fontFamily: 'Poppins-Bold', color: COLORS.green },
  priceUnit: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: p(6), marginTop: p(8) },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    backgroundColor: COLORS.bg,
    borderRadius: p(6),
    paddingHorizontal: p(8),
    paddingVertical: p(3),
  },
  chipText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  descriptionText: {
    fontSize: p(12),
    lineHeight: p(18),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    marginTop: p(10),
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: p(12),
    paddingTop: p(12),
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  detailsLink: { flexDirection: 'row', alignItems: 'center' },
  detailsLinkText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green, marginRight: p(2) },

  // Status pill
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(5),
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(4),
    borderWidth: 1,
  },
  statusPillActive: { backgroundColor: COLORS.greenLight, borderColor: '#CDEBD2' },
  statusPillPaused: { backgroundColor: '#FFF6E5', borderColor: '#F7DFAE' },
  statusDot: { width: p(7), height: p(7), borderRadius: p(4) },
  statusPillText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold' },

  // List view
  listItem: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(10),
    marginBottom: p(10),
  },
  listImageWrap: { width: p(84) },
  listImage: { width: p(84), height: p(84), borderRadius: p(10), backgroundColor: '#F2F2F2' },
  listOrganicDot: {
    position: 'absolute',
    top: p(4),
    left: p(4),
    width: p(18),
    height: p(18),
    borderRadius: p(9),
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listThumbnailContainer: { marginTop: p(6) },
  listThumbnail: {
    width: p(22),
    height: p(22),
    borderRadius: p(5),
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  listContent: { flex: 1, marginLeft: p(12) },
  listTitleRow: { flexDirection: 'row', alignItems: 'center' },
  listName: { flex: 1, fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  listMenuButton: { paddingLeft: p(8) },
  listCategory: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  listPrice: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.green, marginTop: p(2) },
  listFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: p(6) },
  listStock: { flex: 1, fontSize: p(11), fontFamily: 'Poppins-SemiBold', marginRight: p(6) },

  // Skeleton
  skeletonCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    padding: p(12),
    marginBottom: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skeletonContent: { marginTop: p(12), gap: p(8) },

  // Empty / no results
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: p(32) },
  emptyIconCircle: {
    width: p(96),
    height: p(96),
    borderRadius: p(48),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(18) },
  emptySubtitle: {
    fontSize: p(13),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(4),
    marginBottom: p(22),
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.green,
    borderRadius: p(10),
    paddingHorizontal: p(22),
    paddingVertical: p(12),
  },
  primaryButtonText: { color: COLORS.white, fontSize: p(14), fontFamily: 'Poppins-Bold' },
  noResultsContainer: { alignItems: 'center', paddingVertical: p(40) },
  noResultsTitle: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(12) },
  noResultsSubtitle: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(4) },
  clearSearchButton: {
    marginTop: p(16),
    borderWidth: 1,
    borderColor: COLORS.green,
    borderRadius: p(8),
    paddingHorizontal: p(18),
    paddingVertical: p(8),
  },
  clearSearchButtonText: { color: COLORS.green, fontSize: p(13), fontFamily: 'Poppins-Bold' },

  // Floating add button
  fab: {
    position: 'absolute',
    right: p(16),
    bottom: p(18),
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
  fabText: { color: COLORS.white, fontSize: p(14), fontFamily: 'Poppins-Bold' },

  // Action menu (three dots)
  modalOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 },
  actionModal: {
    position: 'absolute',
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
    minWidth: p(130),
    paddingVertical: p(4),
    zIndex: 1001,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: p(16),
    paddingVertical: p(11),
    gap: p(10),
  },
  actionButtonText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  deleteText: { color: COLORS.red },
});

export default FarmerBucketScreen;
