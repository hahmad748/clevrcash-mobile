import type { RootScreenProps } from '@/navigation/types';

import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { Paths } from '@/navigation/paths';
import { useTheme } from '@/theme';

import { AssetByVariant } from '@/components/atoms';
import { SafeScreen } from '@/components/templates';

import { AppDispatch, RootState } from '@/store';
import { getMe } from '@/store/slices/authSlice';

function Startup({ navigation }: RootScreenProps<Paths.Startup>) {
  const { fonts, gutters, layout } = useTheme();
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const { isAuthenticated, token } = useSelector((state: RootState) => state.auth);

  const { isError, isFetching, isSuccess } = useQuery({
    enabled: !!token,
    queryFn: async () => {
      if (token) {
        try {
          await dispatch(getMe()).unwrap();
          return true;
        } catch {
          // Token is invalid, user will be redirected to login
          return false;
        }
      }
      return false;
    },
    queryKey: ['startup', token],
  });

  useEffect(() => {
    if (isSuccess || !token) {
      // Navigation will be handled by ApplicationNavigator based on auth state
      return;
    }
  }, [isSuccess, token, isAuthenticated]);

  return (
    <SafeScreen>
      <View
        style={[
          layout.flex_1,
          layout.col,
          layout.itemsCenter,
          layout.justifyCenter,
        ]}
      >
        <AssetByVariant
          path="tom"
          resizeMode="contain"
          style={{ height: 300, width: 300 }}
        />
        {isFetching ? (
          <ActivityIndicator size="large" style={[gutters.marginVertical_24]} />
        ) : undefined}
        {isError ? (
          <Text style={[fonts.size_16, fonts.red500]}>{t('common_error')}</Text>
        ) : undefined}
      </View>
    </SafeScreen>
  );
}

export default Startup;
