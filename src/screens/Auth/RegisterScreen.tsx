import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { SafeScreen } from '../../components/templates/SafeScreen';
import { AppDispatch, RootState } from '../../store';
import { clearError, register } from '../../store/slices/authSlice';

const CURRENCIES = [
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'Fr' },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr' },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr' },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: '$' },
  { code: 'RUB', name: 'Russian Ruble', symbol: '₽' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$' },
  { code: 'MXN', name: 'Mexican Peso', symbol: '$' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺' },
  { code: 'RSD', name: 'Serbian Dinar', symbol: 'din' },
  { code: 'ARS', name: 'Argentine Peso', symbol: '$' },
  { code: 'CLP', name: 'Chilean Peso', symbol: '$' },
  { code: 'COP', name: 'Colombian Peso', symbol: '$' },
  { code: 'CUP', name: 'Cuban Peso', symbol: '$' },
  { code: 'CZK', name: 'Czech Koruna', symbol: 'Kč' },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr' },
  { code: 'EGP', name: 'Egyptian Pound', symbol: '£' },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: '$' },
  { code: 'HUF', name: 'Hungarian Forint', symbol: 'Ft' },
  { code: 'ILS', name: 'Israeli New Shekel', symbol: '₪' },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩' },
  { code: 'KZT', name: 'Kazakhstani Tenge', symbol: '₸' },
  { code: 'LBP', name: 'Lebanese Pound', symbol: '£' },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: '₨' },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'د.م.' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦' },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱' },
  { code: 'PLN', name: 'Polish Złoty', symbol: 'zł' },
  { code: 'RON', name: 'Romanian Leu', symbol: 'lei' },
  { code: 'SAR', name: 'Saudi Riyal', symbol: 'ر.س' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: '$' },
  { code: 'THB', name: 'Thai Baht', symbol: '฿' },
  { code: 'TND', name: 'Tunisian Dinar', symbol: 'د.ت' },
  { code: 'UAH', name: 'Ukrainian Hryvnia', symbol: '₴' },
  { code: 'VEF', name: 'Venezuelan Bolívar', symbol: 'Bs' },
  { code: 'VND', name: 'Vietnamese Dong', symbol: '₫' },
  { code: 'ZMW', name: 'Zambian Kwacha', symbol: 'ZK' },
];

function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState('USD');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);

  const dispatch = useDispatch<AppDispatch>();
  const { error, isLoading } = useSelector((state: RootState) => state.auth);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim() || !passwordConfirmation.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (password !== passwordConfirmation) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    if (password.length < 8) {
      Alert.alert('Error', 'Password must be at least 8 characters long');
      return;
    }

    try {
      await dispatch(register({
        name: name.trim(),
        email: email.trim(),
        password,
        password_confirmation: passwordConfirmation,
        currency: selectedCurrency,
        phone: phone.trim() || undefined,
      })).unwrap();
    } catch (error) {
      // Error is handled by Redux state
    }
  };

  const handleClearError = () => {
    dispatch(clearError());
  };

  return (
    <SafeScreen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer}>
          <View style={styles.header}>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Sign up to get started</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Full Name *</Text>
              <TextInput
                onChangeText={setName}
                onFocus={handleClearError}
                placeholder="Enter your full name"
                style={styles.input}
                value={name}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Email *</Text>
              <TextInput
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                onChangeText={setEmail}
                onFocus={handleClearError}
                placeholder="Enter your email"
                style={styles.input}
                value={email}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Phone</Text>
              <TextInput
                keyboardType="phone-pad"
                onChangeText={setPhone}
                onFocus={handleClearError}
                placeholder="Enter your phone number"
                style={styles.input}
                value={phone}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Default Currency *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.currencyContainer}>
                {CURRENCIES.map((currency) => (
                  <TouchableOpacity
                    key={currency.code}
                    onPress={() => setSelectedCurrency(currency.code)}
                    style={[
                      styles.currencyButton,
                      selectedCurrency === currency.code && styles.currencyButtonSelected,
                    ]}
                  >
                    <Text style={[
                      styles.currencyText,
                      selectedCurrency === currency.code && styles.currencyTextSelected,
                    ]}>
                      {currency.symbol} {currency.code}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Password *</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={setPassword}
                  onFocus={handleClearError}
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                  style={styles.passwordInput}
                  value={password}
                />
                <TouchableOpacity
                  onPress={() => { setShowPassword(!showPassword); }}
                  style={styles.eyeButton}
                >
                  <Text style={styles.eyeText}>{showPassword ? '👁️' : '👁️‍🗨️'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Confirm Password *</Text>
              <View style={styles.passwordContainer}>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={setPasswordConfirmation}
                  onFocus={handleClearError}
                  placeholder="Confirm your password"
                  secureTextEntry={!showPasswordConfirmation}
                  style={styles.passwordInput}
                  value={passwordConfirmation}
                />
                <TouchableOpacity
                  onPress={() => { setShowPasswordConfirmation(!showPasswordConfirmation); }}
                  style={styles.eyeButton}
                >
                  <Text style={styles.eyeText}>{showPasswordConfirmation ? '👁️' : '👁️‍🗨️'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {error ? <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View> : undefined}

            <TouchableOpacity
              disabled={isLoading}
              onPress={handleRegister}
              style={[styles.registerButton, isLoading && styles.registerButtonDisabled]}
            >
              <Text style={styles.registerButtonText}>
                {isLoading ? 'Creating Account...' : 'Create Account'}
              </Text>
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <TouchableOpacity>
                <Text style={styles.signInLink}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#f8f9fa',
    flex: 1,
  },
  currencyButton: {
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderColor: '#e1e8ed',
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  currencyButtonSelected: {
    backgroundColor: '#3498db',
    borderColor: '#3498db',
  },
  currencyContainer: {
    marginTop: 8,
  },
  currencyText: {
    color: '#2c3e50',
    fontSize: 14,
    fontWeight: '500',
  },
  currencyTextSelected: {
    color: 'white',
  },
  errorContainer: {
    backgroundColor: '#fee',
    borderRadius: 8,
    marginBottom: 16,
    padding: 12,
  },
  errorText: {
    color: '#e74c3c',
    fontSize: 14,
    textAlign: 'center',
  },
  eyeButton: {
    padding: 16,
  },
  eyeText: {
    fontSize: 20,
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  footerText: {
    color: '#7f8c8d',
    fontSize: 16,
  },
  form: {
    backgroundColor: 'white',
    borderRadius: 16,
    elevation: 4,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: {
      height: 2,
      width: 0,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  input: {
    backgroundColor: '#f8f9fa',
    borderColor: '#e1e8ed',
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 16,
    padding: 16,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    color: '#2c3e50',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  passwordContainer: {
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderColor: '#e1e8ed',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
  },
  passwordInput: {
    flex: 1,
    fontSize: 16,
    padding: 16,
  },
  registerButton: {
    alignItems: 'center',
    backgroundColor: '#27ae60',
    borderRadius: 12,
    marginBottom: 20,
    padding: 16,
  },
  registerButtonDisabled: {
    backgroundColor: '#bdc3c7',
  },
  registerButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  signInLink: {
    color: '#3498db',
    fontSize: 16,
    fontWeight: '600',
  },
  subtitle: {
    color: '#7f8c8d',
    fontSize: 16,
    textAlign: 'center',
  },
  title: {
    color: '#2c3e50',
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 8,
  },
});

export { RegisterScreen };