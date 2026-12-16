import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import CustomerHeader from '../../components/CustomerHeader';
import { SuccessModal, ErrorModal, ConfirmationModal } from '../../components';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { p } from '../../utils/Responsive';
import { COLORS } from '../../utils/theme';
import { fontSizes } from '../../utils/fonts';
import { useSelector, useDispatch } from 'react-redux';
import { 
  fetchWalletDetails, 
  submitWithdrawalRequest, 
  clearSubmitError, 
  clearSubmitSuccess,
  selectWalletData,
  selectWalletLoading,
  selectSubmitLoading,
  selectSubmitError,
  selectSubmitSuccess
} from '../../redux/slices/walletSlice';
import SkeletonLoader from '../../components/SkeletonLoader';
import { showAlert } from '../../components/AppAlert';

// Defined outside the screen so TextInputs inside keep focus between renders
const Field = ({ label, children }) => (
  <View style={styles.inputGroup}>
    <Text style={styles.inputLabel}>
      {label}
      <Text style={styles.required}> *</Text>
    </Text>
    {children}
  </View>
);

const WithdrawalFormScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const walletData = useSelector(selectWalletData);
  const loading = useSelector(selectWalletLoading);
  const submitLoading = useSelector(selectSubmitLoading);
  const submitError = useSelector(selectSubmitError);
  const submitSuccess = useSelector(selectSubmitSuccess);

  // Form states
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [accountType, setAccountType] = useState('bank_account');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [vpa, setVpa] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [useNewAccount, setUseNewAccount] = useState(true);

  // Modal states
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    dispatch(fetchWalletDetails());
  }, [dispatch]);

  useEffect(() => {
    if (submitSuccess) {
      setSuccessMessage('Your withdrawal request has been submitted. You can track it in Wallet.');
      setShowSuccessModal(true);
      dispatch(clearSubmitSuccess());
      // Reset form
      setWithdrawalAmount('');
      setAccountHolderName('');
      setVpa('');
      setAccountNumber('');
      setIfsc('');
      setSelectedAccountId('');
      setUseNewAccount(true);
    }
  }, [submitSuccess, dispatch]);

  useEffect(() => {
    if (submitError) {
      setErrorMessage(submitError);
      setShowErrorModal(true);
      dispatch(clearSubmitError());
    }
  }, [submitError, dispatch]);

  const handleRefresh = () => {
    dispatch(fetchWalletDetails());
  };

  const handleAccountTypeChange = (type) => {
    setAccountType(type);
    setSelectedAccountId('');
    setUseNewAccount(true);
  };

  const handleExistingAccountSelect = (account) => {
    setSelectedAccountId(account.id);
    setUseNewAccount(false);
    setAccountHolderName(account.name || '');
    setVpa(account.vpa || '');
    setAccountNumber(account.account_number || '');
    setIfsc(account.ifsc || '');
  };

  const handleNewAccountToggle = () => {
    setUseNewAccount(!useNewAccount);
    setSelectedAccountId('');
    if (!useNewAccount) {
      setAccountHolderName('');
      setVpa('');
      setAccountNumber('');
      setIfsc('');
    }
  };

  const calculateConvenienceFee = (amount) => {
    return Math.round(amount * 0.05); // 5% convenience fee
  };

  const calculateFinalAmount = (amount) => {
    const fee = calculateConvenienceFee(amount);
    return amount - fee;
  };

  const validateForm = () => {
    if (!withdrawalAmount || parseFloat(withdrawalAmount) <= 0) {
      showAlert('Error', 'Please enter a valid withdrawal amount');
      return false;
    }

    if (parseFloat(withdrawalAmount) > walletData.availableBalance) {
      showAlert('Error', 'Withdrawal amount cannot exceed available balance');
      return false;
    }

    if (useNewAccount) {
      if (!accountHolderName.trim()) {
        showAlert('Error', 'Please enter account holder name');
        return false;
      }

      if (accountType === 'vpa') {
        if (!vpa.trim()) {
          showAlert('Error', 'Please enter VPA address');
          return false;
        }
      } else {
        if (!accountNumber.trim()) {
          showAlert('Error', 'Please enter account number');
          return false;
        }
        if (!ifsc.trim()) {
          showAlert('Error', 'Please enter IFSC code');
          return false;
        }
      }
    } else {
      // For existing account, we need to have selected an account
      if (!selectedAccountId) {
        showAlert('Error', 'Please select an existing account');
        return false;
      }
    }

    return true;
  };

  const handleSubmit = () => {
    if (!validateForm()) return;

    const amount = parseFloat(withdrawalAmount);
    const convenienceFee = calculateConvenienceFee(amount);
    const finalAmount = calculateFinalAmount(amount);

    setSuccessMessage(
      `₹${amount} − ₹${convenienceFee} fee\nYou will receive ₹${finalAmount} via ` +
      `${accountType === 'vpa' ? 'UPI' : 'bank account'}` +
      `${useNewAccount ? ' (new account)' : ''}.`
    );
    setShowConfirmationModal(true);
  };

  const handleConfirmSubmit = async () => {
    setShowConfirmationModal(false);

    const requestData = {
      withdrawal_amount: parseFloat(withdrawalAmount),
      account_type: accountType,
    };

    if (useNewAccount) {
      // For new account, include name and account details
      requestData.name = accountHolderName;
      if (accountType === 'vpa') {
        requestData.vpa = vpa;
      } else {
        requestData.account_number = accountNumber;
        requestData.ifsc = ifsc;
      }
    } else {
      // For existing account, only include the existing_fund_account_id
      requestData.existing_fund_account_id = selectedAccountId;
    }
    try {
      await dispatch(submitWithdrawalRequest(requestData)).unwrap();
    } catch (error) {
      console.error('Withdrawal submission error:', error);
    }
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    navigation.goBack();
  };

  const handleErrorModalClose = () => {
    setShowErrorModal(false);
  };

  const formatAmount = (value) =>
    (parseFloat(value) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

  const amountNum = parseFloat(withdrawalAmount) || 0;
  const available = parseFloat(walletData.availableBalance) || 0;
  const overBalance = amountNum > available;
  const savedAccounts = (walletData.previousFundAccounts || []).filter(
    (account) => (account.account_type === 'vpa' ? 'vpa' : 'bank_account') === accountType,
  );

  const chooseNewAccount = () => {
    if (!useNewAccount) handleNewAccountToggle();
  };

  const renderAmountCard = () => (
    <View style={styles.card}>
      <View style={styles.amountHeader}>
        <Text style={styles.cardTitle}>Amount</Text>
        {loading && !available ? (
          <SkeletonLoader width={p(110)} height={p(14)} borderRadius={p(4)} />
        ) : (
          <Text style={styles.balanceText}>
            Available <Text style={styles.balanceStrong}>₹{formatAmount(available)}</Text>
          </Text>
        )}
      </View>

      <View style={[styles.amountBox, overBalance && styles.amountBoxError]}>
        <Text style={styles.rupee}>₹</Text>
        <TextInput
          style={styles.amountInput}
          placeholder="0"
          value={withdrawalAmount}
          onChangeText={(text) => setWithdrawalAmount(text.replace(/[^0-9.]/g, ''))}
          keyboardType="numeric"
          placeholderTextColor={COLORS.textLight}
        />
        <TouchableOpacity
          style={styles.maxChip}
          onPress={() => setWithdrawalAmount(String(available))}
          disabled={!available}
          activeOpacity={0.8}
        >
          <Text style={styles.maxChipText}>Withdraw all</Text>
        </TouchableOpacity>
      </View>
      {overBalance ? (
        <Text style={styles.errorHint}>Amount is more than your available balance</Text>
      ) : (
        <Text style={styles.hint}>A 5% convenience fee is deducted from the amount</Text>
      )}
    </View>
  );

  const renderAccountCard = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Send to</Text>

      <View style={styles.segment}>
        {[
          { key: 'vpa', label: 'UPI', icon: 'phone-portrait-outline' },
          { key: 'bank_account', label: 'Bank account', icon: 'business-outline' },
        ].map((opt) => {
          const active = accountType === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[styles.segmentItem, active && styles.segmentItemActive]}
              onPress={() => handleAccountTypeChange(opt.key)}
              activeOpacity={0.8}
            >
              <Ionicons name={opt.icon} size={p(16)} color={active ? COLORS.green : COLORS.textMuted} />
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{opt.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {savedAccounts.length > 0 && (
        <View style={styles.savedList}>
          <Text style={styles.subLabel}>Saved accounts</Text>
          {savedAccounts.map((account) => {
            const selected = !useNewAccount && selectedAccountId === account.id;
            return (
              <TouchableOpacity
                key={account.id}
                style={[styles.optionCard, selected && styles.optionCardActive]}
                onPress={() => handleExistingAccountSelect(account)}
                activeOpacity={0.8}
              >
                <View style={styles.optionIcon}>
                  <Ionicons
                    name={account.account_type === 'vpa' ? 'phone-portrait-outline' : 'business-outline'}
                    size={p(17)}
                    color={COLORS.text}
                  />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.optionTitle} numberOfLines={1}>
                    {account.name || (account.account_type === 'vpa' ? 'UPI ID' : 'Bank account')}
                  </Text>
                  <Text style={styles.optionSub} numberOfLines={1}>
                    {account.account_type === 'vpa' ? account.vpa : `${account.account_number} • ${account.ifsc}`}
                  </Text>
                </View>
                <View style={[styles.radio, selected && styles.radioActive]}>
                  {selected && <View style={styles.radioDot} />}
                </View>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            style={[styles.optionCard, useNewAccount && styles.optionCardActive]}
            onPress={chooseNewAccount}
            activeOpacity={0.8}
          >
            <View style={[styles.optionIcon, { backgroundColor: COLORS.greenLight }]}>
              <Ionicons name="add" size={p(18)} color={COLORS.green} />
            </View>
            <Text style={[styles.optionTitle, styles.flex1]}>Add new account</Text>
            <View style={[styles.radio, useNewAccount && styles.radioActive]}>
              {useNewAccount && <View style={styles.radioDot} />}
            </View>
          </TouchableOpacity>
        </View>
      )}

      {useNewAccount && (
        <View style={styles.newAccountFields}>
          <Field label="Account holder name">
            <TextInput
              style={styles.textInput}
              placeholder="As per bank records"
              value={accountHolderName}
              onChangeText={setAccountHolderName}
              placeholderTextColor={COLORS.textLight}
            />
          </Field>

          {accountType === 'vpa' ? (
            <Field label="UPI ID">
              <TextInput
                style={styles.textInput}
                placeholder="e.g. name@upi"
                value={vpa}
                onChangeText={setVpa}
                autoCapitalize="none"
                placeholderTextColor={COLORS.textLight}
              />
            </Field>
          ) : (
            <>
              <Field label="Account number">
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter account number"
                  value={accountNumber}
                  onChangeText={setAccountNumber}
                  keyboardType="numeric"
                  placeholderTextColor={COLORS.textLight}
                />
              </Field>
              <Field label="IFSC code">
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. SBIN0001234"
                  value={ifsc}
                  onChangeText={setIfsc}
                  autoCapitalize="characters"
                  placeholderTextColor={COLORS.textLight}
                />
              </Field>
            </>
          )}
        </View>
      )}
    </View>
  );

  const renderSummary = () =>
    amountNum > 0 ? (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Summary</Text>
        <View style={styles.feeRow}>
          <Text style={styles.feeLabel}>Withdrawal amount</Text>
          <Text style={styles.feeValue}>₹{formatAmount(amountNum)}</Text>
        </View>
        <View style={styles.feeRow}>
          <Text style={styles.feeLabel}>Convenience fee (5%)</Text>
          <Text style={[styles.feeValue, { color: COLORS.red }]}>− ₹{formatAmount(calculateConvenienceFee(amountNum))}</Text>
        </View>
        <View style={styles.receiveRow}>
          <Text style={styles.receiveLabel}>You will receive</Text>
          <Text style={styles.receiveValue}>₹{formatAmount(calculateFinalAmount(amountNum))}</Text>
        </View>
      </View>
    ) : null;

  return (
    <View style={styles.container}>
      <CustomerHeader title="Withdraw" onBackPress={() => navigation.goBack()} showBackButton={true} />

      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={false} onRefresh={handleRefresh} colors={[COLORS.green]} />}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {renderAmountCard()}
          {renderAccountCard()}
          {renderSummary()}
        </ScrollView>

        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.submitButton, (submitLoading || overBalance) && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={submitLoading}
            activeOpacity={0.85}
          >
            {submitLoading ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="arrow-down-circle-outline" size={p(19)} color={COLORS.white} />
            )}
            <Text style={styles.submitButtonText}>
              {submitLoading
                ? 'Submitting…'
                : amountNum > 0
                  ? `Withdraw ₹${formatAmount(amountNum)}`
                  : 'Request withdrawal'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Modals */}
      <ConfirmationModal
        visible={showConfirmationModal}
        onClose={() => setShowConfirmationModal(false)}
        onConfirm={handleConfirmSubmit}
        title="Confirm withdrawal"
        message={successMessage}
        confirmText="Submit"
        cancelText="Cancel"
        icon="bank-transfer-out"
      />

      <SuccessModal
        visible={showSuccessModal}
        onClose={handleSuccessModalClose}
        title="Request submitted"
        message={successMessage}
        buttonText="Done"
        onButtonPress={handleSuccessModalClose}
      />

      <ErrorModal
        visible={showErrorModal}
        onClose={handleErrorModalClose}
        title="Withdrawal failed"
        message={errorMessage}
        buttonText="OK"
        onButtonPress={handleErrorModalClose}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  flex1: { flex: 1 },
  content: { padding: p(14), paddingBottom: p(24), gap: p(14) },

  card: {
    backgroundColor: COLORS.white,
    borderRadius: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: p(16),
  },
  cardTitle: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.text },

  // Amount
  amountHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: p(12) },
  balanceText: { fontSize: p(12), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  balanceStrong: { fontFamily: 'Poppins-Bold', color: COLORS.green },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: p(14),
    backgroundColor: '#FAFAFA',
    paddingHorizontal: p(14),
    height: p(64),
  },
  amountBoxError: { borderColor: COLORS.red, backgroundColor: '#FFF7F8' },
  rupee: { fontSize: p(26), fontFamily: 'Poppins-Bold', color: COLORS.text, marginRight: p(6) },
  amountInput: {
    flex: 1,
    fontSize: p(26),
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
    paddingVertical: 0,
  },
  maxChip: {
    backgroundColor: COLORS.greenLight,
    borderRadius: p(20),
    paddingHorizontal: p(12),
    paddingVertical: p(6),
  },
  maxChipText: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  hint: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted, marginTop: p(8) },
  errorHint: { fontSize: p(11), fontFamily: 'Poppins-SemiBold', color: COLORS.red, marginTop: p(8) },

  // Account type
  segment: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: p(12),
    padding: p(4),
    marginTop: p(12),
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(6),
    paddingVertical: p(10),
    borderRadius: p(9),
  },
  segmentItemActive: {
    backgroundColor: COLORS.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  segmentTextActive: { color: COLORS.green },

  // Saved accounts
  savedList: { marginTop: p(16), gap: p(8) },
  subLabel: { fontSize: p(12), fontFamily: 'Poppins-SemiBold', color: COLORS.textMuted },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: p(12),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    padding: p(12),
  },
  optionCardActive: { borderColor: COLORS.green, backgroundColor: '#F7FFF8' },
  optionIcon: {
    width: p(36),
    height: p(36),
    borderRadius: p(10),
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTitle: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  optionSub: { fontSize: p(11), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  radio: {
    width: p(20),
    height: p(20),
    borderRadius: p(10),
    borderWidth: 2,
    borderColor: '#CFCFCF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: COLORS.green },
  radioDot: { width: p(10), height: p(10), borderRadius: p(5), backgroundColor: COLORS.green },

  // New account fields
  newAccountFields: { marginTop: p(16) },
  inputGroup: { marginBottom: p(14) },
  inputLabel: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text, marginBottom: p(6) },
  required: { color: COLORS.red },
  textInput: {
    height: p(48),
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: p(12),
    backgroundColor: '#FAFAFA',
    paddingHorizontal: p(12),
    fontSize: p(14),
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
  },

  // Summary
  feeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: p(10) },
  feeLabel: { fontSize: p(13), fontFamily: 'Poppins-Regular', color: COLORS.textMuted },
  feeValue: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },
  receiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: p(12),
    padding: p(12),
    borderRadius: p(12),
    backgroundColor: COLORS.greenLight,
  },
  receiveLabel: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.green },
  receiveValue: { fontSize: p(18), fontFamily: 'Poppins-Bold', color: COLORS.green },

  // Bottom bar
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
  submitButtonDisabled: { backgroundColor: '#8BC49A' },
  submitButtonText: { fontSize: p(15), fontFamily: 'Poppins-Bold', color: COLORS.white },
});

export default WithdrawalFormScreen;
