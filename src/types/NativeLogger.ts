export interface NativeLoggerInterface {
  /**
   * Log a debug message
   */
  logDebug(tag: string, message: string): void;

  /**
   * Log an info message
   */
  logInfo(tag: string, message: string): void;

  /**
   * Log a warning message
   */
  logWarn(tag: string, message: string): void;

  /**
   * Log an error message
   */
  logError(tag: string, message: string): void;

  /**
   * Log a verbose message
   */
  logVerbose(tag: string, message: string): void;

  /**
   * Log an event with optional data
   */
  logEvent(eventName: string, data: string): Promise<boolean>;

  /**
   * Log navigation between screens
   */
  logNavigation(fromScreen: string, toScreen: string): void;

  /**
   * Log user actions
   */
  logUserAction(action: string, component: string, details: string): void;

  /**
   * Log network requests
   */
  logNetworkRequest(method: string, url: string, statusCode: number, duration: string): void;
}