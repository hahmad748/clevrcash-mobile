import React, {useEffect, useRef} from 'react';
import {View, Text, Image, ActivityIndicator, ImageBackground, StatusBar, StyleSheet} from 'react-native';
import {useNavigation, useFocusEffect} from '@react-navigation/native';
import {useAuth} from '../../contexts/AuthContext';
import {useBrand} from '../../contexts/BrandContext';
import {getBrandOverlayColor, getBrandColor} from '../../utils/colorUtils';
import {styles as baseStyles} from './styles';

export function SplashScreen() {
  const navigation = useNavigation();
  const {isAuthenticated, loading: authLoading} = useAuth();
  const {loading: brandLoading, loadBrand, brand} = useBrand();
  const hasNavigatedRef = useRef(false);
  const previousAuthStateRef = useRef<boolean | null>(null);
  const navigationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const primaryColor = getBrandColor(brand?.primary_color);
  const overlayColor = getBrandOverlayColor(brand?.primary_color, 0.7);
  
  // Dynamic styles with brand colors
  const dynamicStyles = StyleSheet.create({
    overlay: {
      ...baseStyles.overlay,
      backgroundColor: overlayColor,
    },
  });

  useEffect(() => {
    loadBrand();
  }, [loadBrand]);

  // Reset navigation flag when screen is focused (e.g., after logout)
  useFocusEffect(
    React.useCallback(() => {
      // Reset hasNavigatedRef when screen is focused, but only if auth state changed
      if (previousAuthStateRef.current !== null && previousAuthStateRef.current !== isAuthenticated) {
        hasNavigatedRef.current = false;
      }
      previousAuthStateRef.current = isAuthenticated;
    }, [isAuthenticated])
  );

  useEffect(() => {
    // Navigate when loading is complete and we haven't navigated yet
    // Also navigate if auth state changed (e.g., after logout)
    if (!authLoading && !brandLoading) {
      const authStateChanged = previousAuthStateRef.current !== null && previousAuthStateRef.current !== isAuthenticated;
      if (!hasNavigatedRef.current || authStateChanged) {
        hasNavigatedRef.current = true;
        previousAuthStateRef.current = isAuthenticated;
        
        // Small delay for smooth transition
        if (navigationTimeoutRef.current) {
          clearTimeout(navigationTimeoutRef.current);
          navigationTimeoutRef.current = null;
        }

        navigationTimeoutRef.current = setTimeout(() => {
          try {
            const state = navigation.getState();
            const availableRoutes = state?.routeNames ?? [];

            if (isAuthenticated) {
              if (!availableRoutes.includes('Main')) {
                hasNavigatedRef.current = false;
                return;
              }
              console.log('navigating to Main from Splash');
              navigation.reset({
                index: 0,
                routes: [{name: 'Main' as never}],
              });
            } else {
              if (!availableRoutes.includes('Auth')) {
                hasNavigatedRef.current = false;
                return;
              }
              console.log('navigating to Auth from Splash 2');
              navigation.reset({
                index: 0,
                routes: [{name: 'Auth' as never, params: {
                  screen: 'Welcome',
                } as never}],
              });
            }
          } catch (error) {
            console.error('Navigation error in SplashScreen:', error);
          } finally {
            navigationTimeoutRef.current = null;
          }
        }, 2000);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, brandLoading, isAuthenticated]);

  useEffect(() => {
    return () => {
      if (navigationTimeoutRef.current) {
        clearTimeout(navigationTimeoutRef.current);
      }
    };
  }, []);


  // Don't render anything until both auth and brand are loaded to prevent flickering
  if (authLoading || brandLoading) {
    // Show a minimal loading state while checking
    return (
      <View style={[baseStyles.container, {backgroundColor: primaryColor}]}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  // Check if user is signed in and has brand assets
  const hasBrandAssets = isAuthenticated && brand && (brand.primary_color || brand.logo_url || brand.splash_url);

  // Try to load background image, fallback to solid color
  let backgroundSource;
  try {
    backgroundSource = require('../../assets/images/welcome-background.png');
  } catch {
    try {
      backgroundSource = require('../../assets/images/splash.jpg');
    } catch {
      backgroundSource = null;
    }
  }

  // If user is signed in and has brand assets, show brand-specific splash edge to edge
  if (hasBrandAssets && brand.splash_url) {
    return (
      <View style={baseStyles.container}>
        <StatusBar barStyle="light-content" translucent={true} />
        <ImageBackground
          source={{uri: brand.splash_url}}
          style={baseStyles.fullScreenSplash}
          resizeMode="cover">
          {/* Optional: Add loading indicator overlay if needed */}
          <View style={baseStyles.splashOverlay}>
            <ActivityIndicator size="large" color="#FFFFFF" />
          </View>
        </ImageBackground>
      </View>
    );
  }

  // If user is signed in but no splash_url, show primary color with logo
  if (hasBrandAssets && !brand.splash_url) {
    return (
      <View style={[baseStyles.container, {backgroundColor: primaryColor}]}>
        <StatusBar barStyle="light-content" />
        <View style={baseStyles.fullScreenContent}>
          {brand.logo_url ? (
            <Image source={{uri: brand.logo_url}} style={baseStyles.brandLogo} resizeMode="contain" />
          ) : (
            <Text style={baseStyles.brandLogoText}>{brand.display_name || 'ClevrCash'}</Text>
          )}
          <ActivityIndicator size="large" color="#FFFFFF" style={baseStyles.loader} />
          <Text style={baseStyles.footer}>Powered by devsfort</Text>
        </View>
      </View>
    );
  }

  // If not authenticated or no brand assets, show welcome background without buttons
  return (
    <View style={baseStyles.container}>
      <StatusBar barStyle="light-content" />
      {/* Background Image with Overlay - Same as Welcome */}
      {backgroundSource ? (
        <ImageBackground
          source={backgroundSource}
          style={baseStyles.backgroundImage}
          resizeMode="cover">
          <View style={dynamicStyles.overlay} />
        </ImageBackground>
      ) : (
        <View style={[baseStyles.backgroundImage, baseStyles.fallbackBackground]}>
          <View style={dynamicStyles.overlay} />
        </View>
      )}

      {/* Content - Logo and Loading Only */}
      <View style={baseStyles.content}>
        <View style={baseStyles.logoSection}>
          {brand?.logo_url ? (
            <Image source={{uri: brand.logo_url}} style={baseStyles.logo} resizeMode="contain" />
          ) : (
            <View style={baseStyles.logoContainer}>
              <Image
                source={require('../../assets/images/icon.png')}
                style={baseStyles.logo}
                resizeMode="contain"
              />
              <Text style={baseStyles.logoText}>{brand?.display_name || 'CLEVRCASH'}</Text>
            </View>
          )}
          <Text style={baseStyles.tagline}>Split Bills Like a Boss.</Text>
          <Text style={baseStyles.tagline}>No More Awkward Maths.</Text>
        </View>

        {/* Loading Indicator */}
        <View style={baseStyles.loadingSection}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      </View>
    </View>
  );
}
