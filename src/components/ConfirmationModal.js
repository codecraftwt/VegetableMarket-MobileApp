import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Pressable } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

// Tone decides colors + default icon (a caller can still pass its own icon)
const TONES = {
  danger: { color: COLORS.red, bg: '#FDECEE', icon: 'trash-can-outline' },
  warning: { color: '#D9822B', bg: '#FFF6E5', icon: 'alert-outline' },
  success: { color: COLORS.green, bg: COLORS.greenLight, icon: 'check-circle-outline' },
  primary: { color: COLORS.green, bg: COLORS.greenLight, icon: 'help-circle-outline' },
};

const resolveTone = (type, confirmButtonStyle) => {
  if (type === 'danger' || confirmButtonStyle === 'destructive') return TONES.danger;
  return TONES[type] || TONES.primary;
};

const ConfirmationModal = ({
  visible,
  onClose,
  title = 'Are you sure?',
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  type,
  confirmButtonStyle = 'primary',
  icon,
  confirmDisabled = false,
}) => {
  const tone = resolveTone(type, confirmButtonStyle);

  const handleConfirm = () => {
    if (confirmDisabled) return;
    onConfirm && onConfirm();
    onClose && onClose();
  };

  const handleCancel = () => {
    onCancel && onCancel();
    onClose && onClose();
  };

  // Legacy icon names from callers -> outline versions that match the new look
  const iconName = { 'delete-alert': 'trash-can-outline', 'help-circle': 'help-circle-outline' }[icon] || icon || tone.icon;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleCancel} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={handleCancel}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={[styles.iconCircle, { backgroundColor: tone.bg }]}>
            <Icon name={iconName} size={p(26)} color={tone.color} />
          </View>

          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}

          <View style={styles.buttons}>
            {cancelText ? (
              <TouchableOpacity style={[styles.button, styles.cancelButton]} onPress={handleCancel} activeOpacity={0.8}>
                <Text style={styles.cancelText} numberOfLines={1}>{cancelText}</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[styles.button, { backgroundColor: tone.color }, confirmDisabled && styles.disabled]}
              onPress={handleConfirm}
              disabled={confirmDisabled}
              activeOpacity={0.85}
            >
              <Text style={styles.confirmText} numberOfLines={1}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: p(28),
  },
  card: {
    width: '100%',
    maxWidth: p(340),
    backgroundColor: COLORS.white,
    borderRadius: p(20),
    paddingHorizontal: p(20),
    paddingTop: p(24),
    paddingBottom: p(18),
    alignItems: 'center',
  },
  iconCircle: {
    width: p(56),
    height: p(56),
    borderRadius: p(28),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: p(14),
  },
  title: {
    fontSize: p(18),
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
    textAlign: 'center',
  },
  message: {
    fontSize: p(13),
    lineHeight: p(20),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(6),
  },
  buttons: {
    flexDirection: 'row',
    gap: p(10),
    width: '100%',
    marginTop: p(22),
  },
  button: {
    flex: 1,
    height: p(46),
    borderRadius: p(12),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: p(8),
  },
  cancelButton: { backgroundColor: COLORS.bg },
  cancelText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  confirmText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },
  disabled: { opacity: 0.6 },
});

export default ConfirmationModal;
