import type { RootStackParamList } from '@/navigation/types';

import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { Paths } from '@/navigation/paths';
import { useTheme } from '@/theme';

import { Example, Startup } from '@/screens';
import { LoginScreen } from '@/screens/Auth/LoginScreen';
import { RegisterScreen } from '@/screens/Auth/RegisterScreen';
import { DashboardScreen } from '@/screens/Dashboard/DashboardScreen';

import { RootState } from '@/store';

const Stack = createStackNavigator<RootStackParamList>();

function ApplicationNavigator() {
  const { navigationTheme, variant } = useTheme();
  const { isAuthenticated, isLoading } = useSelector((state: RootState) => state.auth);

  if (isLoading) {
    return <Startup />;
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={navigationTheme}>
        <Stack.Navigator key={variant} screenOptions={{ headerShown: false }}>
          {isAuthenticated ? (
            // Authenticated screens
            <>
              <Stack.Screen component={DashboardScreen} name={Paths.Dashboard} />
              <Stack.Screen component={Example} name={Paths.Example} />
            </>
          ) : (
            // Unauthenticated screens
            <>
              <Stack.Screen component={LoginScreen} name={Paths.Login} />
              <Stack.Screen component={RegisterScreen} name={Paths.Register} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

export default ApplicationNavigator;
