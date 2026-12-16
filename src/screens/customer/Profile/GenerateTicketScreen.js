import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Platform,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import CustomerHeader from '../../../components/CustomerHeader';
import { CustomModal, SuccessModal, ErrorModal } from '../../../components';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { createSupportTicket, clearSupportTicketError, clearSupportTicketSuccess } from '../../../redux/slices/supportTicketSlice';
import { requestCameraPermissionAndroid, requestStoragePermissionAndroid } from '../../../utils/permissions';
import { fetchMyOrders } from '../../../redux/slices/ordersSlice';
import { Modal } from 'react-native';
import { showAlert } from '../../../components/AppAlert';

// Same topics as the website's "What is it about?"
const TOPICS = [
  'Problem with an order',
  'Delivery',
  'Payment or refund',
  'Quality of produce',
  'My account',
  'Something else',
];
const MESSAGE_MAX = 255;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

// "#135 · 14 Dec · ₹180"
const orderLabel = order => {
  const date = order.created_at
    ? new Date(order.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
    : null;
  const amount = Number(order.final_amount ?? order.total_amount);
  return [`#${order.order_id ?? order.id}`, date, Number.isFinite(amount) ? `₹${Number.isInteger(amount) ? amount : amount.toFixed(2)}` : null]
    .filter(Boolean)
    .join(' · ');
};

const GenerateTicketScreen = ({ navigation, route }) => {
  const dispatch = useDispatch();
  const { creating, success,  error } = useSelector((state) => state.supportTicket);

  // "What is it about?" topic + optional order; sent to the API as the ticket subject
  const [topic, setTopic] = useState(TOPICS[0]);
  // Opened from an order's "Need help with this order?" → that order is preselected
  const [orderId, setOrderId] = useState(route?.params?.orderId ?? null);
  const [picker, setPicker] = useState(null); // 'topic' | 'order' | null
  const { orders = [] } = useSelector(state => state.orders);

  useEffect(() => {
    dispatch(fetchMyOrders());
  }, [dispatch]);

  // Newest orders first
  const orderOptions = useMemo(
    () => [...orders].sort((a, b) => (b.order_id ?? b.id) - (a.order_id ?? a.id)),
    [orders],
  );
  const selectedOrder = orderOptions.find(o => (o.order_id ?? o.id) === orderId) || null;
  const [message, setMessage] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);

  const handleNotificationPress = () => {
    console.log('Generate Ticket notification pressed');
  };

  const handleBackPress = () => {
    navigation.goBack();
  };


  const tryAlternativeGallery = async () => {
    try {
      const alternativeOptions = {
        mediaType: 'photo',
        quality: 0.7,
        includeBase64: false,
        selectionLimit: 1,
        maxWidth: 600,
        maxHeight: 600,
        presentationStyle: 'pageSheet',
        includeExtra: false,
        storageOptions: { skipBackup: true, path: 'images' },
      };

      const response = await launchImageLibrary(alternativeOptions);
      if (response.didCancel) return;
      if (response.errorCode) {
        setShowErrorModal(true);
        return;
      }
      if (response.assets && response.assets.length > 0) {
        const asset = response.assets[0];
        if (asset.uri) {
          setAttachment({
            uri: asset.uri,
            type: asset.type || 'image/jpeg',
            name: asset.fileName || `attachment_${Date.now()}.jpg`,
          });
        }
      }
    } catch (error) {
      console.error('Alternative gallery error:', error);
      setShowErrorModal(true);
    }
  };


  const openCamera = async () => {
    try {
      if (Platform.OS === 'android') {
        const hasCameraPermission = await requestCameraPermissionAndroid();
        if (!hasCameraPermission) {
          showAlert('Permission required', 'Camera permission is required to take photos.');
          return;
        }
      }

      const options = {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        saveToPhotos: false,
        cameraType: 'back',
        maxWidth: 1000,
        maxHeight: 1000,
        presentationStyle: 'fullScreen',
        includeExtra: false,
      };

      const response = await launchCamera(options);
      if (response.didCancel) return;
      if (response.errorCode) {
        showAlert('Error', response.errorMessage || 'Failed to capture image');
        return;
      }
      if (response.assets && response.assets.length > 0) {
        const asset = response.assets[0];
        if (asset.uri) {
          setAttachment({
            uri: asset.uri,
            type: asset.type || 'image/jpeg',
            name: asset.fileName || `attachment_${Date.now()}.jpg`,
          });
        }
      }
    } catch (error) {
      console.error('Camera error:', error);
      showAlert('Error', 'Failed to capture image');
    }
  };

  const openGallery = async () => {
    try {
      if (Platform.OS === 'android') {
        const hasStoragePermission = await requestStoragePermissionAndroid({ useMediaImages: true });
        if (!hasStoragePermission) {
          showAlert('Permission required', 'Please grant photo access permission.');
          return;
        }
      }

      const options = {
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        selectionLimit: 1,
        maxWidth: 1000,
        maxHeight: 1000,
        presentationStyle: 'fullScreen',
        includeExtra: false,
      };

      const response = await launchImageLibrary(options);
      if (response.didCancel) return;

      if (response.errorCode) {
        if (response.errorMessage?.includes('No Activity found to handle Intent')) {
          await tryAlternativeGallery();
          return;
        }
        showAlert('Error', response.errorMessage || 'Failed to pick image');
        return;
      }

      if (response.assets && response.assets[0]) {
        const asset = response.assets[0];
        setAttachment({
          uri: asset.uri,
          type: asset.type || 'image/jpeg',
          name: asset.fileName || `attachment_${Date.now()}.jpg`,
        });
      } else {
        showAlert('Error', 'No image selected. Please try again.');
      }
    } catch (error) {
      console.error('ImagePicker error:', error);
      showAlert('Error', 'Failed to pick image');
    }
  };

  const handleChooseImagePress = () => {
    setShowPhotoModal(true);
  };

  const handleModalClose = () => {
    setShowPhotoModal(false);
  };

  const handleCameraOption = async () => {
    setShowPhotoModal(false);
    await openCamera();
  };

  const handleGalleryOption = async () => {
    setShowPhotoModal(false);
    await openGallery();
  };

  const removeAttachment = () => {
    setAttachment(null);
  };

  const handleSubmit = () => {
    if (!message.trim()) {
      showAlert('Error', 'Please tell us what happened');
      return;
    }

    const size = attachment?.fileSize ?? attachment?.size;
    if (size && size > MAX_FILE_BYTES) {
      showAlert('File too large', 'Please choose a photo up to 5 MB.');
      return;
    }

    // POST /support-ticket { subject, message, attachment }:
    // subject = topic, plus the order when one is chosen (e.g. "Problem with an order · Order #135")
    const ticketData = {
      subject: selectedOrder ? `${topic} · Order #${selectedOrder.order_id ?? selectedOrder.id}` : topic,
      message: message.trim(),
      attachment: attachment,
    };

    dispatch(createSupportTicket(ticketData));
  };

  // Handle success/error states
  React.useEffect(() => {
    if (success && message) {
      setShowSuccessModal(true);
      dispatch(clearSupportTicketSuccess());
    }
  }, [success, message, dispatch]);

  React.useEffect(() => {
    if (error) {
      setShowErrorModal(true);
      dispatch(clearSupportTicketError());
    }
  }, [error, dispatch]);

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    // Reset form
    setTopic(TOPICS[0]);
    setOrderId(null);
    setMessage('');
    setAttachment(null);
    // Navigate back to help center
    navigation.navigate('HelpCenter');
  };

  const handleErrorModalClose = () => {
    setShowErrorModal(false);
  };

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Generate New Ticket"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
        backgroundColor={COLORS.customerHeader}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header Section */}
        {/* <View style={styles.headerSection}>
          <View style={styles.headerIcon}>
            <Icon name="plus-circle" size={40} color="#019a34" />
          </View>
          <Text style={styles.headerTitle}>Create Support Ticket</Text>
          <Text style={styles.headerSubtitle}>
            Describe your issue and we'll get back to you as soon as possible.
          </Text>
        </View> */}

        {/* Form Section */}
        <View style={styles.formSection}>
          {/* What is it about? */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>What is it about? *</Text>
            <TouchableOpacity style={styles.selectBox} onPress={() => setPicker('topic')} activeOpacity={0.7}>
              <Text style={styles.selectText}>{topic}</Text>
              <Icon name="chevron-down" size={12} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Order (optional) */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Order</Text>
            <TouchableOpacity style={styles.selectBox} onPress={() => setPicker('order')} activeOpacity={0.7}>
              <Text style={styles.selectText}>{selectedOrder ? orderLabel(selectedOrder) : 'Not about an order'}</Text>
              <Icon name="chevron-down" size={12} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Tell us what happened */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Tell us what happened *</Text>
            <TextInput
              style={[styles.textInput, styles.messageInput]}
              placeholder="For example: one bag of tomatoes was missing."
              placeholderTextColor={COLORS.textLight}
              value={message}
              onChangeText={setMessage}
              maxLength={MESSAGE_MAX}
              multiline={true}
              numberOfLines={6}
              textAlignVertical="top"
            />
            <Text style={styles.characterCount}>{message.length} / {MESSAGE_MAX}</Text>
          </View>

          {/* Attachment Section */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Photo (optional)</Text>
            <Text style={styles.inputSubLabel}>
              A photo helps with damaged or wrong items. Up to 5 MB.
            </Text>
            
            {attachment ? (
              <View style={styles.attachmentPreview}>
                <Image source={{ uri: attachment.uri }} style={styles.attachmentImage} />
                <View style={styles.attachmentInfo}>
                  <Text style={styles.attachmentName} numberOfLines={1}>
                    {attachment.name}
                  </Text>
                  <TouchableOpacity onPress={removeAttachment} style={styles.removeButton}>
                    <Icon name="times-circle" size={20} color="#F44336" />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity style={styles.attachmentButton} onPress={handleChooseImagePress}>
                <Icon name="camera" size={24} color={COLORS.green} />
                <Text style={styles.attachmentButtonText}>Choose photo</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitButton, creating && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={creating}
          >
            {creating ? (
              <View style={styles.loadingContainer}>
                <Text style={styles.submitButtonText}>Creating Ticket...</Text>
              </View>
            ) : (
              <Text style={styles.submitButtonText}>Create Support Ticket</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Help Text */}
        <View style={styles.helpSection}>
          <View style={styles.helpItem}>
            <Icon name="info-circle" size={16} color={COLORS.green} />
            <Text style={styles.helpText}>
              We typically respond to support tickets within 24 hours
            </Text>
          </View>
          <View style={styles.helpItem}>
            <Icon name="clock-o" size={16} color={COLORS.green} />
            <Text style={styles.helpText}>
              Business hours: Monday-Friday 9 AM - 9 PM
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Success Modal */}
      {/* Options list for "What is it about?" / "Order" */}
      <Modal visible={!!picker} transparent animationType="fade" onRequestClose={() => setPicker(null)}>
        <TouchableOpacity style={styles.pickerBackdrop} activeOpacity={1} onPress={() => setPicker(null)}>
          <View style={styles.pickerSheet}>
            <Text style={styles.pickerTitle}>{picker === 'order' ? 'Order' : 'What is it about?'}</Text>
            <ScrollView style={styles.pickerList}>
              {(picker === 'order'
                ? [{ key: null, label: 'Not about an order' }, ...orderOptions.map(o => ({ key: o.order_id ?? o.id, label: orderLabel(o) }))]
                : TOPICS.map(t => ({ key: t, label: t }))
              ).map(opt => {
                const selected = picker === 'order' ? opt.key === orderId : opt.key === topic;
                return (
                  <TouchableOpacity
                    key={String(opt.key)}
                    style={[styles.pickerOption, selected && styles.pickerOptionSelected]}
                    onPress={() => {
                      if (picker === 'order') setOrderId(opt.key);
                      else setTopic(opt.key);
                      setPicker(null);
                    }}
                  >
                    <Text style={[styles.pickerOptionText, selected && styles.pickerOptionTextSelected]}>{opt.label}</Text>
                    {selected && <Icon name="check" size={14} color={COLORS.green} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      <SuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        title="Ticket Created Successfully!"
        message={message || "Your support ticket has been created and we'll get back to you soon."}
        buttonText="OK"
        onButtonPress={handleSuccessModalClose}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={handleErrorModalClose}
        title="Error"
        message={error || "Failed to create support ticket. Please try again."}
        buttonText="OK"
        onButtonPress={handleErrorModalClose}
      />

      {/* Choose Photo Modal */}
      <CustomModal
        visible={showPhotoModal}
        onClose={handleModalClose}
        onCameraPress={handleCameraOption}
        onGalleryPress={handleGalleryOption}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    flex: 1,
    paddingHorizontal: p(14),
  },

  // Header Section
  headerSection: {
    alignItems: 'center',
    paddingVertical: p(24),
    backgroundColor: '#fff',
    borderRadius: p(12),
    marginVertical: p(16),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  headerIcon: {
    width: p(80),
    height: p(80),
    borderRadius: p(40),
    backgroundColor: '#f0f8f0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: p(16),
  },
  headerTitle: {
    fontSize: fontSizes.lg,
    color: '#1a1a1a',
    marginBottom: p(8),
    fontFamily: 'Poppins-Bold',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: fontSizes.sm,
    color: '#666',
    fontFamily: 'Poppins-Regular',
    textAlign: 'center',
    lineHeight: p(20),
    paddingHorizontal: p(16),
  },

  // Form Section
  formSection: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginVertical: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inputGroup: {
    marginBottom: p(16),
  },
  inputLabel: {
    fontSize: fontSizes.sm,
    color: COLORS.text,
    marginBottom: p(6),
    fontFamily: 'Poppins-SemiBold',
  },
  inputSubLabel: {
    fontSize: fontSizes.xs,
    color: COLORS.textMuted,
    marginBottom: p(8),
    fontFamily: 'Poppins-Regular',
  },
  textInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(10),
    paddingHorizontal: p(12),
    paddingVertical: p(11),
    fontSize: fontSizes.sm,
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    backgroundColor: COLORS.bg,
  },
  messageInput: {
    height: p(120),
    textAlignVertical: 'top',
  },
  characterCount: {
    fontSize: fontSizes.xs,
    color: '#999',
    textAlign: 'right',
    marginTop: p(4),
    fontFamily: 'Poppins-Regular',
  },

  // Attachment Section
  attachmentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.green,
    borderStyle: 'dashed',
    borderRadius: p(12),
    paddingVertical: p(16),
    paddingHorizontal: p(20),
    backgroundColor: COLORS.greenLight,
  },
  attachmentButtonText: {
    fontSize: fontSizes.sm,
    color: COLORS.green,
    marginLeft: p(8),
    fontFamily: 'Poppins-SemiBold',
  },
  attachmentPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: p(8),
    padding: p(12),
    backgroundColor: '#fafafa',
  },
  attachmentImage: {
    width: p(50),
    height: p(50),
    borderRadius: p(4),
    marginRight: p(12),
  },
  attachmentInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  attachmentName: {
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    fontFamily: 'Poppins-Regular',
    flex: 1,
  },
  removeButton: {
    padding: p(4),
  },

  // Submit Button
  submitButton: {
    backgroundColor: COLORS.green,
    borderRadius: p(10),
    paddingVertical: p(14),
    alignItems: 'center',
    marginTop: p(8),
  },
  submitButtonDisabled: {
    backgroundColor: COLORS.textLight,
  },
  submitButtonText: {
    fontSize: p(14),
    color: COLORS.white,
    fontFamily: 'Poppins-Bold',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Help Section
  helpSection: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  helpItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: p(8),
  },
  helpText: {
    fontSize: fontSizes.xs,
    color: '#666',
    marginLeft: p(8),
    fontFamily: 'Poppins-Regular',
    flex: 1,
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(10),
    paddingHorizontal: p(12),
    paddingVertical: p(12),
    backgroundColor: COLORS.white,
  },
  selectText: { flex: 1, fontSize: fontSizes.sm, fontFamily: 'Poppins-Regular', color: COLORS.text, marginRight: p(8) },
  pickerBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  pickerSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: p(18),
    borderTopRightRadius: p(18),
    paddingTop: p(16),
    paddingBottom: p(28),
    maxHeight: '70%',
  },
  pickerTitle: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text, paddingHorizontal: p(18), marginBottom: p(8) },
  pickerList: { paddingHorizontal: p(10) },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: p(10),
    paddingVertical: p(13),
    borderRadius: p(10),
  },
  pickerOptionSelected: { backgroundColor: COLORS.greenLight },
  pickerOptionText: { fontSize: p(14), fontFamily: 'Poppins-Regular', color: COLORS.text },
  pickerOptionTextSelected: { fontFamily: 'Poppins-SemiBold', color: COLORS.green },
});

export default GenerateTicketScreen;
