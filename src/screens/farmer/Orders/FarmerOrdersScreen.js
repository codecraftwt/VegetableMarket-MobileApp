import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import FarmerHeader from '../../../components/FarmerHeader';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { SkeletonLoader } from '../../../components';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useDispatch, useSelector } from 'react-redux';
import { fetchFarmerOrders, clearFarmerOrdersError } from '../../../redux/slices/farmerOrdersSlice';
import ErrorModal from '../../../components/ErrorModal'; 

const FarmerOrdersScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { orders, loading, error } = useSelector(state => state.farmerOrders);
  
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [viewMode, setViewMode] = useState('cards');
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    // Fetch orders data from API
    dispatch(fetchFarmerOrders());
  }, [dispatch]);

  // Handle navigation focus to refresh data
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      // Refresh orders data when screen comes into focus
      dispatch(fetchFarmerOrders());
    });

    return unsubscribe;
  }, [navigation, dispatch]);

  // Filter orders based on search query
  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredOrders(orders);
    } else {
      const filtered = orders?.filter(order =>
        (order.customer_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        order.id.toString().includes(searchQuery) ||
        (order.delivery_address?.city || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (order.payment_status || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (order.delivery_status || '').toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredOrders(filtered);
    }
  }, [orders, searchQuery]);

  // Handle error states only (remove success modal)
  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
    }
  }, [error]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const toggleViewMode = () => {
    setViewMode(viewMode === 'cards' ? 'list' : 'cards');
  };

  const handleSearchChange = (text) => {
    setSearchQuery(text);
  };

  const clearSearch = () => {
    setSearchQuery('');
  };

  const renderSearchBar = () => (
    <View style={styles.searchInputContainer}>
      <Ionicons name="search-outline" size={p(18)} color={COLORS.textMuted} />
      <TextInput
        style={styles.searchInput}
        placeholder="Search by order ID, customer or city"
        placeholderTextColor={COLORS.textLight}
        value={searchQuery}
        onChangeText={handleSearchChange}
      />
      {searchQuery.length > 0 && (
        <TouchableOpacity onPress={clearSearch} hitSlop={8}>
          <Ionicons name="close-circle" size={p(18)} color={COLORS.textLight} />
        </TouchableOpacity>
      )}
    </View>
  );

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  const prettyStatus = (status = '') =>
    status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  // Soft pill colors: [text, background]
  const STATUS_TONES = {
    pending: ['#B7791F', '#FFF6E5'],
    in_transit: ['#1565C0', '#E3F2FD'],
    shipped: ['#1565C0', '#E3F2FD'],
    delivered: [COLORS.green, COLORS.greenLight],
    paid: [COLORS.green, COLORS.greenLight],
    canceled: [COLORS.red, '#FDECEE'],
    cancelled: [COLORS.red, '#FDECEE'],
    failed: [COLORS.red, '#FDECEE'],
  };
  const getTone = (status = '') => STATUS_TONES[status.toLowerCase()] || [COLORS.textMuted, COLORS.bg];

  const StatusPill = ({ status, icon }) => {
    const [color, bg] = getTone(status);
    return (
      <View style={[styles.pill, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={p(12)} color={color} />
        <Text style={[styles.pillText, { color }]}>{prettyStatus(status)}</Text>
      </View>
    );
  };

  // Status filter chips built from the statuses present in the data
  const statusCounts = (orders || []).reduce((acc, order) => {
    const key = (order.delivery_status || 'unknown').toLowerCase();
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const filterOptions = [
    { key: 'all', label: 'All', count: orders?.length || 0 },
    ...Object.keys(statusCounts).map(key => ({ key, label: prettyStatus(key), count: statusCounts[key] })),
  ];

  const visibleOrders = (filteredOrders || []).filter(
    order => statusFilter === 'all' || (order.delivery_status || '').toLowerCase() === statusFilter,
  );

  const openOrder = (order) => navigation.navigate('FarmerOrderDetails', { orderId: order.id });

  const renderFilters = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.filtersContent}
      style={styles.filters}
    >
      {filterOptions.map(option => {
        const selected = statusFilter === option.key;
        return (
          <TouchableOpacity
            key={option.key}
            style={[styles.filterChip, selected && styles.filterChipSelected]}
            onPress={() => setStatusFilter(option.key)}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterChipText, selected && styles.filterChipTextSelected]}>{option.label}</Text>
            <View style={[styles.filterCount, selected && styles.filterCountSelected]}>
              <Text style={[styles.filterCountText, selected && styles.filterCountTextSelected]}>{option.count}</Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  const renderOrderCard = (order) => (
    <TouchableOpacity key={order.id} style={styles.orderCard} activeOpacity={0.85} onPress={() => openOrder(order)}>
      <View style={styles.orderTop}>
        <View style={styles.orderIconWrap}>
          <Ionicons name="bag-outline" size={p(18)} color={COLORS.green} />
        </View>
        <View style={styles.flex1}>
          <Text style={styles.orderId}>Order #{order.id}</Text>
          <Text style={styles.orderDate}>{formatDate(order.created_at)} • {formatTime(order.created_at)}</Text>
        </View>
        <Text style={styles.amountText}>₹{parseFloat(order.total_amount)}</Text>
      </View>

      <View style={styles.customerRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(order.customer_name || '?').charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.flex1}>
          <Text style={styles.customerName} numberOfLines={1}>{order.customer_name}</Text>
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={p(12)} color={COLORS.textMuted} />
            <Text style={styles.metaText} numberOfLines={1}>
              {order.delivery_address?.city || 'Address not available'}
            </Text>
          </View>
        </View>
      </View>

      {order.assigned_delivery_boy ? (
        <View style={[styles.metaRow, styles.deliveryRow]}>
          <Ionicons name="bicycle-outline" size={p(14)} color={COLORS.textMuted} />
          <Text style={styles.metaText} numberOfLines={1}>Delivery by {order.assigned_delivery_boy}</Text>
        </View>
      ) : null}

      <View style={styles.cardFooter}>
        <View style={styles.pillsRow}>
          <StatusPill status={order.delivery_status} icon="cube-outline" />
          <StatusPill status={order.payment_status} icon="card-outline" />
        </View>
        <Ionicons name="chevron-forward" size={p(18)} color={COLORS.textLight} />
      </View>
    </TouchableOpacity>
  );

  const renderListRow = (order) => {
    const [color] = getTone(order.delivery_status);
    return (
      <TouchableOpacity key={order.id} style={styles.listRow} activeOpacity={0.85} onPress={() => openOrder(order)}>
        <View style={[styles.listStatusBar, { backgroundColor: color }]} />
        <View style={styles.flex1}>
          <Text style={styles.listTitle} numberOfLines={1}>
            #{order.id} • {order.customer_name}
          </Text>
          <Text style={styles.listMeta} numberOfLines={1}>
            {formatDate(order.created_at)} • {prettyStatus(order.delivery_status)} • {prettyStatus(order.payment_status)}
          </Text>
        </View>
        <Text style={styles.listAmount}>₹{parseFloat(order.total_amount)}</Text>
        <Ionicons name="chevron-forward" size={p(16)} color={COLORS.textLight} />
      </TouchableOpacity>
    );
  };

  const renderSkeletonLoader = () => (
    <View style={styles.content}>
      {[1, 2, 3].map((index) => (
        <View key={index} style={styles.skeletonCard}>
          <SkeletonLoader height={p(18)} width="45%" borderRadius={p(4)} />
          <SkeletonLoader height={p(14)} width="65%" borderRadius={p(4)} />
          <SkeletonLoader height={p(14)} width="80%" borderRadius={p(4)} />
          <SkeletonLoader height={p(22)} width="50%" borderRadius={p(11)} />
        </View>
      ))}
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name="receipt-outline" size={p(42)} color={COLORS.green} />
      </View>
      <Text style={styles.emptyTitle}>No orders yet</Text>
      <Text style={styles.emptySubtitle}>
        Orders from customers will appear here as soon as they are placed.
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <FarmerHeader
        title="Orders"
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      {loading && !orders?.length ? (
        renderSkeletonLoader()
      ) : !orders?.length ? (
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
              <Text style={styles.headerTitle}>Your orders</Text>
              <Text style={styles.headerSubtitle}>
                {visibleOrders.length} order{visibleOrders.length === 1 ? '' : 's'}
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
          {renderFilters()}

          {visibleOrders.length === 0 ? (
            <View style={styles.noResultsContainer}>
              <Ionicons name="search-outline" size={p(48)} color="#ccc" />
              <Text style={styles.noResultsTitle}>No matching orders</Text>
              <Text style={styles.noResultsSubtitle}>Try a different search or status filter</Text>
              <TouchableOpacity
                style={styles.clearSearchButton}
                onPress={() => {
                  clearSearch();
                  setStatusFilter('all');
                }}
              >
                <Text style={styles.clearSearchButtonText}>Clear filters</Text>
              </TouchableOpacity>
            </View>
          ) : viewMode === 'cards' ? (
            visibleOrders.map(renderOrderCard)
          ) : (
            <View style={styles.listContainer}>{visibleOrders.map(renderListRow)}</View>
          )}
        </ScrollView>
      )}

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        message={error}
        onClose={() => {
          setShowErrorModal(false);
          dispatch(clearFarmerOrdersError());
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(28) },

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
  toggleButton: { width: p(34), height: p(30), borderRadius: p(8), alignItems: 'center', justifyContent: 'center' },
  toggleButtonActive: { backgroundColor: COLORS.green },

  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: p(12),
    height: p(46),
  },
  searchInput: {
    flex: 1,
    marginHorizontal: p(8),
    fontSize: p(14),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    paddingVertical: 0,
  },

  // Filters
  filters: { marginTop: p(12), marginBottom: p(14), marginHorizontal: -p(14) },
  filtersContent: { paddingHorizontal: p(14), gap: p(8) },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(20),
    paddingLeft: p(14),
    paddingRight: p(6),
    paddingVertical: p(5),
  },
  filterChipSelected: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  filterChipText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  filterChipTextSelected: { color: COLORS.white },
  filterCount: {
    minWidth: p(22),
    height: p(22),
    borderRadius: p(11),
    paddingHorizontal: p(6),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCountSelected: { backgroundColor: 'rgba(255,255,255,0.25)' },
  filterCountText: { fontSize: p(11), fontFamily: 'Poppins-Bold', color: COLORS.textMuted },
  filterCountTextSelected: { color: COLORS.white },

  // Card
  orderCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(11),
    marginBottom: p(10),
  },
  orderTop: { flexDirection: 'row', alignItems: 'center' },
  orderIconWrap: {
    width: p(34),
    height: p(34),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  orderId: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.text, lineHeight: p(19) },
  orderDate: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  amountText: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.green },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: p(8),
    padding: p(8),
    backgroundColor: COLORS.bg,
    borderRadius: p(10),
  },
  avatar: {
    width: p(30),
    height: p(30),
    borderRadius: p(15),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(8),
  },
  avatarText: { fontSize: p(13), fontFamily: 'Poppins-Bold', color: COLORS.green },
  customerName: { fontSize: p(12.5), fontFamily: 'Poppins-SemiBold', color: COLORS.text, lineHeight: p(17) },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: p(4) },
  metaText: { flexShrink: 1, fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  deliveryRow: { marginTop: p(6), paddingHorizontal: p(2) },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: p(8),
    paddingTop: p(8),
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: p(6), flex: 1 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(4),
    borderRadius: p(20),
    paddingHorizontal: p(8),
    paddingVertical: p(3),
  },
  pillText: { fontSize: p(10.5), fontFamily: 'Poppins-SemiBold' },

  // Compact list
  listContainer: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(10),
    paddingVertical: p(12),
    paddingRight: p(12),
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  listStatusBar: { width: p(4), alignSelf: 'stretch', borderTopRightRadius: p(4), borderBottomRightRadius: p(4) },
  listTitle: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  listMeta: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  listAmount: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.green },

  // Skeleton / empty / no results
  skeletonCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(14),
    marginBottom: p(12),
    gap: p(10),
  },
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
  },
  noResultsContainer: { alignItems: 'center', paddingVertical: p(36) },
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
});

export default FarmerOrdersScreen;
