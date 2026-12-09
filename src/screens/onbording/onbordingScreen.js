import React, { useRef, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Animated,
    Dimensions,
    Image,
    Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from 'react-native-vector-icons/Ionicons';
import StatusBarColor from '../../components/StatusBarColor';
import { COLORS } from '../../utils/theme';
import { p } from '../../utils/Responsive';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Responsive scaling function
const scale = (size) => (SCREEN_WIDTH / 375) * size;

// Layout: yellow image area on top, white sheet below
const THEME_COLOR = COLORS.green;
const HEADER_HEIGHT = 64;
const IMAGE_AREA = SCREEN_HEIGHT * 0.4;
const IMAGE_CARD = Math.min(SCREEN_WIDTH * 0.68, IMAGE_AREA * 0.86);
const SHEET_TOP = HEADER_HEIGHT + IMAGE_AREA + 8;

const ONBOARDING_DATA = [
    {
        id: 1,
        title: 'Fresh Groceries',
        subtitle: '& Organic Food',
        description: 'Get affordable organic vegetables, fruits, and more directly from local farmers.',
        image: require('../../assets/vegiee1.png'),
        bgColor: '#F2F9F5',
    },
    {
        id: 2,
        title: 'Easy Ordering',
        subtitle: 'In Few Clicks',
        description: 'Browse through a wide variety of fresh items and place your order in seconds.',
        image: require('../../assets/ordering.png'),
        bgColor: '#FFF8F0',
    },
    {
        id: 3,
        title: 'Fast Delivery',
        subtitle: 'Right to Doorstep',
        description: 'Get your fresh organic groceries delivered safely to your home in record time.',
        image: require('../../assets/delivery.png'),
        bgColor: '#F0F7FF',
    },
    {
        id: 4,
        title: 'Support Farmers',
        subtitle: 'Grow Community',
        description: 'Your purchases directly support local farmers and encourage sustainable agriculture.',
        image: require('../../assets/farmers.png'),
        bgColor: '#FFFCF2',
    },
];

const OnboardingScreen = () => {
    const navigation = useNavigation();
    const scrollViewRef = useRef(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const scrollX = useRef(new Animated.Value(0)).current;
    const buttonScale = useRef(new Animated.Value(1)).current;

    const handleNext = () => {
        // Button press animation
        Animated.sequence([
            Animated.timing(buttonScale, { toValue: 0.95, duration: 100, useNativeDriver: true }),
            Animated.timing(buttonScale, { toValue: 1, duration: 100, useNativeDriver: true }),
        ]).start();

        if (currentIndex < ONBOARDING_DATA.length - 1) {
            const nextIndex = currentIndex + 1;
            scrollViewRef.current?.scrollTo({
                x: nextIndex * SCREEN_WIDTH,
                animated: true,
            });
            setCurrentIndex(nextIndex);
        } else {
            handleFinish();
        }
    };

    const handleSkip = () => {
        handleFinish();
    };

    const handleFinish = async () => {
        try {
            await AsyncStorage.setItem('@onboarding_completed', 'true');
            // Navigate directly to Dashboard (guest mode enabled)
            navigation.replace('App');
        } catch (error) {
            console.error('Error saving onboarding status:', error);
            // Navigate directly to Dashboard even on error
            navigation.replace('App');
        }
    };

    const handleScroll = (event) => {
        const offsetX = event.nativeEvent.contentOffset.x;
        const index = Math.round(offsetX / SCREEN_WIDTH);
        setCurrentIndex(index);
    };

    const renderPagination = () => {
        return (
            <View style={styles.paginationContainer}>
                {ONBOARDING_DATA.map((_, index) => {
                    const inputRange = [
                        (index - 1) * SCREEN_WIDTH,
                        index * SCREEN_WIDTH,
                        (index + 1) * SCREEN_WIDTH,
                    ];

                    const dotWidth = scrollX.interpolate({
                        inputRange,
                        outputRange: [8, 24, 8],
                        extrapolate: 'clamp',
                    });

                    const dotOpacity = scrollX.interpolate({
                        inputRange,
                        outputRange: [0.3, 1, 0.3],
                        extrapolate: 'clamp',
                    });

                    return (
                        <Animated.View
                            key={index}
                            style={[
                                styles.paginationDot,
                                {
                                    width: dotWidth,
                                    opacity: dotOpacity,
                                    backgroundColor: THEME_COLOR,
                                },
                            ]}
                        />
                    );
                })}
            </View>
        );
    };

    const renderOnboardingItem = (item, index) => {
        const inputRange = [
            (index - 1) * SCREEN_WIDTH,
            index * SCREEN_WIDTH,
            (index + 1) * SCREEN_WIDTH,
        ];

        // Parallax effect for image
        const imageTranslateY = scrollX.interpolate({
            inputRange,
            outputRange: [100, 0, 100],
            extrapolate: 'clamp',
        });

        const imageScale = scrollX.interpolate({
            inputRange,
            outputRange: [0.5, 1, 0.5],
            extrapolate: 'clamp',
        });

        // Text fade in/out
        const textOpacity = scrollX.interpolate({
            inputRange,
            outputRange: [0, 1, 0],
            extrapolate: 'clamp',
        });

        const textTranslateY = scrollX.interpolate({
            inputRange,
            outputRange: [50, 0, 50],
            extrapolate: 'clamp',
        });

        return (
            <View key={item.id} style={styles.slide}>
                {/* Image Section */}
                <View style={styles.imageContainer}>
                    <Animated.View
                        style={[
                            styles.imageCard,
                            { transform: [{ scale: imageScale }, { translateY: imageTranslateY }] },
                        ]}
                    >
                    <Image
                        source={item.image}
                        style={styles.image}
                        resizeMode="contain"
                    />
                    </Animated.View>
                </View>

                {/* Content Section */}
                <Animated.View
                    style={[
                        styles.textContainer,
                        {
                            opacity: textOpacity,
                            transform: [{ translateY: textTranslateY }]
                        }
                    ]}
                >
                    <Text style={styles.title}>{item.title}</Text>
                    <Text style={styles.subtitle}>{item.subtitle}</Text>
                    <Text style={styles.description}>{item.description}</Text>
                </Animated.View>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            <StatusBarColor color={COLORS.yellow} barStyle="dark-content" />

            {/* Static backgrounds: yellow top + white rounded sheet */}
            <View style={styles.yellowBg}>
                <View style={[styles.blob, styles.blobTop]} />
                <View style={[styles.blob, styles.blobLeft]} />
            </View>
            <View style={styles.sheetBg} />

            {/* Header - Logo & Skip */}
            <View style={styles.header}>
                <View style={styles.brandRow}>
                    <View style={styles.brandCard}>
                        <Image source={require('../../assets/logo_color.png')} style={styles.brandLogo} resizeMode="contain" />
                    </View>
                    <Image source={require('../../assets/name_logo.png')} style={styles.wordmark} resizeMode="contain" />
                </View>
                {currentIndex < ONBOARDING_DATA.length - 1 && (
                    <TouchableOpacity onPress={handleSkip} style={styles.skipButton} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                        <Text style={styles.skipText}>Skip</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Scrollable Content */}
            <Animated.ScrollView
                ref={scrollViewRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                    { useNativeDriver: false, listener: handleScroll }
                )}
                scrollEventThrottle={16}
                style={styles.scrollView}
            >
                {ONBOARDING_DATA.map((item, index) => renderOnboardingItem(item, index))}
            </Animated.ScrollView>

            {/* Footer - Pagination & Button */}
            <View style={styles.footer}>
                {renderPagination()}

                <Animated.View style={{ transform: [{ scale: buttonScale }], width: '100%' }}>
                    <TouchableOpacity style={styles.nextButton} onPress={handleNext} activeOpacity={0.85}>
                        <Text style={styles.nextButtonText}>
                            {currentIndex === ONBOARDING_DATA.length - 1 ? 'Get started' : 'Next'}
                        </Text>
                        <Ionicons
                            name={currentIndex === ONBOARDING_DATA.length - 1 ? 'checkmark-circle-outline' : 'arrow-forward'}
                            size={p(20)}
                            color={COLORS.white}
                        />
                    </TouchableOpacity>
                </Animated.View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.yellow },

    // Backgrounds
    yellowBg: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: SHEET_TOP + 40,
        backgroundColor: COLORS.yellow,
        overflow: 'hidden',
    },
    blob: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.25)' },
    blobTop: { width: 260, height: 260, top: -90, right: -90 },
    blobLeft: { width: 200, height: 200, top: IMAGE_AREA * 0.55, left: -90 },
    sheetBg: {
        position: 'absolute',
        top: SHEET_TOP,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: COLORS.white,
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
    },

    // Header
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        height: HEADER_HEIGHT,
        paddingHorizontal: p(20),
        zIndex: 10,
    },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: p(8) },
    brandCard: {
        width: p(38),
        height: p(38),
        borderRadius: p(12),
        backgroundColor: COLORS.white,
        alignItems: 'center',
        justifyContent: 'center',
    },
    brandLogo: { width: p(28), height: p(28) },
    wordmark: { width: p(120), height: p(30) },
    skipButton: {
        borderRadius: p(20),
        paddingHorizontal: p(18),
        paddingVertical: p(7),
        backgroundColor: 'rgba(255,255,255,0.85)',
    },
    skipText: { fontSize: p(13), fontFamily: 'Poppins-SemiBold', color: COLORS.text },

    // Slides
    scrollView: { flex: 1 },
    slide: { width: SCREEN_WIDTH, flex: 1, alignItems: 'center' },
    imageContainer: {
        width: SCREEN_WIDTH,
        height: IMAGE_AREA,
        justifyContent: 'center',
        alignItems: 'center',
    },
    imageCard: {
        width: IMAGE_CARD,
        height: IMAGE_CARD,
        borderRadius: 32,
        backgroundColor: COLORS.white,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.12,
        shadowRadius: 18,
        elevation: 8,
    },
    image: { width: IMAGE_CARD * 0.9, height: IMAGE_CARD * 0.9, borderRadius: 24 },
    textContainer: {
        paddingHorizontal: p(32),
        alignItems: 'center',
        marginTop: SHEET_TOP - HEADER_HEIGHT - IMAGE_AREA + p(30),
    },
    title: { fontSize: p(26), fontFamily: 'Poppins-Bold', color: COLORS.text, textAlign: 'center' },
    subtitle: { fontSize: p(16), fontFamily: 'Poppins-SemiBold', color: COLORS.green, textAlign: 'center', marginBottom: p(12) },
    description: {
        fontSize: p(14),
        lineHeight: p(22),
        color: COLORS.textMuted,
        textAlign: 'center',
        fontFamily: 'Poppins-Regular',
    },

    // Footer
    footer: {
        paddingHorizontal: p(24),
        paddingBottom: Platform.OS === 'ios' ? p(36) : p(28),
        paddingTop: p(10),
        alignItems: 'center',
        backgroundColor: COLORS.white,
    },
    paginationContainer: { flexDirection: 'row', marginBottom: p(22) },
    paginationDot: { height: 8, borderRadius: 4, marginHorizontal: 4 },
    nextButton: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: p(8),
        width: '100%',
        height: p(52),
        borderRadius: p(14),
        backgroundColor: COLORS.green,
    },
    nextButtonText: { fontSize: p(16), fontFamily: 'Poppins-Bold', color: COLORS.white },
});

export default OnboardingScreen;
