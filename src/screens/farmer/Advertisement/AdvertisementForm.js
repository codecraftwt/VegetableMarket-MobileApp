import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';

const TITLE_MAX = 100;
const MESSAGE_MAX = 500;
const DAY_MS = 24 * 60 * 60 * 1000;

const formatDisplay = (date) =>
  date ? date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Select date';

const CardHeader = ({ icon, title, subtitle }) => (
  <View style={styles.cardHeader}>
    <View style={styles.cardIcon}>
      <Ionicons name={icon} size={p(16)} color={COLORS.green} />
    </View>
    <View style={styles.flex1}>
      <Text style={styles.cardTitle}>{title}</Text>
      {subtitle ? <Text style={styles.cardSubtitle}>{subtitle}</Text> : null}
    </View>
  </View>
);

/**
 * Shared Create / Edit advertisement form (UI only; state + submit live in the screen).
 */
const AdvertisementForm = ({
  title,
  onChangeTitle,
  message,
  onChangeMessage,
  fromDate,
  toDate,
  onPickFrom,
  onPickTo,
  submitting,
  submitLabel,
  submittingLabel,
  submitIcon = 'checkmark-circle-outline',
  onSubmit,
}) => {
  const days = fromDate && toDate ? Math.round((toDate - fromDate) / DAY_MS) : 0;

  return (
    <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex1}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Details */}
        <View style={styles.card}>
          <CardHeader icon="megaphone-outline" title="Details" subtitle="What do you want to tell customers?" />

          <View style={styles.labelRow}>
            <Text style={styles.inputLabel}>
              Title<Text style={styles.required}> *</Text>
            </Text>
            <Text style={styles.counter}>{title.length}/{TITLE_MAX}</Text>
          </View>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. Fresh organic tomatoes this week"
            placeholderTextColor={COLORS.textLight}
            value={title}
            onChangeText={onChangeTitle}
            maxLength={TITLE_MAX}
          />

          <View style={[styles.labelRow, styles.mt]}>
            <Text style={styles.inputLabel}>
              Message<Text style={styles.required}> *</Text>
            </Text>
            <Text style={styles.counter}>{message.length}/{MESSAGE_MAX}</Text>
          </View>
          <TextInput
            style={[styles.textInput, styles.textArea]}
            placeholder="Describe your offer, price or availability…"
            placeholderTextColor={COLORS.textLight}
            value={message}
            onChangeText={onChangeMessage}
            multiline
            numberOfLines={4}
            maxLength={MESSAGE_MAX}
            textAlignVertical="top"
          />
        </View>

        {/* Schedule */}
        <View style={styles.card}>
          <CardHeader icon="calendar-outline" title="Schedule" subtitle="When should the advertisement run?" />
          <View style={styles.dateRow}>
            <TouchableOpacity style={styles.dateBox} onPress={onPickFrom} activeOpacity={0.8}>
              <Text style={styles.dateLabel}>Starts</Text>
              <View style={styles.dateValueRow}>
                <Ionicons name="calendar-outline" size={p(15)} color={COLORS.green} />
                <Text style={styles.dateValue}>{formatDisplay(fromDate)}</Text>
              </View>
            </TouchableOpacity>
            <Ionicons name="arrow-forward" size={p(16)} color={COLORS.textLight} />
            <TouchableOpacity
              style={styles.dateBox}
              onPress={onPickTo}
              activeOpacity={0.8}
            >
              <Text style={styles.dateLabel}>Ends</Text>
              <View style={styles.dateValueRow}>
                <Ionicons name="calendar-outline" size={p(15)} color={COLORS.green} />
                <Text style={styles.dateValue}>{formatDisplay(toDate)}</Text>
              </View>
            </TouchableOpacity>
          </View>
          {days > 0 ? (
            <View style={styles.durationPill}>
              <Ionicons name="time-outline" size={p(13)} color={COLORS.green} />
              <Text style={styles.durationText}>Runs for {days} day{days === 1 ? '' : 's'}</Text>
            </View>
          ) : null}
        </View>

      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.submitButton, submitting && styles.submitDisabled]}
          onPress={onSubmit}
          disabled={submitting}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Ionicons name={submitIcon} size={p(19)} color={COLORS.white} />
          )}
          <Text style={styles.submitText}>{submitting ? submittingLabel : submitLabel}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(24), gap: p(14) },
  mt: { marginTop: p(14) },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: p(14) },
  cardIcon: {
    width: p(34),
    height: p(34),
    borderRadius: p(10),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(10),
  },
  cardTitle: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },
  cardSubtitle: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: -p(2) },

  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: p(6) },
  inputLabel: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  required: { color: COLORS.red },
  counter: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textLight },
  textInput: {
    minHeight: p(48),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    backgroundColor: '#FAFAFA',
    paddingHorizontal: p(12),
    paddingVertical: p(10),
    fontSize: p(14),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
  },
  textArea: { minHeight: p(110) },

  dateRow: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
  dateBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    backgroundColor: '#FAFAFA',
    paddingHorizontal: p(12),
    paddingVertical: p(10),
  },
  dateLabel: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  dateValueRow: { flexDirection: 'row', alignItems: 'center', gap: p(6), marginTop: p(2) },
  dateValue: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  durationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: p(5),
    backgroundColor: COLORS.greenLight,
    borderRadius: p(20),
    paddingHorizontal: p(10),
    paddingVertical: p(4),
    marginTop: p(12),
  },
  durationText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },


  bottomBar: {
    backgroundColor: COLORS.white,
    paddingHorizontal: p(14),
    paddingTop: p(10),
    paddingBottom: p(14),
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    height: p(50),
    borderRadius: p(12),
    backgroundColor: COLORS.green,
  },
  submitDisabled: { backgroundColor: '#8BC49A' },
  submitText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },
});

export default AdvertisementForm;
