import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

// Item sold by the KisanCart warehouse (not by a farmer)
const isWarehouseItem = item =>
  item?.seller?.type === 'warehouse' ||
  !!item?.warehouse_id ||
  !!item?.warehouse ||
  !!item?.vegetable?.warehouse_id;

/**
 * "Rate order #id" — POST /orders/{order}/review:
 * { delivery_boy_id, delivery_rating, delivery_comment,
 *   farmers: { [farmerId]: { rating, comment } }, kisancart: { rating, comment } }
 */
const ReviewModal = ({ visible, onClose, onSubmit, order, loading = false }) => {
  const [deliveryRating, setDeliveryRating] = useState(0);
  const [deliveryComment, setDeliveryComment] = useState('');
  const [farmerRatings, setFarmerRatings] = useState({});
  const [farmerComments, setFarmerComments] = useState({});
  const [kisancartRating, setKisancartRating] = useState(0);
  const [kisancartComment, setKisancartComment] = useState('');
  const [ratingError, setRatingError] = useState(false);

  // Sellers in this order: each farmer once (with their items), plus KisanCart for warehouse items
  const { farmers, kisancartItems } = useMemo(() => {
    const map = new Map();
    const kcItems = [];
    (order?.items || []).forEach(item => {
      const name = item.vegetable_name || item.name;
      if (isWarehouseItem(item) || !item.farmer?.id) {
        if (name) kcItems.push(name);
        return;
      }
      if (!map.has(item.farmer.id)) map.set(item.farmer.id, { id: item.farmer.id, name: item.farmer.name, items: [] });
      if (name) map.get(item.farmer.id).items.push(name);
    });
    return { farmers: [...map.values()], kisancartItems: kcItems };
  }, [order]);

  // Fresh form each time it opens
  useEffect(() => {
    if (visible) {
      setDeliveryRating(0);
      setDeliveryComment('');
      setFarmerRatings({});
      setFarmerComments({});
      setKisancartRating(0);
      setKisancartComment('');
      setRatingError(false);
    }
  }, [visible]);

  const handleSubmit = () => {
    if (deliveryRating === 0) {
      setRatingError(true);
      return;
    }

    // Comments are sent only as the customer wrote them
    const reviewData = {
      ...(order?.delivery_boy_id ? { delivery_boy_id: order.delivery_boy_id } : {}),
      delivery_rating: deliveryRating,
      delivery_comment: deliveryComment.trim(),
    };

    const farmerReviews = {};
    farmers.forEach(f => {
      if (farmerRatings[f.id] > 0) {
        farmerReviews[f.id] = { rating: farmerRatings[f.id], comment: (farmerComments[f.id] || '').trim() };
      }
    });
    if (Object.keys(farmerReviews).length > 0) reviewData.farmers = farmerReviews;

    if (kisancartRating > 0) {
      reviewData.kisancart = { rating: kisancartRating, comment: kisancartComment.trim() };
    }

    onSubmit(reviewData);
  };

  const renderStars = (rating, onChange) => (
    <View style={styles.starsRow}>
      {[1, 2, 3, 4, 5].map(star => (
        <TouchableOpacity key={star} onPress={() => onChange(star)} hitSlop={6} activeOpacity={0.7}>
          <Icon name="star" size={p(28)} color={star <= rating ? '#F5A623' : '#DDE6DF'} />
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderComment = (value, onChange, placeholder) => (
    <TextInput
      style={styles.commentInput}
      placeholder={placeholder}
      placeholderTextColor={COLORS.textLight}
      value={value}
      onChangeText={onChange}
      multiline
      maxLength={200}
      textAlignVertical="top"
    />
  );

  if (!order) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.card}>
          {/* Rate order #134  (×) */}
          <View style={styles.header}>
            <Text style={styles.title}>Rate order #{order.order_id}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton} activeOpacity={0.7}>
              <Icon name="times" size={18} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
            {/* Delivery */}
            <Text style={styles.sectionTitle}>Delivery</Text>
            {renderStars(deliveryRating, value => {
              setDeliveryRating(value);
              setRatingError(false);
            })}
            {ratingError && <Text style={styles.ratingError}>Please give the delivery a star rating.</Text>}
            {renderComment(deliveryComment, setDeliveryComment, 'Anything to add? (optional)')}

            {/* Each farmer */}
            {farmers.map(f => (
              <View key={f.id} style={styles.sellerBlock}>
                <Text style={styles.sectionTitle}>
                  {f.name}
                  {f.items.length > 0 ? <Text style={styles.sellerItems}>  {f.items.join(', ')}</Text> : null}
                </Text>
                {renderStars(farmerRatings[f.id] || 0, r => setFarmerRatings(prev => ({ ...prev, [f.id]: r })))}
                {renderComment(
                  farmerComments[f.id] || '',
                  t => setFarmerComments(prev => ({ ...prev, [f.id]: t })),
                  'How were the products? (optional)',
                )}
              </View>
            ))}

            {/* KisanCart (its own items, or the overall experience) */}
            <View style={styles.sellerBlock}>
              <Text style={styles.sectionTitle}>
                KisanCart
                <Text style={styles.sellerItems}>
                  {'  '}{kisancartItems.length > 0 ? kisancartItems.join(', ') : 'Your overall experience'}
                </Text>
              </Text>
              {renderStars(kisancartRating, setKisancartRating)}
              {renderComment(
                kisancartComment,
                setKisancartComment,
                kisancartItems.length > 0 ? 'How were the products? (optional)' : 'Anything to add? (optional)',
              )}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.85}
            >
              <Text style={styles.submitButtonText}>{loading ? 'Submitting…' : 'Submit rating'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  ratingError: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.red, marginTop: p(4) },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    paddingHorizontal: p(16),
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: p(20),
    overflow: 'hidden',
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF1C4',
    paddingHorizontal: p(18),
    paddingVertical: p(14),
  },
  title: { fontSize: p(18), lineHeight: p(24), fontFamily: 'Poppins-Bold', color: '#1F4D2E' },
  closeButton: {
    width: p(36),
    height: p(36),
    borderRadius: p(18),
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flexGrow: 0 },
  bodyContent: { paddingHorizontal: p(18), paddingTop: p(14), paddingBottom: p(6) },
  sectionTitle: { fontSize: p(14.5), lineHeight: p(20), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  sellerItems: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  sellerBlock: { borderTopWidth: 1, borderTopColor: COLORS.border, marginTop: p(14), paddingTop: p(14) },
  starsRow: { flexDirection: 'row', gap: p(10), marginTop: p(8), marginBottom: p(10) },
  commentInput: {
    minHeight: p(70),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    paddingHorizontal: p(12),
    paddingVertical: p(10),
    fontSize: p(13),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
  },
  footer: { borderTopWidth: 1, borderTopColor: COLORS.border, padding: p(16) },
  submitButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: p(48),
    borderRadius: p(12),
    backgroundColor: '#1F5C38',
  },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },
});

export default ReviewModal;
