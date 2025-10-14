import { NativeModules } from 'react-native';
import { NativeLoggerInterface } from '../types/NativeLogger';

// Get the native module
const NativeLogger = NativeModules.NativeLogger as NativeLoggerInterface;

export enum LogLevel {
  VERBOSE = 0,
  DEBUG = 1,
  INFO = 2,
  WARN = 3,
  ERROR = 4,
}

export interface LogConfig {
  enabled: boolean;
  minLevel: LogLevel;
  enableNativeLogging: boolean;
  enableConsoleLogging: boolean;
  tagPrefix?: string;
}

class NativeLoggingService {
  private config: LogConfig = {
    enabled: true,
    minLevel: LogLevel.DEBUG,
    enableNativeLogging: true,
    enableConsoleLogging: true,
    tagPrefix: 'CarApp',
  };

  /**
   * Update logging configuration
   */
  configure(config: Partial<LogConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): LogConfig {
    return { ...this.config };
  }

  private shouldLog(level: LogLevel): boolean {
    return this.config.enabled && level >= this.config.minLevel;
  }

  private getTag(tag?: string): string {
    const prefix = this.config.tagPrefix || 'CarApp';
    return tag ? `${prefix}_${tag}` : prefix;
  }

  private logToConsole(level: LogLevel, tag: string, message: string): void {
    if (!this.config.enableConsoleLogging) return;

    const fullMessage = `[${tag}] ${message}`;
    switch (level) {
      case LogLevel.VERBOSE:
      case LogLevel.DEBUG:
        console.log(fullMessage);
        break;
      case LogLevel.INFO:
        console.info(fullMessage);
        break;
      case LogLevel.WARN:
        console.warn(fullMessage);
        break;
      case LogLevel.ERROR:
        console.error(fullMessage);
        break;
    }
  }

  private logToNative(level: LogLevel, tag: string, message: string): void {
    if (!this.config.enableNativeLogging || !NativeLogger) return;

    try {
      switch (level) {
        case LogLevel.VERBOSE:
          NativeLogger.logVerbose(tag, message);
          break;
        case LogLevel.DEBUG:
          NativeLogger.logDebug(tag, message);
          break;
        case LogLevel.INFO:
          NativeLogger.logInfo(tag, message);
          break;
        case LogLevel.WARN:
          NativeLogger.logWarn(tag, message);
          break;
        case LogLevel.ERROR:
          NativeLogger.logError(tag, message);
          break;
      }
    } catch (error) {
      console.error('Failed to log to native:', error);
    }
  }

  /**
   * Log a verbose message
   */
  verbose(message: string, tag?: string): void {
    if (!this.shouldLog(LogLevel.VERBOSE)) return;
    const fullTag = this.getTag(tag);
    this.logToConsole(LogLevel.VERBOSE, fullTag, message);
    this.logToNative(LogLevel.VERBOSE, fullTag, message);
  }

  /**
   * Log a debug message
   */
  debug(message: string, tag?: string): void {
    if (!this.shouldLog(LogLevel.DEBUG)) return;
    const fullTag = this.getTag(tag);
    this.logToConsole(LogLevel.DEBUG, fullTag, message);
    this.logToNative(LogLevel.DEBUG, fullTag, message);
  }

  /**
   * Log an info message
   */
  info(message: string, tag?: string): void {
    if (!this.shouldLog(LogLevel.INFO)) return;
    const fullTag = this.getTag(tag);
    this.logToConsole(LogLevel.INFO, fullTag, message);
    this.logToNative(LogLevel.INFO, fullTag, message);
  }

  /**
   * Log a warning message
   */
  warn(message: string, tag?: string): void {
    if (!this.shouldLog(LogLevel.WARN)) return;
    const fullTag = this.getTag(tag);
    this.logToConsole(LogLevel.WARN, fullTag, message);
    this.logToNative(LogLevel.WARN, fullTag, message);
  }

  /**
   * Log an error message
   */
  error(message: string, tag?: string, error?: Error): void {
    if (!this.shouldLog(LogLevel.ERROR)) return;
    const fullTag = this.getTag(tag);
    const errorMessage = error ? `${message}: ${error.message}` : message;
    this.logToConsole(LogLevel.ERROR, fullTag, errorMessage);
    this.logToNative(LogLevel.ERROR, fullTag, errorMessage);
  }

  /**
   * Log an event with optional data
   */
  async logEvent(eventName: string, data?: any, tag?: string): Promise<void> {
    if (!this.shouldLog(LogLevel.INFO)) return;
    
    const dataString = data ? JSON.stringify(data) : '';
    const fullTag = this.getTag(tag);
    
    this.logToConsole(LogLevel.INFO, fullTag, `EVENT: ${eventName} - ${dataString}`);
    
    if (this.config.enableNativeLogging && NativeLogger) {
      try {
        await NativeLogger.logEvent(eventName, dataString);
      } catch (error) {
        console.error('Failed to log event to native:', error);
      }
    }
  }

  /**
   * Log navigation between screens
   */
  logNavigation(fromScreen: string, toScreen: string): void {
    if (!this.shouldLog(LogLevel.INFO)) return;
    
    const message = `Navigation: ${fromScreen} -> ${toScreen}`;
    this.logToConsole(LogLevel.INFO, this.getTag('NAV'), message);
    
    if (this.config.enableNativeLogging && NativeLogger) {
      try {
        NativeLogger.logNavigation(fromScreen, toScreen);
      } catch (error) {
        console.error('Failed to log navigation to native:', error);
      }
    }
  }

  /**
   * Log user actions
   */
  logUserAction(action: string, component: string, details?: string): void {
    if (!this.shouldLog(LogLevel.INFO)) return;
    
    const message = `User Action: ${action} on ${component}${details ? ` - ${details}` : ''}`;
    this.logToConsole(LogLevel.INFO, this.getTag('USER'), message);
    
    if (this.config.enableNativeLogging && NativeLogger) {
      try {
        NativeLogger.logUserAction(action, component, details || '');
      } catch (error) {
        console.error('Failed to log user action to native:', error);
      }
    }
  }

  /**
   * Log network requests
   */
  logNetworkRequest(method: string, url: string, statusCode: number, duration: number): void {
    if (!this.shouldLog(LogLevel.INFO)) return;
    
    const message = `Network: ${method} ${url} -> ${statusCode} (${duration}ms)`;
    this.logToConsole(LogLevel.INFO, this.getTag('NET'), message);
    
    if (this.config.enableNativeLogging && NativeLogger) {
      try {
        NativeLogger.logNetworkRequest(method, url, statusCode, duration.toString());
      } catch (error) {
        console.error('Failed to log network request to native:', error);
      }
    }
  }

  /**
   * Log component lifecycle events
   */
  logComponentLifecycle(component: string, lifecycle: string, props?: any): void {
    const propsString = props ? JSON.stringify(props) : '';
    this.debug(`Component ${component} ${lifecycle}${propsString ? ` with props: ${propsString}` : ''}`, 'LIFECYCLE');
  }

  /**
   * Log state changes
   */
  logStateChange(component: string, oldState: any, newState: any): void {
    const message = `State change in ${component}: ${JSON.stringify(oldState)} -> ${JSON.stringify(newState)}`;
    this.debug(message, 'STATE');
  }

  /**
   * Log performance metrics
   */
  logPerformance(operation: string, duration: number, details?: any): void {
    const detailsString = details ? ` - ${JSON.stringify(details)}` : '';
    const message = `Performance: ${operation} took ${duration}ms${detailsString}`;
    this.info(message, 'PERF');
  }
}

// Export singleton instance
export const Logger = new NativeLoggingService();

// Export convenience methods
export const log = {
  verbose: (message: string, tag?: string) => Logger.verbose(message, tag),
  debug: (message: string, tag?: string) => Logger.debug(message, tag),
  info: (message: string, tag?: string) => Logger.info(message, tag),
  warn: (message: string, tag?: string) => Logger.warn(message, tag),
  error: (message: string, tag?: string, error?: Error) => Logger.error(message, tag, error),
  event: (eventName: string, data?: any, tag?: string) => Logger.logEvent(eventName, data, tag),
  navigation: (fromScreen: string, toScreen: string) => Logger.logNavigation(fromScreen, toScreen),
  userAction: (action: string, component: string, details?: string) => Logger.logUserAction(action, component, details),
  network: (method: string, url: string, statusCode: number, duration: number) => Logger.logNetworkRequest(method, url, statusCode, duration),
  lifecycle: (component: string, lifecycle: string, props?: any) => Logger.logComponentLifecycle(component, lifecycle, props),
  stateChange: (component: string, oldState: any, newState: any) => Logger.logStateChange(component, oldState, newState),
  performance: (operation: string, duration: number, details?: any) => Logger.logPerformance(operation, duration, details),
};

export default Logger;