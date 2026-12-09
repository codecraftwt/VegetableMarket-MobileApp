import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Pressable } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

const DEFAULT_MESSAGE = 'Something went wrong. Please try again.';

// Error payloads can be strings or objects; always render a string
const getSafeMessage = (message) => {
  if (!message) return DEFAULT_MESSAGE;
  if (typeof message === 'string') return message;
  if (typeof message === 'object') {
    if (typeof message.message === 'string') return message.message;
    if (typeof message.error === 'string') return message.error;
    return DEFAULT_MESSAGE;
  }
  return String(message);
};

const ErrorModal = ({
  visible,
  onClose,
  title = 'Something went wrong',
  message = DEFAULT_MESSAGE,
  buttonText = 'OK',
  onButtonPress,
  showRetry = false,
  onRetry,
}) => {
  const close = () => onClose && onClose();

  const handleButtonPress = () => {
    if (onButtonPress) {
      onButtonPress();
    } else {
      close();
    }
  };

  const handleRetry = () => {
    onRetry && onRetry();
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={close}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.iconCircle}>
            <Icon name="exclamation" size={p(28)} color={COLORS.white} />
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{getSafeMessage(message)}</Text>

          <View style={styles.buttons}>
            {showRetry && (
              <TouchableOpacity style={[styles.button, styles.secondaryButton]} onPress={handleRetry} activeOpacity={0.8}>
                <Icon name="refresh" size={p(16)} color={COLORS.text} />
                <Text style={styles.secondaryText}>Retry</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.button, styles.primaryButton]} onPress={handleButtonPress} activeOpacity={0.85}>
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
    backgroundColor: COLORS.red,
    borderWidth: p(6),
    borderColor: '#FDECEE',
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
    flexDirection: 'row',
    gap: p(6),
    height: p(46),
    borderRadius: p(12),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: p(8),
  },
  primaryButton: { backgroundColor: COLORS.text },
  secondaryButton: { backgroundColor: COLORS.bg },
  primaryText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.white },
  secondaryText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
});

export default ErrorModal;
