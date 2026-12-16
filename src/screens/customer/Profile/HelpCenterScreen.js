import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
} from 'react-native';
import CustomerHeader from '../../../components/CustomerHeader';
import { SuccessModal, ErrorModal } from '../../../components';
import Icon from 'react-native-vector-icons/FontAwesome';
import { p } from '../../../utils/Responsive';
import { COLORS } from '../../../utils/theme';
import GradientBox from '../../../components/GradientBox';
import { fontSizes } from '../../../utils/fonts';
import { showAlert } from '../../../components/AppAlert';

const HelpCenterScreen = ({ navigation }) => {
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleNotificationPress = () => {
    console.log('Help Center notification pressed');
  };

  const handleBackPress = () => {
    navigation.goBack();
  };

  const handleCallSupport = () => {
    const phoneNumber = '+919665784568';
    const phoneUrl = `tel:${phoneNumber}`;
    
    Linking.canOpenURL(phoneUrl)
      .then((supported) => {
        if (supported) {
          return Linking.openURL(phoneUrl);
        } else {
          showAlert('Error', 'Phone dialer not available on this device');
        }
      })
      .catch((err) => {
        console.error('Error opening phone dialer:', err);
        showAlert('Error', 'Failed to open phone dialer');
      });
  };

  const handleEmailSupport = () => {
    const email = 'sales@kisancart.in'; // same address shown on the Email Support row
    const subject = 'Support Request - KisanCart App';
    const body = 'Hi,\n\nI need help with:\n\n';
    const emailUrl = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    
    Linking.canOpenURL(emailUrl)
      .then((supported) => {
        if (supported) {
          return Linking.openURL(emailUrl);
        } else {
          showAlert('Error', 'Email client not available on this device');
        }
      })
      .catch((err) => {
        console.error('Error opening email client:', err);
        showAlert('Error', 'Failed to open email client');
      });
  };

  const handleGenerateTicket = () => {
    navigation.navigate('GenerateTicket');
  };

  const handleViewTickets = () => {
    navigation.navigate('ViewTickets');
  };

  const ContactMethod = ({ icon, title, subtitle, onPress, color = '#019a34' }) => (
    <TouchableOpacity style={styles.contactMethod} onPress={onPress}>
      <View style={[styles.contactIcon, { backgroundColor: color + '20' }]}>
        <Icon name={icon} size={24} color={color} />
      </View>
      <View style={styles.contactContent}>
        <Text style={styles.contactTitle}>{title}</Text>
        <Text style={styles.contactSubtitle}>{subtitle}</Text>
      </View>
      <Icon name="chevron-right" size={16} color="#999" />
    </TouchableOpacity>
  );

  const HelpSection = ({ title, children }) => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );

  const HelpItem = ({ icon, title, subtitle, onPress, color = '#019a34' }) => (
    <TouchableOpacity style={styles.helpItem} onPress={onPress}>
      <View style={[styles.helpIcon, { backgroundColor: color + '20' }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <View style={styles.helpContent}>
        <Text style={styles.helpTitle}>{title}</Text>
        <Text style={styles.helpSubtitle}>{subtitle}</Text>
      </View>
      <Icon name="chevron-right" size={16} color="#999" />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <CustomerHeader
        title="Help Center"
        showBackButton={true}
        onBackPress={handleBackPress}
        showNotification={true}
        onNotificationPress={handleNotificationPress}
        navigation={navigation}
        backgroundColor={COLORS.customerHeader}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Welcome banner */}
        <GradientBox
          colors={['#0F9D2B', COLORS.greenDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.welcomeSection}
        >
          <View style={styles.welcomeBlob} />
          <View style={styles.welcomeTextCol}>
            <Text style={styles.welcomeEyebrow}>HELP & SUPPORT</Text>
            <Text style={styles.welcomeTitle}>How can we help you?</Text>
            <Text style={styles.welcomeSubtitle}>
              Questions about an order, payment or delivery? We're here for you.
            </Text>
            <TouchableOpacity style={styles.welcomeButton} onPress={handleGenerateTicket} activeOpacity={0.85}>
              <Icon name="pencil-square-o" size={13} color={COLORS.greenDark} />
              <Text style={styles.welcomeButtonText}>Raise a request</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.welcomeIcon}>
            <Icon name="life-ring" size={34} color={COLORS.white} />
          </View>
        </GradientBox>

        {/* Contact Methods */}
        <HelpSection title="Contact Support">
          <ContactMethod
            icon="phone"
            title="Call Support"
            subtitle="+91 96657 84568 (9 AM - 9 PM)"
            onPress={handleCallSupport}
            color="#019a34"
          />
          <ContactMethod
            icon="envelope"
            title="Email Support"
            subtitle="sales@kisancart.in"
            onPress={handleEmailSupport}
            color="#2196F3"
          />
        </HelpSection>

        {/* Help & Support */}
        <HelpSection title="Help & Support">
          <HelpItem
            icon="plus-circle"
            title="Generate New Ticket"
            subtitle="Create a new support ticket"
            onPress={handleGenerateTicket}
            color="#019a34"
          />
          <HelpItem
            icon="list-alt"
            title="View All Tickets"
            subtitle="Check status of your tickets"
            onPress={handleViewTickets}
            color="#2196F3"
          />
        </HelpSection>
      </ScrollView>

      {/* Success Modal */}
      <SuccessModal
        visible={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Coming Soon!"
        message={successMessage}
        buttonText="OK"
        onButtonPress={() => setShowSuccessModal(false)}
      />

      {/* Error Modal */}
      <ErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error"
        message={errorMessage}
        buttonText="OK"
        onButtonPress={() => setShowErrorModal(false)}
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

  // Welcome Section
  welcomeSection: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: p(16),
    padding: p(16),
    marginVertical: p(14),
    overflow: 'hidden',
  },
  welcomeBlob: {
    position: 'absolute',
    width: p(160),
    height: p(160),
    borderRadius: p(80),
    right: -p(40),
    top: -p(50),
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  welcomeTextCol: { flex: 1, paddingRight: p(10) },
  welcomeEyebrow: { fontSize: p(10), letterSpacing: 1, fontFamily: 'Poppins-Bold', color: '#CFF5D6' },
  welcomeTitle: {
    fontSize: p(18),
    lineHeight: p(24),
    color: COLORS.white,
    fontFamily: 'Poppins-Bold',
    marginTop: p(2),
  },
  welcomeSubtitle: {
    fontSize: p(12),
    lineHeight: p(17),
    color: '#E6F7E9',
    fontFamily: 'Poppins-Regular',
    marginTop: p(4),
  },
  welcomeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: p(6),
    backgroundColor: COLORS.white,
    borderRadius: p(18),
    paddingHorizontal: p(12),
    paddingVertical: p(7),
    marginTop: p(12),
  },
  welcomeButtonText: { fontSize: p(12), fontFamily: 'Poppins-Bold', color: COLORS.greenDark },
  welcomeIcon: {
    width: p(64),
    height: p(64),
    borderRadius: p(32),
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Sections
  section: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    padding: p(14),
    marginBottom: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: {
    fontSize: p(15),
    color: COLORS.text,
    marginBottom: p(12),
    fontFamily: 'Poppins-Bold',
  },

  // Contact Methods
  contactMethod: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: p(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  contactIcon: {
    width: p(48),
    height: p(48),
    borderRadius: p(24),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: p(12),
  },
  contactContent: {
    flex: 1,
  },
  contactTitle: {
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    marginBottom: p(2),
    fontFamily: 'Poppins-SemiBold',
  },
  contactSubtitle: {
    fontSize: fontSizes.xs,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },

  // Help Items
  helpItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: p(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  helpIcon: {
    width: p(40),
    height: p(40),
    borderRadius: p(20),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: p(12),
  },
  helpContent: {
    flex: 1,
  },
  helpTitle: {
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    marginBottom: p(2),
    fontFamily: 'Poppins-SemiBold',
  },
  helpSubtitle: {
    fontSize: fontSizes.xs,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },

  // Info Items
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: p(8),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  infoLabel: {
    fontSize: fontSizes.sm,
    color: '#666',
    fontFamily: 'Poppins-Regular',
  },
  infoValue: {
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    fontFamily: 'Poppins-SemiBold',
  },

  // Business Hours
  businessHours: {
    paddingVertical: p(8),
  },
  hoursItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: p(8),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  hoursDay: {
    fontSize: fontSizes.sm,
    color: '#1a1a1a',
    fontFamily: 'Poppins-SemiBold',
  },
  hoursTime: {
    fontSize: fontSizes.sm,
    color: COLORS.green,
    fontFamily: 'Poppins-Regular',
  },
});

export default HelpCenterScreen;
