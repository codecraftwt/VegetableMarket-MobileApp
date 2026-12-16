import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

// Photo source picker (camera / gallery) as a bottom sheet
const Option = ({ icon, title, subtitle, onPress }) => (
  <TouchableOpacity style={styles.option} onPress={onPress} activeOpacity={0.8}>
    <View style={styles.optionIcon}>
      <Icon name={icon} size={p(20)} color={COLORS.green} />
    </View>
    <View style={styles.optionContent}>
      <Text style={styles.optionTitle}>{title}</Text>
      <Text style={styles.optionSubtitle}>{subtitle}</Text>
    </View>
    <Icon name="chevron-forward" size={p(16)} color={COLORS.textLight} />
  </TouchableOpacity>
);

const CustomModal = ({
  visible,
  onClose,
  onCameraPress,
  onGalleryPress,
  title = 'Choose photo',
  subtitle = 'Select an option to update your profile picture',
}) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: p(16) + insets.bottom }]} onPress={() => {}}>
          <View style={styles.handle} />
          <Text style={styles.title}>{title}</Text>
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}

          <View style={styles.options}>
            <Option icon="camera-outline" title="Camera" subtitle="Take a new photo" onPress={onCameraPress} />
            <Option icon="images-outline" title="Gallery" subtitle="Choose from your photos" onPress={onGalleryPress} />
          </View>

          <TouchableOpacity style={styles.cancelButton} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: p(22),
    borderTopRightRadius: p(22),
    paddingHorizontal: p(18),
    paddingTop: p(10),
  },
  handle: {
    alignSelf: 'center',
    width: p(40),
    height: p(4),
    borderRadius: p(2),
    backgroundColor: COLORS.border,
    marginBottom: p(14),
  },
  title: { fontSize: p(17), fontFamily: 'Poppins-Bold', color: COLORS.text, textAlign: 'center' },
  subtitle: {
    fontSize: p(12),
    lineHeight: p(18),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(2),
  },
  options: { gap: p(10), marginTop: p(16) },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(12),
    padding: p(12),
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  optionIcon: {
    width: p(42),
    height: p(42),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionContent: { flex: 1 },
  optionTitle: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  optionSubtitle: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  cancelButton: {
    height: p(46),
    borderRadius: p(12),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: p(14),
  },
  cancelText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
});

export default CustomModal;
