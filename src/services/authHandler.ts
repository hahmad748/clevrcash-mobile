/**
 * Global auth handler for handling unauthenticated responses
 * This allows the API service to trigger logout without circular dependencies
 */

type UnauthenticatedHandler = () => void | Promise<void>;

class AuthHandler {
  private handler: UnauthenticatedHandler | null = null;
  private loginInProgress = false;

  setUnauthenticatedHandler(handler: UnauthenticatedHandler) {
    this.handler = handler;
  }

  setLoginInProgress(inProgress: boolean) {
    this.loginInProgress = inProgress;
  }

  isLoginInProgress(): boolean {
    return this.loginInProgress;
  }

  async handleUnauthenticated() {
    if (this.handler) {
      try {
        await this.handler();
      } catch (error) {
        console.error('Error in unauthenticated handler:', error);
      }
    }
  }
}

export const authHandler = new AuthHandler();
