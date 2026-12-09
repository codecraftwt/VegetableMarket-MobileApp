import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Pressable } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

const SuccessModal = ({
  visible,
  onClose,
  title = 'Success!',
  message = 'Operation completed successfully',
  buttonText = 'OK',
  onButtonPress,
  showSecondaryButton = false,
  secondaryButtonText = 'Cancel',
  onSecondaryButtonPress,
  buttonStyle,
  closeOnBackdropPress = true,
}) => {
  const close = () => onClose && onClose();

  const handleButtonPress = () => {
    close();
    onButtonPress && onButtonPress();
  };

  const handleSecondaryButtonPress = () => {
    onSecondaryButtonPress && onSecondaryButtonPress();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={closeOnBackdropPress ? close : undefined}
      statusBarTranslucent
    >
      <Pressable style={styles.overlay} onPress={closeOnBackdropPress ? close : undefined}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.iconCircle}>
            <Icon name="check" size={p(28)} color={COLORS.white} />
          </View>

          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}

          <View style={styles.buttons}>
            {showSecondaryButton && (
              <TouchableOpacity
                style={[styles.button, styles.secondaryButton]}
                onPress={handleSecondaryButtonPress}
                activeOpacity={0.8}
              >
                <Text style={styles.secondaryText} numberOfLines={1}>{secondaryButtonText}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.button, styles.primaryButton, buttonStyle]}
              onPress={handleButtonPress}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryText} numberOfLines={1}>{buttonText}</Text>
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
    backgroundColor: COLORS.green,
    borderWidth: p(6),
    borderColor: COLORS.greenLight,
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
  primaryButton: { backgroundColor: COLORS.green },
  secondaryButton: { backgroundColor: COLORS.bg },
  primaryText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },
  secondaryText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
});

export default SuccessModal;
