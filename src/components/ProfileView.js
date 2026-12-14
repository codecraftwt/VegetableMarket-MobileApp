import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import Icon from 'react-native-vector-icons/FontAwesome';
import SkeletonLoader from './SkeletonLoader';
import { p } from '../utils/Responsive';
import { COLORS } from '../utils/theme';
import { fontSizes } from '../utils/fonts';

/**
 * Shared profile body (same layout as the farmer Profile screen):
 * centered avatar + camera, name, role, email, menu cards, centered Log out / Delete account.
 *
 * sections: [[{ icon (FontAwesome), title, subtitle, onPress }], ...]
 */
const MenuRow = ({ icon, title, subtitle, onPress, last }) => (
  <TouchableOpacity
    style={[styles.menuRow, !last && styles.menuRowBorder]}
    onPress={onPress}
    activeOpacity={0.7}
    disabled={!onPress}
  >
    <View style={styles.menuIcon}>
      <Icon name={icon} size={p(16)} color={COLORS.green} />
    </View>
    <View style={styles.menuContent}>
      <Text style={styles.menuTitle}>{title}</Text>
      {subtitle ? <Text style={styles.menuSubtitle} numberOfLines={1}>{subtitle}</Text> : null}
    </View>
    <Icon name="chevron-right" size={p(13)} color={COLORS.textLight} />
  </TouchableOpacity>
);

const ProfileView = ({
  loading,
  error,
  onRetry,
  name,
  email,
  roleName,
  imageUri,
  showCamera = true,
  isProcessingImage,
  onCameraPress,
  sections = [],
  showAccountActions = true,
  onLogout,
  onDelete,
  deleteLoading,
}) => {
  if (loading) {
    return (
      <View style={styles.content}>
        <View style={styles.skeletonProfileHeader}>
          <View style={styles.skeletonAvatarContainer}>
            <SkeletonLoader type="category" width={p(100)} height={p(100)} borderRadius={p(50)} />
            <View style={styles.skeletonCameraIcon}>
              <SkeletonLoader type="category" width={p(40)} height={p(40)} borderRadius={p(20)} />
            </View>
          </View>
          <SkeletonLoader type="text" width="60%" height={p(24)} style={styles.skeletonUserName} />
          <SkeletonLoader type="text" width="40%" height={p(16)} style={styles.skeletonUserEmail} />
        </View>
        <View style={styles.skeletonSection}>
          <SkeletonLoader type="text" width="40%" height={p(20)} style={styles.skeletonSectionTitle} />
          {[1, 2, 3, 4].map((item) => (
            <View key={item} style={styles.skeletonActionItem}>
              <SkeletonLoader type="category" width={p(40)} height={p(40)} borderRadius={p(20)} />
              <View style={styles.skeletonActionContent}>
                <SkeletonLoader type="text" width="70%" height={p(16)} style={styles.skeletonActionTitle} />
                <SkeletonLoader type="text" width="50%" height={p(12)} style={styles.skeletonActionSubtitle} />
              </View>
              <SkeletonLoader type="category" width={p(16)} height={p(16)} borderRadius={p(8)} />
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Icon name="exclamation-triangle" size={50} color={COLORS.red} />
        <Text style={styles.errorText}>Failed to load profile</Text>
        <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.profileHeader}>
        <View style={styles.avatarContainer}>
          <TouchableOpacity style={styles.avatar} onPress={showCamera ? onCameraPress : undefined} disabled={!showCamera}>
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={styles.profileImage} />
            ) : (
              <Icon name="user" size={40} color={COLORS.green} />
            )}
          </TouchableOpacity>
          {showCamera && (
            <TouchableOpacity
              style={[styles.cameraIconOverlay, isProcessingImage && styles.cameraIconDisabled]}
              onPress={onCameraPress}
              disabled={isProcessingImage}
            >
              {isProcessingImage ? (
                <SkeletonLoader type="category" width={16} height={16} borderRadius={8} />
              ) : (
                <Icon name="camera" size={16} color="#fff" />
              )}
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.userName}>{name}</Text>
        {roleName ? <Text style={styles.roleText}>{roleName}</Text> : null}
        {email ? <Text style={styles.userEmail}>{email}</Text> : null}
      </View>

      {/* Menu cards */}
      {sections.map((rows, i) => (
        <View key={i} style={styles.menuCard}>
          {rows.map((row, j) => (
            <MenuRow key={row.title} {...row} last={j === rows.length - 1} />
          ))}
        </View>
      ))}

      {/* Centered Log out / Delete account */}
      {showAccountActions && (
        <View style={styles.menuCard}>
          <TouchableOpacity style={[styles.centerRow, onDelete && styles.menuRowBorder]} onPress={onLogout} activeOpacity={0.7}>
            <Icon name="sign-out" size={p(16)} color={COLORS.red} />
            <Text style={styles.centerRowText}>Log out</Text>
          </TouchableOpacity>
          {/* Shown only when the screen passes onDelete (customers delete from Edit Profile) */}
          {onDelete && (
            <TouchableOpacity style={styles.centerRow} onPress={onDelete} disabled={deleteLoading} activeOpacity={0.7}>
              {deleteLoading ? (
                <SkeletonLoader type="category" width={16} height={16} borderRadius={8} />
              ) : (
                <Icon name="trash" size={p(16)} color={COLORS.red} />
              )}
              <Text style={styles.centerRowText}>{deleteLoading ? 'Deleting account…' : 'Delete account'}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <Text style={styles.footerNote}>Kisan Cart • Made for fresh living</Text>
    </ScrollView>
  );
};

// Same values as FarmerProfileScreen styles
const styles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: p(14) },
  profileHeader: { alignItems: 'center', paddingVertical: p(24) },
  avatarContainer: { alignItems: 'center', marginBottom: p(12) },
  avatar: {
    width: p(80),
    height: p(80),
    borderRadius: p(40),
    borderWidth: 3,
    borderColor: COLORS.green,
    backgroundColor: '#f0f8f0',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  profileImage: { width: '100%', height: '100%', borderRadius: p(40) },
  cameraIconOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.green,
    borderRadius: p(16),
    width: p(32),
    height: p(32),
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  cameraIconDisabled: { backgroundColor: '#95a5a6', opacity: 0.7 },
  userName: { fontSize: fontSizes.lg, color: '#1a1a1a', marginBottom: p(4), fontFamily: 'Poppins-Bold' },
  roleText: {
    fontSize: p(13),
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.green,
    textAlign: 'center',
    marginTop: p(2),
  },
  userEmail: { fontSize: fontSizes.sm, color: '#666', fontFamily: 'Poppins-Regular' },

  menuCard: {
    backgroundColor: COLORS.white,
    borderRadius: p(14),
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: p(14),
    overflow: 'hidden',
  },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: p(12), paddingVertical: p(12) },
  menuRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  menuIcon: {
    width: p(36),
    height: p(36),
    borderRadius: p(18),
    backgroundColor: COLORS.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: p(12),
  },
  menuContent: { flex: 1 },
  menuTitle: { fontSize: p(13), color: COLORS.text, fontFamily: 'Poppins-SemiBold' },
  menuSubtitle: { fontSize: p(11), color: COLORS.textMuted, fontFamily: 'Poppins-Regular' },
  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: p(8),
    paddingVertical: p(15),
  },
  centerRowText: { fontSize: p(14), fontFamily: 'Poppins-Bold', color: COLORS.red },
  footerNote: {
    textAlign: 'center',
    fontSize: p(11),
    color: COLORS.textLight,
    fontFamily: 'Poppins-Regular',
    marginTop: p(6),
    marginBottom: p(28),
  },

  // Skeleton
  skeletonProfileHeader: { alignItems: 'center', paddingVertical: p(24) },
  skeletonAvatarContainer: { alignItems: 'center', marginBottom: p(12), position: 'relative' },
  skeletonCameraIcon: { position: 'absolute', bottom: 0, right: 0, borderWidth: 2, borderColor: '#fff' },
  skeletonUserName: { marginBottom: p(4) },
  skeletonUserEmail: { marginTop: p(4) },
  skeletonSection: {
    backgroundColor: '#fff',
    borderRadius: p(8),
    padding: p(16),
    marginBottom: p(16),
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skeletonSectionTitle: { marginBottom: p(16) },
  skeletonActionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: p(12),
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  skeletonActionContent: { flex: 1, marginLeft: p(12) },
  skeletonActionTitle: { marginBottom: p(2) },
  skeletonActionSubtitle: { marginTop: p(2) },

  // Error
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg, padding: p(16) },
  errorText: {
    marginTop: p(8),
    fontSize: fontSizes.sm,
    color: COLORS.red,
    fontFamily: 'Poppins-Regular',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: p(16),
    backgroundColor: COLORS.green,
    paddingVertical: p(8),
    paddingHorizontal: p(16),
    borderRadius: p(8),
  },
  retryButtonText: { color: '#fff', fontSize: fontSizes.sm, fontFamily: 'Poppins-SemiBold' },
});

export default ProfileView;
