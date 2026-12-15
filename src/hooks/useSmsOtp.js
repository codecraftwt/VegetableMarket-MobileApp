import { useEffect, useRef } from 'react';
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';

const { SmsOtp } = NativeModules;

/**
 * Android: listens for the OTP SMS (SMS User Consent API) and calls onCode with the digits.
 * Restarts whenever `listenKey` changes (e.g. the challenge from otp/send, so resends work).
 * Pass a falsy listenKey to stop. iOS relies on textContentType="oneTimeCode" instead.
 */
export default function useSmsOtp(listenKey, onCode, length = 6) {
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  useEffect(() => {
    if (Platform.OS !== 'android' || !SmsOtp || !listenKey) return undefined;
    const sub = DeviceEventEmitter.addListener('SmsOtpReceived', message => {
      const match = String(message).match(new RegExp(`\\b(\\d{${length}})\\b`));
      if (match) onCodeRef.current(match[1]);
    });
    SmsOtp.start();
    return () => {
      sub.remove();
      SmsOtp.stop();
    };
  }, [listenKey, length]);
}
