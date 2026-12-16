import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Pressable } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';

// App-styled replacement for Alert.alert with the same arguments:
//   showAlert(title, message?, buttons? [{ text, style: 'cancel'|'destructive'|'default', onPress }], options?)
// <AppAlertHost /> is mounted once in App.js.

const TONES = {
  danger: { color: COLORS.red, bg: '#FDECEE', icon: 'alert-circle-outline' },
  destructive: { color: COLORS.red, bg: '#FDECEE', icon: 'trash-can-outline' },
  warning: { color: '#D9822B', bg: '#FFF6E5', icon: 'alert-outline' },
  success: { color: COLORS.green, bg: COLORS.greenLight, icon: 'check-circle-outline' },
  info: { color: COLORS.green, bg: COLORS.greenLight, icon: 'information-outline' },
};

const pickTone = (title = '', message = '', buttons = [], forced) => {
  if (forced && TONES[forced]) return TONES[forced];
  if (buttons.some(b => b?.style === 'destructive')) return TONES.destructive;
  const t = `${title}`.toLowerCase();
  if (/error|fail|invalid|unable|denied|could not|couldn't|not available|wrong/.test(t)) return TONES.danger;
  if (/permission|required|missing|warning|limit|too |select|please/.test(t)) return TONES.warning;
  if (/success|done|saved|added|updated|created|submitted|copied|thank|removed|deleted/.test(t)) return TONES.success;
  if (/error|fail|unable|could not/.test(`${message}`.toLowerCase())) return TONES.danger;
  return TONES.info;
};

let listener = null;
const queue = [];

export const showAlert = (title, message, buttons, options = {}) => {
  const alert = {
    title: title ?? '',
    message: typeof message === 'string' ? message : message ? String(message) : '',
    buttons: Array.isArray(buttons) && buttons.length ? buttons : [{ text: 'OK' }],
    options: options || {},
  };
  if (listener) listener(alert);
  else queue.push(alert);
};

export const AppAlertHost = () => {
  const [current, setCurrent] = useState(null);
  const [pending, setPending] = useState([]);

  useEffect(() => {
    listener = alert => setPending(list => [...list, alert]);
    if (queue.length) setPending(queue.splice(0));
    return () => {
      listener = null;
    };
  }, []);

  // Show alerts one after another
  useEffect(() => {
    if (!current && pending.length) {
      setCurrent(pending[0]);
      setPending(list => list.slice(1));
    }
  }, [current, pending]);

  if (!current) return null;

  const { title, message, buttons, options } = current;
  const tone = pickTone(title, message, buttons, options.tone);
  const cancelButton = buttons.find(b => b?.style === 'cancel');
  const dismissable = options.cancelable !== false && (buttons.length === 1 || !!cancelButton);

  const press = button => {
    setCurrent(null);
    // Run after the modal closes so a follow-up alert or navigation is not swallowed
    if (button?.onPress) setTimeout(() => button.onPress(), 200);
  };

  const dismiss = () => {
    if (!dismissable) return;
    press(cancelButton || (buttons.length === 1 ? buttons[0] : null));
    options.onDismiss?.();
  };

  const stacked = buttons.length > 2;
  // Cancel goes first in a row, last in a stack
  const ordered = stacked
    ? [...buttons.filter(b => b?.style !== 'cancel'), ...buttons.filter(b => b?.style === 'cancel')]
    : [...buttons.filter(b => b?.style === 'cancel'), ...buttons.filter(b => b?.style !== 'cancel')];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={dismiss} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={dismiss}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={[styles.iconCircle, { backgroundColor: tone.bg }]}>
            <Icon name={tone.icon} size={p(26)} color={tone.color} />
          </View>
          {!!title && <Text style={styles.title}>{title}</Text>}
          {!!message && <Text style={styles.message}>{message}</Text>}

          <View style={[styles.buttons, stacked && styles.buttonsStacked]}>
            {ordered.map((b, i) => {
              const isCancel = b?.style === 'cancel';
              const isDestructive = b?.style === 'destructive';
              // Single button or the main action is filled; cancel / extra actions are soft
              const filled = !isCancel && (ordered.length === 1 || i === (stacked ? 0 : ordered.length - 1) || isDestructive);
              const color = isDestructive ? COLORS.red : tone.color;
              return (
                <TouchableOpacity
                  key={`${b?.text}-${i}`}
                  style={[
                    styles.button,
                    !stacked && styles.buttonFlex,
                    filled ? { backgroundColor: color } : styles.softButton,
                  ]}
                  onPress={() => press(b)}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[styles.buttonText, filled ? styles.filledText : { color: isCancel ? COLORS.text : color }]}
                    numberOfLines={1}
                  >
                    {b?.text || 'OK'}
                  </Text>
                </TouchableOpacity>
              );
            })}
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
  title: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.text, textAlign: 'center' },
  message: {
    fontSize: p(13),
    lineHeight: p(20),
    fontFamily: 'Poppins-Regular',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: p(6),
  },
  buttons: { flexDirection: 'row', gap: p(10), width: '100%', marginTop: p(22) },
  buttonsStacked: { flexDirection: 'column' },
  button: {
    height: p(46),
    borderRadius: p(12),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: p(8),
  },
  buttonFlex: { flex: 1 },
  softButton: { backgroundColor: COLORS.bg },
  buttonText: { fontSize: p(14), fontFamily: 'Poppins-SemiBold' },
  filledText: { color: COLORS.white, fontFamily: 'Poppins-Bold' },
});

export default AppAlertHost;
