import {NavigationContainerRef} from '@react-navigation/native';
import {CommonActions} from '@react-navigation/native';

type AuthEntryScreen = 'Welcome' | 'Login' | 'Register';

const AUTH_ROOT_SCREENS: AuthEntryScreen[] = ['Welcome', 'Login', 'Register'];

class NavigationService {
  private navigationRef: NavigationContainerRef<any> | null = null;

  setNavigationRef(ref: NavigationContainerRef<any> | null) {
    this.navigationRef = ref;
  }

  private dispatchWhenReady(
    action: () => void,
    options: {
      isRouteAvailable: (state: ReturnType<NavigationContainerRef<any>['getState']>) => boolean;
      maxWaitMs?: number;
      retries?: number;
      delay?: number;
    },
  ): Promise<void> {
    const {isRouteAvailable, maxWaitMs = 8000, retries = 60, delay = 100} = options;

    return new Promise((resolve, reject) => {
      const startedAt = Date.now();

      const attempt = (remaining: number) => {
        if (Date.now() - startedAt > maxWaitMs) {
          reject(new Error('NAVIGATION_TIMEOUT'));
          return;
        }

        if (!this.navigationRef?.isReady()) {
          setTimeout(() => attempt(remaining - 1), delay);
          return;
        }

        try {
          const state = this.navigationRef.getState();
          if (isRouteAvailable(state)) {
            action();
            resolve();
            return;
          }

          if (remaining <= 0) {
            reject(new Error('ROUTE_NOT_AVAILABLE'));
            return;
          }

          setTimeout(() => attempt(remaining - 1), delay);
        } catch (error) {
          if (remaining <= 0) {
            reject(error);
            return;
          }
          setTimeout(() => attempt(remaining - 1), delay);
        }
      };

      attempt(retries);
    });
  }

  navigateToSplash(): void {
    void this.dispatchWhenReady(
      () => {
        this.navigationRef?.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [{name: 'Splash'}],
          }),
        );
      },
      {
        isRouteAvailable: state =>
          !!state?.routes?.some(route => route.name === 'Splash'),
      },
    ).catch(error => {
      console.error('Navigation error in navigateToSplash:', error);
    });
  }

  navigateToMain(): void {
    void this.navigateToMainWhenReady();
  }

  async navigateToMainWhenReady(): Promise<void> {
    try {
      await this.dispatchWhenReady(
        () => {
          this.navigationRef?.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [{name: 'Main'}],
            }),
          );
        },
        {
          isRouteAvailable: state =>
            !!state?.routes?.some(route => route.name === 'Main'),
        },
      );
    } catch (error) {
      if (__DEV__) {
        console.warn('[Navigation] navigateToMainWhenReady:', error);
      }
    }
  }

  /** Guest auth stack uses Login/Welcome as root routes (not a nested "Auth" screen) */
  navigateToAuth(screen: AuthEntryScreen = 'Login'): void {
    void this.dispatchWhenReady(
      () => {
        this.navigationRef?.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [{name: screen}],
          }),
        );
      },
      {
        isRouteAvailable: state =>
          !!state?.routes?.some(route =>
            AUTH_ROOT_SCREENS.includes(route.name as AuthEntryScreen),
          ),
      },
    ).catch(error => {
      if (__DEV__) {
        console.warn(`[Navigation] navigateToAuth (${screen}):`, error);
      }
    });
  }
}

export const navigationService = new NavigationService();
