import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ImageBackground,
  Image,
  StatusBar,
  ScrollView,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {MaterialIcons} from '@react-native-vector-icons/material-icons';
import {useAuth} from '../../../contexts/AuthContext';
import {useTheme} from '../../../contexts/ThemeContext';
import {useBrand} from '../../../contexts/BrandContext';
import {getBrandOverlayColor, getBrandColor} from '../../../utils/colorUtils';
import {showError, showSuccess} from '../../../utils/flashMessage';
import {styles as baseStyles} from './styles';
import {StyleSheet} from 'react-native';
import { apiClient } from '../../../services/apiClient';
import {socialLoginService} from '../../../services/socialLogin';
import {AuthProcessingOverlay} from '../../../components/auth/AuthProcessingOverlay';
import {authHandler} from '../../../services/authHandler';

export function RegisterScreen() {
  const navigation = useNavigation();
  const {register, socialLogin} = useAuth();
  const {colors} = useTheme();
  const {brand, loadBrand} = useBrand();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);
  const [enabledProviders, setEnabledProviders] = useState<string[]>([]);
  const [socialLoading, setSocialLoading] = useState<string | null>(null);
  const [checkingProviders, setCheckingProviders] = useState(true);

  const primaryColor = getBrandColor(brand?.primary_color);
  const overlayColor = getBrandOverlayColor(brand?.primary_color, 0.7);
  
  // Dynamic styles with brand colors
  const dynamicStyles = StyleSheet.create({
    overlay: {
      ...baseStyles.overlay,
      backgroundColor: overlayColor,
    },
  });

  // Check enabled social providers on mount
  useEffect(() => {
    checkEnabledProviders();
  }, []);

  const checkEnabledProviders = async () => {
    setCheckingProviders(true);
    try {
      const response = await apiClient.getEnabledSocialProviders();
      const providers = Array.isArray(response.providers) ? response.providers : [];
      
      // Filter to only valid provider strings and normalize to lowercase
      const validProviders = providers
        .filter(p => typeof p === 'string' && p.length > 0)
        .map(p => p.toLowerCase().trim());
      
      console.log('[Register] Enabled social providers:', {
        raw: providers,
        filtered: validProviders,
        hasGoogle: validProviders.includes('google'),
        hasApple: validProviders.includes('apple'),
      });
      
      // Only set providers that are explicitly in the array
      setEnabledProviders(validProviders);
    } catch (error) {
      console.error('[Register] Failed to check enabled providers:', error);
      // Don't show any providers if we can't check (security: only show if explicitly enabled)
      setEnabledProviders([]);
    } finally {
      setCheckingProviders(false);
    }
  };

  const isAuthBusy = loading || socialLoading !== null;

  const getProcessingMessage = () => {
    if (socialLoading === 'google') {
      return 'Signing in with Google...';
    }
    if (socialLoading === 'apple') {
      return 'Signing in with Apple...';
    }
    if (loading) {
      return 'Creating your account...';
    }
    return 'Please wait...';
  };

  const handleRegister = async () => {
    if (isAuthBusy) {
      return;
    }
    if (!name.trim() || !email.trim() || !password.trim() || !passwordConfirmation.trim()) {
      showError('Error', 'Please fill in all fields');
      return;
    }

    if (password !== passwordConfirmation) {
      showError('Error', 'Passwords do not match');
      return;
    }

    if (password.length < 8) {
      showError('Error', 'Password must be at least 8 characters');
      return;
    }

    setLoading(true);
    authHandler.setLoginInProgress(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        password_confirmation: passwordConfirmation,
        default_currency: 'USD',
        language: 'en',
      });
      try {
        await loadBrand({silent: true});
      } catch {
        // Brand refresh is best-effort after registration
      }
    } catch (error: any) {
      showError('Registration Failed', error.message || 'Failed to create account');
    } finally {
      authHandler.setLoginInProgress(false);
      setLoading(false);
    }
  };

  const completeSocialSignIn = async (
    provider: 'google' | 'apple',
    signIn: () => Promise<Awaited<ReturnType<typeof socialLoginService.signInWithGoogle>>>,
  ) => {
    if (isAuthBusy) {
      return;
    }

    setSocialLoading(provider);
    authHandler.setLoginInProgress(true);

    try {
      const result = await signIn();
      if (!result) {
        return;
      }

      await socialLogin(result);
      try {
        await loadBrand({silent: true});
      } catch {
        // Brand refresh is best-effort after sign-in
      }
    } catch (error: any) {
      const label = provider === 'google' ? 'Google' : 'Apple';
      showError(`${label} Sign-In Failed`, error.message || `Unable to sign in with ${label}`);
    } finally {
      authHandler.setLoginInProgress(false);
      setSocialLoading(null);
    }
  };

  const handleGoogleLogin = () =>
    completeSocialSignIn('google', () => socialLoginService.signInWithGoogle());

  const handleAppleLogin = () =>
    completeSocialSignIn('apple', () => socialLoginService.signInWithApple());

  // Try to load background image, fallback to solid color
  let backgroundSource;
  try {
    backgroundSource = require('../../../assets/images/welcome-background.png');
  } catch {
    try {
      backgroundSource = require('../../../assets/images/splash.jpg');
    } catch {
      backgroundSource = null;
    }
  }

  return (
    <View style={baseStyles.container}>
      <AuthProcessingOverlay visible={isAuthBusy} message={getProcessingMessage()} />
      <StatusBar barStyle="light-content" />
      {/* Background Image with Overlay */}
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

      <KeyboardAvoidingView
        style={baseStyles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={baseStyles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          scrollEnabled={!isAuthBusy}>
          {/* Logo Section */}
          <View style={baseStyles.logoSection}>
            {brand?.logo_url ? (
              <Image source={{uri: brand.logo_url}} style={baseStyles.logo} resizeMode="contain" />
            ) : (
              <View style={baseStyles.logoContainer}>
                <Image
                  source={require('../../../assets/images/icon.png')}
                  style={baseStyles.logo}
                  resizeMode="contain"
                />
                <Text style={baseStyles.logoText}>{brand?.display_name || 'CLEVRCASH'}</Text>
              </View>
            )}
            <Text style={baseStyles.welcomeText}>Create Account</Text>
          </View>

          {/* Form Card */}
          <View style={baseStyles.formCard}>
            <View style={baseStyles.form}>
              {/* Name Input */}
              <View style={baseStyles.inputContainer}>
                <View style={baseStyles.inputLabelContainer}>
                  <MaterialIcons name="person" size={20} color="#666666" style={baseStyles.inputIcon} />
                  <Text style={baseStyles.label}>Full Name</Text>
                </View>
                <TextInput
                  style={baseStyles.input}
                  placeholder="Enter your name"
                  placeholderTextColor="#999999"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  editable={!isAuthBusy}
                />
              </View>

              {/* Email Input */}
              <View style={baseStyles.inputContainer}>
                <View style={baseStyles.inputLabelContainer}>
                  <MaterialIcons name="email" size={20} color="#666666" style={baseStyles.inputIcon} />
                  <Text style={baseStyles.label}>Email</Text>
                </View>
                <TextInput
                  style={baseStyles.input}
                  placeholder="Enter your email"
                  placeholderTextColor="#999999"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  editable={!isAuthBusy}
                />
              </View>

              {/* Password Input */}
              <View style={baseStyles.inputContainer}>
                <View style={baseStyles.inputLabelContainer}>
                  <MaterialIcons name="lock" size={20} color="#666666" style={baseStyles.inputIcon} />
                  <Text style={baseStyles.label}>Password</Text>
                </View>
                <View style={baseStyles.passwordWrapper}>
                  <TextInput
                    style={baseStyles.passwordInput}
                    placeholder="Enter your password"
                    placeholderTextColor="#999999"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoComplete="password"
                    editable={!isAuthBusy}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={baseStyles.eyeButton}
                    disabled={isAuthBusy}>
                    <MaterialIcons
                      name={showPassword ? 'visibility' : 'visibility-off'}
                      size={22}
                      color="#666666"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Confirm Password Input */}
              <View style={baseStyles.inputContainer}>
                <View style={baseStyles.inputLabelContainer}>
                  <MaterialIcons name="lock-outline" size={20} color="#666666" style={baseStyles.inputIcon} />
                  <Text style={baseStyles.label}>Confirm Password</Text>
                </View>
                <View style={baseStyles.passwordWrapper}>
                  <TextInput
                    style={baseStyles.passwordInput}
                    placeholder="Confirm your password"
                    placeholderTextColor="#999999"
                    value={passwordConfirmation}
                    onChangeText={setPasswordConfirmation}
                    secureTextEntry={!showPasswordConfirmation}
                    autoCapitalize="none"
                    autoComplete="password"
                    editable={!isAuthBusy}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPasswordConfirmation(!showPasswordConfirmation)}
                    style={baseStyles.eyeButton}
                    disabled={isAuthBusy}>
                    <MaterialIcons
                      name={showPasswordConfirmation ? 'visibility' : 'visibility-off'}
                      size={22}
                      color="#666666"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Sign Up Button */}
              <TouchableOpacity
                style={[baseStyles.primaryButton, {backgroundColor: primaryColor}]}
                onPress={handleRegister}
                disabled={isAuthBusy}
                activeOpacity={0.8}>
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={baseStyles.primaryButtonText}>Sign Up</Text>
                )}
              </TouchableOpacity>

              {/* Divider - Only show if social login is available and not checking */}
              {!checkingProviders && enabledProviders.length > 0 && (() => {
                // Calculate available providers
                const hasGoogle = enabledProviders.includes('google');
                const hasApple = Platform.OS === 'ios' && enabledProviders.includes('apple');
                const availableProviders = [hasGoogle, hasApple].filter(Boolean).length;
                const buttonStyle = availableProviders === 1 
                  ? [baseStyles.socialButton, baseStyles.socialButtonFull]
                  : [baseStyles.socialButton, baseStyles.socialButtonHalf];

                return (
                  <>
                    <View style={baseStyles.divider}>
                      <View style={baseStyles.dividerLine} />
                      <Text style={baseStyles.dividerText}>OR</Text>
                      <View style={baseStyles.dividerLine} />
                    </View>

                    {/* Social Login Buttons */}
                    <View style={baseStyles.socialButtonsContainer}>
                      {hasGoogle && (
                        <TouchableOpacity
                          style={buttonStyle}
                          onPress={handleGoogleLogin}
                          disabled={isAuthBusy}
                          activeOpacity={0.8}>
                          <MaterialIcons name="mail" size={20} color="#000000" />
                          <Text style={baseStyles.socialButtonText}>Google</Text>
                        </TouchableOpacity>
                      )}

                      {hasApple && (
                        <TouchableOpacity
                          style={buttonStyle}
                          onPress={handleAppleLogin}
                          disabled={isAuthBusy}
                          activeOpacity={0.8}>
                          <MaterialIcons name="apple" size={20} color="#000000" />
                          <Text style={baseStyles.socialButtonText}>Apple</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </>
                );
              })()}

              {/* Sign In Link */}
              <View style={baseStyles.signInContainer}>
                <Text style={baseStyles.signInText}>Already have an account? </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Login' as never)}
                  disabled={isAuthBusy}>
                  <Text style={[baseStyles.signInLink, {color: primaryColor}]}>Sign In</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
