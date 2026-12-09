import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useDispatch, useSelector } from 'react-redux';
import CustomerHeader from '../../../components/CustomerHeader';
import { SuccessModal, ErrorModal } from '../../../components';
import AdvertisementForm from './AdvertisementForm';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import { fontSizes } from '../../../utils/fonts';
import { 
  fetchAdvertisementById,
  updateAdvertisement,
  clearAdvertisementError, 
  clearAdvertisementSuccess,
  clearCurrentAdvertisement
} from '../../../redux/slices/advertisementSlice';

const EditAdvertisementScreen = ({ navigation, route }) => {
  const { advertisement } = route.params;
  const dispatch = useDispatch();
  const { currentAdvertisement, loading, updating, error, success, message } = useSelector((state) => state.advertisement);

  const [title, setTitle] = useState(advertisement?.title || '');
  const [advertisementMessage, setAdvertisementMessage] = useState(advertisement?.message || '');
  const [fromDate, setFromDate] = useState(advertisement?.from ? new Date(advertisement.from) : new Date());
  const [toDate, setToDate] = useState(advertisement?.to ? new Date(advertisement.to) : new Date());
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [showFromDatePicker, setShowFromDatePicker] = useState(false);
  const [showToDatePicker, setShowToDatePicker] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    // If we have advertisement data from navigation params, use it
    if (advertisement) {
      setTitle(advertisement.title || '');
      setAdvertisementMessage(advertisement.message || '');
      setFromDate(advertisement.from ? new Date(advertisement.from) : new Date());
      setToDate(advertisement.to ? new Date(advertisement.to) : new Date());
    } else {
      dispatch(fetchAdvertisementById(advertisement.id));
    }
  }, [advertisement, dispatch]);

  // Update form when currentAdvertisement changes
  useEffect(() => {
    if (currentAdvertisement) {
      setTitle(currentAdvertisement.title || '');
      setAdvertisementMessage(currentAdvertisement.message || '');
      setFromDate(currentAdvertisement.from ? new Date(currentAdvertisement.from) : new Date());
      setToDate(currentAdvertisement.to ? new Date(currentAdvertisement.to) : new Date());
    }
  }, [currentAdvertisement]);

  // Handle success/error states - Show modal for update
  useEffect(() => {
    if (success && message && message.includes('updated') && !showSuccessModal) {
      setShowSuccessModal(true);
      dispatch(clearAdvertisementSuccess());
    }
  }, [success, message, dispatch, showSuccessModal]);

  useEffect(() => {
    if (error) {
      setShowErrorModal(true);
      dispatch(clearAdvertisementError());
    }
  }, [error, dispatch]);

  const handleNotificationPress = () => {
    navigation.navigate('Notification');
  };

  const handleBackPress = () => {
    dispatch(clearCurrentAdvertisement());
    navigation.goBack();
  };

  const formatDateForAPI = (date) => {
    if (!date) return '';
    // Format: YYYY-MM-DD HH:mm (API expects space instead of T)
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  };

  const handleFromDateChange = (event, selectedDate) => {
    setShowFromDatePicker(false);
    if (selectedDate) {
      setFromDate(selectedDate);
    }
  };

  const handleToDateChange = (event, selectedDate) => {
    setShowToDatePicker(false);
    if (selectedDate) {
      setToDate(selectedDate);
    }
  };

  const validateForm = () => {
    if (!title.trim()) {
      setValidationError('Please enter a title for your advertisement.');
      setShowConfirmationModal(true);
      return false;
    }

    if (!advertisementMessage.trim()) {
      setValidationError('Please enter a message for your advertisement.');
      setShowConfirmationModal(true);
      return false;
    }

    if (!fromDate) {
      setValidationError('Please select a start date for your advertisement.');
      setShowConfirmationModal(true);
      return false;
    }

    if (!toDate) {
      setValidationError('Please select an end date for your advertisement.');
      setShowConfirmationModal(true);
      return false;
    }

    if (fromDate >= toDate) {
      setValidationError('End date must be after start date.');
      setShowConfirmationModal(true);
      return false;
    }

    return true;
  };

  const handleUpdateAdvertisement = () => {
    if (validateForm()) {
      const advertisementData = {
        title: title.trim(),
        message: advertisementMessage.trim(),
        from: formatDateForAPI(fromDate),
        to: formatDateForAPI(toDate),
      };
      dispatch(updateAdvertisement({ 
        advertisementId: advertisement.id, 
        advertisementData 
      }));
    }
  };


  if (loading) {
    return (
      <View style={styles.container}>
        <CustomerHeader
          title="Edit Advertisement"
          showBackButton={true}
          onBackPress={handleBackPress}
          showNotification={true}
          onNotificationPress={handleNotificationPress}
          navigation={navigation}
        />

        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.green} />
          <Text style={styles.loadingText}>Loading advertisement…</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Edit Advertisement"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
      />

      <AdvertisementForm
        title={title}
        onChangeTitle={setTitle}
        message={advertisementMessage}
        onChangeMessage={setAdvertisementMessage}
        fromDate={fromDate}
        toDate={toDate}
        onPickFrom={() => setShowFromDatePicker(true)}
        onPickTo={() => setShowToDatePicker(true)}
        submitting={updating}
        submitLabel="Save changes"
        submittingLabel="Saving…"
        submitIcon="checkmark-circle-outline"
        onSubmit={handleUpdateAdvertisement}
      />

      {/* Date Pickers */}
      {showFromDatePicker && (
        <DateTimePicker
          value={fromDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleFromDateChange}
          minimumDate={new Date()}
        />
      )}

      {showToDatePicker && (
        <DateTimePicker
          value={toDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleToDateChange}
          minimumDate={fromDate}
        />
      )}

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => {
          setShowSuccessModal(false);
          dispatch(clearCurrentAdvertisement());
          navigation.navigate('AdvertisementManagement');
        }}
        title="Changes saved"
        message={message || "Advertisement updated successfully"}
        buttonText="OK"
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Something went wrong"
        message={error || "Something went wrong. Please try again."}
        buttonText="OK"
        onButtonPress={() => setShowErrorModal(false)}
      />

      {/* Validation message */}
      <ErrorModal
        visible={showConfirmationModal}
        onClose={() => setShowConfirmationModal(false)}
        title="Check your details"
        message={validationError}
        buttonText="OK"
        onButtonPress={() => setShowConfirmationModal(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: p(12) },
  loadingText: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
});

export default EditAdvertisementScreen;
