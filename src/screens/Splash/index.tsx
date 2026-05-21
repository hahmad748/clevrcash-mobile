import React from 'react';
import {View, ActivityIndicator, StatusBar} from 'react-native';
import {useBrand} from '../../contexts/BrandContext';
import {getBrandColor} from '../../utils/colorUtils';
import {styles as baseStyles} from './styles';

/** Shown only while AuthContext is validating the session (bootstrap) */
export function SplashScreen() {
  const {brand} = useBrand();
  const primaryColor = getBrandColor(brand?.primary_color);

  return (
    <View style={[baseStyles.container, {backgroundColor: primaryColor}]}>
      <StatusBar barStyle="light-content" />
      <ActivityIndicator size="large" color="#FFFFFF" />
    </View>
  );
}
