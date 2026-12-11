import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing, StatusBar, Platform } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useDispatch } from 'react-redux';
import { checkAuthStatus } from '../../redux/slices/authSlice';
import { COLORS } from '../../utils/theme';
import { setStatusBarSpacerColor, clearStatusBarSpacerColor } from '../../components/StatusBarSpacer';

const SPLASH_TOP_COLOR = '#D7F3E0';

const SplashScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();

  useEffect(() => {
    setStatusBarSpacerColor(SPLASH_TOP_COLOR);
    StatusBar.setBarStyle('dark-content');
    if (Platform.OS === 'android') {
      StatusBar.setBackgroundColor(SPLASH_TOP_COLOR);
    }
    return () => { clearStatusBarSpacerColor(SPLASH_TOP_COLOR); };
  }, []);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.5)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textFadeAnim = useRef(new Animated.Value(0)).current;
  const dotAnimations = useRef([
    new Animated.Value(0),
    new Animated.Value(0),
    new Animated.Value(0),
  ]).current;

  // Entrance animation
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease),
      }),
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 40,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 1200,
          delay: 300,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
      ]),
      Animated.timing(textFadeAnim, {
        toValue: 1,
        duration: 1000,
        delay: 800,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease),
      }),
    ]).start();

    // Loading dots animation
    const animateDots = () => {
      const dotAnimationsSequence = dotAnimations.map((dot, index) =>
        Animated.sequence([
          Animated.delay(index * 200),
          Animated.timing(dot, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
            easing: Easing.out(Easing.ease),
          }),
          Animated.timing(dot, {
            toValue: 0,
            duration: 600,
            useNativeDriver: true,
            easing: Easing.in(Easing.ease),
          }),
        ])
      );

      Animated.loop(Animated.parallel(dotAnimationsSequence)).start();
    };

    animateDots();
  }, []);

  // Navigate based on onboarding and auth status after splash
  useEffect(() => {
    let timer = null;

    const checkOnboardingAndNavigate = async () => {
      try {
        // Check if onboarding has been completed
        const onboardingCompleted = await AsyncStorage.getItem('@onboarding_completed');

        // If onboarding not completed, keep previous behavior
        if (onboardingCompleted !== 'true') {
          timer = setTimeout(() => {
            Animated.parallel([
              Animated.timing(fadeAnim, {
                toValue: 0,
                duration: 600,
                useNativeDriver: true,
                easing: Easing.in(Easing.ease),
              }),
              Animated.timing(logoOpacity, {
                toValue: 0,
                duration: 600,
                useNativeDriver: true,
                easing: Easing.in(Easing.ease),
              }),
            ]).start(() => {
              navigation.replace('Onboarding');
            });
          }, 2000);
          return;
        }

        // Onboarding is completed: check auth status to restore user session
        let authData = null;
        try {
          const resultAction = await dispatch(checkAuthStatus());
          // If fulfilled, payload will contain { user, token } or null
          authData = resultAction?.payload || null;
        } catch (e) {
          authData = null;
        }

        // Navigate after splash animation
        timer = setTimeout(() => {
          Animated.parallel([
            Animated.timing(fadeAnim, {
              toValue: 0,
              duration: 600,
              useNativeDriver: true,
              easing: Easing.in(Easing.ease),
            }),
            Animated.timing(logoOpacity, {
              toValue: 0,
              duration: 600,
              useNativeDriver: true,
              easing: Easing.in(Easing.ease),
            }),
          ]).start(() => {
            // If we have a valid authenticated user, route based on role
            const user = authData?.user;
            const roleId = user?.role_id;

            if (user && roleId) {
              const isUnverified =
                user?.email_verified === false ||
                (user?.email_verified !== true && user?.email_verified_at === null);

              if (isUnverified) {
                navigation.replace('EmailVerification');
              } else if (roleId === 2) {
                // Farmer
                navigation.replace('FarmerApp');
              } else if (roleId === 4) {
                // Delivery agent
                navigation.replace('DeliveryApp');
              } else {
                // Customer or any other supported role
                navigation.replace('App');
              }
            } else {
              // No stored user/token – go to guest customer app
              navigation.replace('App');
            }
          });
        }, 2000); // Splash duration
      } catch (error) {
        console.error('Error checking onboarding status:', error);
        // On error, default to onboarding
        timer = setTimeout(() => {
          Animated.parallel([
            Animated.timing(fadeAnim, {
              toValue: 0,
              duration: 600,
              useNativeDriver: true,
              easing: Easing.in(Easing.ease),
            }),
            Animated.timing(logoOpacity, {
              toValue: 0,
              duration: 600,
              useNativeDriver: true,
              easing: Easing.in(Easing.ease),
            }),
          ]).start(() => {
            navigation.replace('Onboarding');
          });
        }, 2000);
      }
    };

    checkOnboardingAndNavigate();

    // Cleanup function
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [fadeAnim, logoOpacity, navigation]);

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <LinearGradient
        colors={['#D7F3E0', '#EAF8EE', '#F7FCF9']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Soft decorative circles */}
      <View style={[styles.blob, styles.blobTop]} />
      <View style={[styles.blob, styles.blobBottom]} />

      <View style={styles.contentContainer}>
        <Animated.View
          style={[
            styles.logoContainer,
            {
              opacity: logoOpacity,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <View style={styles.logoOuterRing}>
            <View style={styles.logoCard}>
              <Animated.Image
                source={require('../../assets/logo_color.png')}
                style={styles.logo1}
                resizeMode="contain"
              />
            </View>
          </View>

          <View style={styles.brandTitleRow}>
            <View style={styles.brandBadge}>
              <Text style={styles.brandBadgeText}>K</Text>
            </View>
            <Text style={styles.brandTitle}>Kisan Cart</Text>
          </View>
        </Animated.View>

        <Animated.View style={[styles.textContainer, { opacity: textFadeAnim }]}>
          <View style={styles.eyebrowPill}>
            <Text style={styles.eyebrowText}>FRESH. FAST. LOCAL.</Text>
          </View>
          <Text style={styles.tagline}>Fresh Produce, Delivered Fresh</Text>
        </Animated.View>

        <Animated.View style={[styles.loadingContainer, { opacity: textFadeAnim }]}>
          <View style={styles.dotsContainer}>
            {dotAnimations.map((dotAnim, index) => (
              <Animated.View
                key={index}
                style={[
                  styles.loadingDot,
                  {
                    opacity: dotAnim,
                    transform: [
                      {
                        scale: dotAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.8, 1.2],
                        }),
                      },
                    ],
                  },
                ]}
              />
            ))}
          </View>
        </Animated.View>
      </View>

      <Animated.View style={[styles.footer, { opacity: textFadeAnim }]}>
        <Text style={styles.footerText}>From local farms to your door</Text>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: SPLASH_TOP_COLOR, overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(12, 131, 31, 0.06)' },
  blobTop: { width: 280, height: 280, top: -90, right: -90 },
  blobBottom: { width: 340, height: 340, bottom: -140, left: -120 },
  contentContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  logoContainer: { alignItems: 'center', justifyContent: 'center', marginBottom: 16, zIndex: 10 },
  logoOuterRing: {
    padding: 10,
    borderRadius: 42,
    backgroundColor: 'rgba(12, 131, 31, 0.08)',
  },
  logoCard: {
    width: 128,
    height: 128,
    borderRadius: 34,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.greenDark,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 8,
  },
  logo1: { width: 92, height: 92 },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 22,
  },
  brandBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  brandBadgeText: { color: COLORS.white, fontSize: 16, lineHeight: 20, fontFamily: 'Poppins-Bold' },
  brandTitle: {
    fontSize: 28,
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
    letterSpacing: 0.3,
  },
  textContainer: { alignItems: 'center', marginBottom: 34, zIndex: 10 },
  eyebrowPill: {
    backgroundColor: 'rgba(12, 131, 31, 0.1)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 8,
  },
  eyebrowText: {
    fontSize: 10,
    letterSpacing: 1.2,
    fontFamily: 'Poppins-Bold',
    color: COLORS.green,
  },
  tagline: {
    fontSize: 15,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.textMuted,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  loadingContainer: { alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  dotsContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  loadingDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.green,
    marginHorizontal: 5,
  },
  footer: { position: 'absolute', bottom: 40, left: 0, right: 0, alignItems: 'center' },
  footerText: { fontSize: 12, fontFamily: 'Poppins-SemiBold', color: COLORS.greenDark },
});

export default SplashScreen;
