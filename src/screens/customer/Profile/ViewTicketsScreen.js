import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import Icon from 'react-native-vector-icons/Ionicons';
import CustomerHeader from '../../../components/CustomerHeader';
import { ErrorModal, SkeletonLoader } from '../../../components';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import {
  fetchSupportTickets,
  clearSupportTicketError,
  clearSupportTicketSuccess,
  fetchSupportTicketOptions,
} from '../../../redux/slices/supportTicketSlice';
import { htmlToText } from '../../../utils/htmlText';

// "in progress" / "In-Progress" / "in_progress" -> "in_progress"
const normalizeStatus = status => (status || 'open').toString().trim().toLowerCase().replace(/[\s-]+/g, '_');

const STATUS = {
  open: { label: 'Open', color: '#D9822B', bg: '#FFF6E5', icon: 'time-outline' },
  in_progress: { label: 'In progress', color: '#1565C0', bg: '#E3F2FD', icon: 'sync-outline' },
  resolved: { label: 'Resolved', color: COLORS.green, bg: COLORS.greenLight, icon: 'checkmark-circle-outline' },
  closed: { label: 'Closed', color: COLORS.textMuted, bg: '#EFEFEF', icon: 'lock-closed-outline' },
};
const statusInfo = status => STATUS[normalizeStatus(status)] || STATUS.open;

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'closed', label: 'Closed' },
];

const formatDate = dateString => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin >= 0 && diffMin < 1) return 'Just now';
  if (diffMin >= 0 && diffMin < 60) return `${diffMin} min ago`;
  if (diffMin >= 0 && diffMin < 1440) return `${Math.floor(diffMin / 60)} hr ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const ViewTicketsScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const { tickets = [], ticketsLoading, error, success, message, options } = useSelector(state => state.supportTicket);
  // Status names from GET /support-ticket/options (e.g. in_progress = "Being looked at")
  const statusLabels = useMemo(() => {
    const map = {};
    (options?.statuses || []).forEach(st => {
      map[normalizeStatus(st.value)] = st.label;
    });
    return map;
  }, [options]);
  const labelFor = key => statusLabels[key] || STATUS[key]?.label;
  const [refreshing, setRefreshing] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [filter, setFilter] = useState('all');

  const loadTickets = () => dispatch(fetchSupportTickets());

  useEffect(() => {
    loadTickets();
    if (!options) dispatch(fetchSupportTicketOptions());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (success && message) dispatch(clearSupportTicketSuccess());
  }, [success, message, dispatch]);

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
      dispatch(clearSupportTicketError());
    }
  }, [error, dispatch]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTickets();
    setRefreshing(false);
  };

  const counts = useMemo(() => {
    const c = { all: tickets.length };
    tickets.forEach(t => {
      const key = normalizeStatus(t.status);
      c[key] = (c[key] || 0) + 1;
    });
    return c;
  }, [tickets]);

  const visibleTickets = useMemo(
    () => (filter === 'all' ? tickets : tickets.filter(t => normalizeStatus(t.status) === filter)),
    [tickets, filter],
  );

  // Show only filters that have tickets (All always)
  const filters = FILTERS.filter(f => f.key === 'all' || counts[f.key]);

  const openNewTicket = () => navigation.navigate('GenerateTicket');

  const renderTicket = ({ item: ticket }) => {
    const info = statusInfo(ticket.status);
    const preview = htmlToText(ticket.message);
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('TicketDetails', { ticketId: ticket.id })}
        activeOpacity={0.85}
      >
        <View style={[styles.cardIcon, { backgroundColor: info.bg }]}>
          <Icon name="chatbubble-ellipses-outline" size={p(20)} color={info.color} />
        </View>

        <View style={styles.cardBody}>
          <View style={styles.cardTop}>
            <Text style={styles.subject} numberOfLines={1}>
              {ticket.subject}
            </Text>
            {ticket.unread_count > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>{ticket.unread_count}</Text>
              </View>
            )}
          </View>

          {!!preview && (
            <Text style={styles.preview} numberOfLines={2}>
              {preview}
            </Text>
          )}

          <View style={styles.cardFooter}>
            <View style={[styles.statusPill, { backgroundColor: info.bg }]}>
              <View style={[styles.statusDot, { backgroundColor: info.color }]} />
              <Text style={[styles.statusText, { color: info.color }]}>{labelFor(normalizeStatus(ticket.status)) || info.label}</Text>
            </View>
            {!!ticket.attachment && (
              <View style={styles.metaChip}>
                <Icon name="attach-outline" size={p(13)} color={COLORS.textMuted} />
                <Text style={styles.metaText}>Photo</Text>
              </View>
            )}
            <View style={styles.flex} />
            <Text style={styles.date}>{formatDate(ticket.created_at)}</Text>
          </View>
        </View>

        <Icon name="chevron-forward" size={p(16)} color={COLORS.textLight} style={styles.chevron} />
      </TouchableOpacity>
    );
  };

  const renderEmpty = () => (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name="chatbubbles-outline" size={p(38)} color={COLORS.green} />
      </View>
      <Text style={styles.emptyTitle}>{filter === 'all' ? 'No support tickets yet' : 'Nothing here'}</Text>
      <Text style={styles.emptySubtitle}>
        {filter === 'all'
          ? 'Have a problem? Raise a ticket and our team will get back to you.'
          : `You have no ${(labelFor(filter) || '').toLowerCase()} tickets.`}
      </Text>
      {filter === 'all' && (
        <TouchableOpacity style={styles.emptyButton} onPress={openNewTicket} activeOpacity={0.85}>
          <Icon name="add" size={p(18)} color={COLORS.white} />
          <Text style={styles.emptyButtonText}>Create ticket</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="My Support Tickets"
        showBackButton
        onBackPress={() => navigation.goBack()}
        showNotification
        navigation={navigation}
        backgroundColor={COLORS.customerHeader}
      />

      {ticketsLoading && !refreshing && tickets.length === 0 ? (
        <View style={styles.list}>
          {[1, 2, 3].map(i => (
            <View key={i} style={styles.skeleton}>
              <SkeletonLoader width="100%" height={p(96)} borderRadius={p(16)} />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={visibleTickets}
          keyExtractor={item => String(item.id)}
          renderItem={renderTicket}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={renderEmpty}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.green]} tintColor={COLORS.green} />
          }
          ListHeaderComponent={
            tickets.length > 0 ? (
              <View>
                <View style={styles.summary}>
                  <View>
                    <Text style={styles.summaryTitle}>Support requests</Text>
                    <Text style={styles.summarySubtitle}>
                      {counts.open || 0} open · {tickets.length} total
                    </Text>
                  </View>
                  <View style={styles.summaryIcon}>
                    <Icon name="headset-outline" size={p(22)} color={COLORS.green} />
                  </View>
                </View>

                {filters.length > 2 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.filters}
                  >
                    {filters.map(f => {
                      const active = f.key === filter;
                      return (
                        <TouchableOpacity
                          key={f.key}
                          style={[styles.filterChip, active && styles.filterChipActive]}
                          onPress={() => setFilter(f.key)}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.filterText, active && styles.filterTextActive]}>
                            {f.key === 'all' ? f.label : labelFor(f.key)} {counts[f.key] || 0}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
              </View>
            ) : null
          }
        />
      )}

      {tickets.length > 0 && (
        <TouchableOpacity style={styles.fab} onPress={openNewTicket} activeOpacity={0.9}>
          <Icon name="add" size={p(20)} color={COLORS.white} />
          <Text style={styles.fabText}>New ticket</Text>
        </TouchableOpacity>
      )}

      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error"
        message={error || 'Something went wrong. Please try again.'}
        buttonText="OK"
        onButtonPress={() => setShowErrorModal(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  list: { padding: p(14), paddingBottom: p(100), flexGrow: 1 },
  separator: { height: p(10) },
  skeleton: { marginBottom: p(10) },

  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(14),
    marginBottom: p(12),
  },
  summaryTitle: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.text },
  summarySubtitle: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(1) },
  summaryIcon: {
    width: p(44),
    height: p(44),
    borderRadius: p(14),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  filters: { gap: p(8), paddingBottom: p(12) },
  filterChip: {
    paddingHorizontal: p(14),
    paddingVertical: p(6),
    borderRadius: p(20),
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  filterText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  filterTextActive: { color: COLORS.white },

  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: p(12),
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(14),
  },
  cardIcon: {
    width: p(42),
    height: p(42),
    borderRadius: p(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: p(6) },
  subject: { flex: 1, fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text, textTransform: 'capitalize' },
  preview: {
    fontSize: p(12),
    lineHeight: p(18),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    marginTop: p(2),
  },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: p(6), marginTop: p(10) },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(5),
    paddingHorizontal: p(9),
    paddingVertical: p(3),
    borderRadius: p(20),
  },
  statusDot: { width: p(6), height: p(6), borderRadius: p(3) },
  statusText: { fontSize: p(11), fontFamily: 'Poppins-SemiBold' },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(3),
    paddingHorizontal: p(8),
    paddingVertical: p(3),
    borderRadius: p(20),
    backgroundColor: COLORS.bg,
  },
  metaText: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  date: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textLight },
  chevron: { alignSelf: 'center' },
  unreadBadge: {
    minWidth: p(18),
    height: p(18),
    borderRadius: p(9),
    paddingHorizontal: p(5),
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { fontSize: p(10), fontFamily: 'Poppins-Bold', color: COLORS.white },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: p(60), paddingHorizontal: p(24) },
  emptyIcon: {
    width: p(84),
    height: p(84),
    borderRadius: p(42),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: p(17), fontFamily: 'Poppins-Bold', color: COLORS.text, marginTop: p(14) },
  emptySubtitle: {
    fontSize: p(13),
    lineHeight: p(20),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(4),
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    backgroundColor: COLORS.green,
    paddingHorizontal: p(22),
    height: p(46),
    borderRadius: p(12),
    marginTop: p(20),
  },
  emptyButtonText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },

  fab: {
    position: 'absolute',
    right: p(18),
    bottom: p(22),
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(6),
    height: p(48),
    paddingHorizontal: p(18),
    borderRadius: p(24),
    backgroundColor: COLORS.green,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  fabText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },
});

export default ViewTicketsScreen;
