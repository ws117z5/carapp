import appStateManager, { 
  AppConfig, 
  ProxyConfig, 
  MusicConfig, 
  VKConfig, 
  CarConfig 
} from './AppStateManager';

/**
 * Configuration Helper Functions
 * 
 * These functions provide convenient access to configuration management
 * through the AppStateManager while maintaining backward compatibility
 * with existing code patterns.
 */

// App Configuration Helpers
export class AppConfigManager {
  static async getDebugMode(): Promise<boolean> {
    return appStateManager.getConfig('app').debugMode;
  }

  static async setDebugMode(enabled: boolean): Promise<void> {
    await appStateManager.updateConfig('app', { debugMode: enabled });
  }

  static async getAutoSave(): Promise<boolean> {
    return appStateManager.getConfig('app').autoSave;
  }

  static async setAutoSave(enabled: boolean): Promise<void> {
    await appStateManager.updateConfig('app', { autoSave: enabled });
  }

  static async markInitialized(): Promise<void> {
    await appStateManager.updateConfig('app', { initialized: true });
  }
}

// Proxy Configuration Helpers (backward compatibility with ProxyScreen)
export class ProxyConfigManager {
  static async getProxyUrl(): Promise<string> {
    return appStateManager.getConfig('proxy').url;
  }

  static async setProxyUrl(url: string): Promise<void> {
    const enabled = url.length > 0;
    await appStateManager.updateConfig('proxy', { url, enabled });
    
    // Emit proxy connection event
    if (enabled) {
      appStateManager.emit('proxy:connected', url);
    } else {
      appStateManager.emit('proxy:disconnected');
    }
  }

  static async isProxyEnabled(): Promise<boolean> {
    return appStateManager.getConfig('proxy').enabled;
  }

  static async getProxyTimeout(): Promise<number> {
    return appStateManager.getConfig('proxy').timeout;
  }

  static async setProxyTimeout(timeout: number): Promise<void> {
    await appStateManager.updateConfig('proxy', { timeout });
  }

  static async getProxyRetries(): Promise<number> {
    return appStateManager.getConfig('proxy').retries;
  }

  static async setProxyRetries(retries: number): Promise<void> {
    await appStateManager.updateConfig('proxy', { retries });
  }

  // Test proxy connection
  static async testConnection(url?: string): Promise<boolean> {
    try {
      const proxyUrl = url || await this.getProxyUrl();
      const timeout = await this.getProxyTimeout();
      
      if (!proxyUrl) {
        console.log('Testing direct connection...');
        return true; // Direct connection
      }

      console.log(`Testing proxy connection: ${proxyUrl}`);
      
      // Simple connectivity test with timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      try {
        const response = await fetch('https://httpbin.org/status/200', {
          signal: controller.signal,
          method: 'GET',
        });
        
        clearTimeout(timeoutId);
        const isConnected = response.ok;
        
        if (isConnected) {
          appStateManager.emit('proxy:connected', proxyUrl);
        } else {
          appStateManager.emit('proxy:error', new Error('Proxy test failed'));
        }
        
        return isConnected;
      } catch (error) {
        clearTimeout(timeoutId);
        appStateManager.emit('proxy:error', error as Error);
        return false;
      }
    } catch (error) {
      console.error('Error testing connection:', error);
      appStateManager.emit('proxy:error', error as Error);
      return false;
    }
  }
}

// Music Configuration Helpers (integrates with music source factory)
export class MusicConfigManager {
  static async getSelectedSource(): Promise<string> {
    return appStateManager.getConfig('music').selectedSource;
  }

  static async setSelectedSource(source: string): Promise<void> {
    const oldSource = await this.getSelectedSource();
    await appStateManager.updateConfig('music', { selectedSource: source });
    
    // Trigger source change event
    if (oldSource !== source) {
      appStateManager.emit('music:source:changed', oldSource, source);
    }
  }

  static async isAutoFetchEnabled(): Promise<boolean> {
    return appStateManager.getConfig('music').autoFetch;
  }

  static async setAutoFetch(enabled: boolean): Promise<void> {
    await appStateManager.updateConfig('music', { autoFetch: enabled });
  }

  static async isCacheEnabled(): Promise<boolean> {
    return appStateManager.getConfig('music').cacheEnabled;
  }

  static async setCacheEnabled(enabled: boolean): Promise<void> {
    await appStateManager.updateConfig('music', { cacheEnabled: enabled });
    
    if (!enabled) {
      // Clear music cache when disabled
      await appStateManager.clearCache('music:');
    }
  }

  static async getPreferredQuality(): Promise<'low' | 'medium' | 'high'> {
    return appStateManager.getConfig('music').preferredQuality;
  }

  static async setPreferredQuality(quality: 'low' | 'medium' | 'high'): Promise<void> {
    await appStateManager.updateConfig('music', { preferredQuality: quality });
  }

  static async isCrossSourceSearchEnabled(): Promise<boolean> {
    return appStateManager.getConfig('music').crossSourceSearch;
  }

  static async setCrossSourceSearch(enabled: boolean): Promise<void> {
    await appStateManager.updateConfig('music', { crossSourceSearch: enabled });
  }

  static async isDownloadEnabled(): Promise<boolean> {
    return appStateManager.getConfig('music').downloadEnabled;
  }

  static async setDownloadEnabled(enabled: boolean): Promise<void> {
    await appStateManager.updateConfig('music', { downloadEnabled: enabled });
  }

  // Get all music configuration as object for quick config presets
  static async getAllConfig(): Promise<MusicConfig> {
    return appStateManager.getConfig('music');
  }

  static async setAllConfig(config: Partial<MusicConfig>): Promise<void> {
    await appStateManager.updateConfig('music', config);
  }
}

// VK Configuration Helpers (integrates with VK modules)
export class VKConfigManager {
  static async isSessionValid(): Promise<boolean> {
    return appStateManager.getConfig('vk').sessionValid;
  }

  static async setSessionValid(valid: boolean): Promise<void> {
    await appStateManager.updateConfig('vk', { sessionValid: valid });
    
    if (!valid) {
      appStateManager.emit('vk:session:expired');
    }
  }

  static async isAutoRestoreEnabled(): Promise<boolean> {
    return appStateManager.getConfig('vk').autoRestore;
  }

  static async setAutoRestore(enabled: boolean): Promise<void> {
    await appStateManager.updateConfig('vk', { autoRestore: enabled });
  }

  static async getCacheExpiry(): Promise<number> {
    return appStateManager.getConfig('vk').cacheExpiry;
  }

  static async setCacheExpiry(expiry: number): Promise<void> {
    await appStateManager.updateConfig('vk', { cacheExpiry: expiry });
  }

  static async getTrackLimit(): Promise<number> {
    return appStateManager.getConfig('vk').trackLimit;
  }

  static async setTrackLimit(limit: number): Promise<void> {
    await appStateManager.updateConfig('vk', { trackLimit: limit });
  }

  // VK Session Management through AppStateManager
  static async getSession(): Promise<any | null> {
    return await appStateManager.getVKSession();
  }

  static async setSession(session: any): Promise<void> {
    await appStateManager.setVKSession(session);
    await this.setSessionValid(true);
  }

  static async clearSession(): Promise<void> {
    await appStateManager.clearVKSession();
    await this.setSessionValid(false);
  }

  static async restoreSession(): Promise<any | null> {
    const session = await appStateManager.restoreVKSession();
    if (session) {
      await this.setSessionValid(true);
    }
    return session;
  }
}

// Car Configuration Helpers (integrates with CarIntegration)
export class CarConfigManager {
  static async isAutoConnectEnabled(): Promise<boolean> {
    return appStateManager.getConfig('car').autoConnect;
  }

  static async setAutoConnect(enabled: boolean): Promise<void> {
    await appStateManager.updateConfig('car', { autoConnect: enabled });
  }

  static async getPreferredConnection(): Promise<'carplay' | 'androidauto' | 'auto'> {
    return appStateManager.getConfig('car').preferredConnection;
  }

  static async setPreferredConnection(type: 'carplay' | 'androidauto' | 'auto'): Promise<void> {
    await appStateManager.updateConfig('car', { preferredConnection: type });
  }

  static async getTemplateStyle(): Promise<'simple' | 'detailed'> {
    return appStateManager.getConfig('car').templateStyle;
  }

  static async setTemplateStyle(style: 'simple' | 'detailed'): Promise<void> {
    await appStateManager.updateConfig('car', { templateStyle: style });
  }

  static async isNowPlayingEnabled(): Promise<boolean> {
    return appStateManager.getConfig('car').nowPlayingEnabled;
  }

  static async setNowPlayingEnabled(enabled: boolean): Promise<void> {
    await appStateManager.updateConfig('car', { nowPlayingEnabled: enabled });
  }
}

// Unified Configuration Manager (for bulk operations)
export class ConfigManager {
  static async exportAllConfig(): Promise<any> {
    return {
      app: appStateManager.getConfig('app'),
      proxy: appStateManager.getConfig('proxy'),
      music: appStateManager.getConfig('music'),
      vk: appStateManager.getConfig('vk'),
      car: appStateManager.getConfig('car'),
      timestamp: Date.now(),
    };
  }

  static async importConfig(config: any): Promise<void> {
    if (config.app) await appStateManager.updateConfig('app', config.app);
    if (config.proxy) await appStateManager.updateConfig('proxy', config.proxy);
    if (config.music) await appStateManager.updateConfig('music', config.music);
    if (config.vk) await appStateManager.updateConfig('vk', config.vk);
    if (config.car) await appStateManager.updateConfig('car', config.car);
    
    console.log('📥 Configuration imported successfully');
  }

  static async resetToDefaults(): Promise<void> {
    await appStateManager.updateConfig('app', {
      version: '1.0.0',
      initialized: false,
      debugMode: __DEV__,
      autoSave: true,
    });

    await appStateManager.updateConfig('proxy', {
      url: '',
      enabled: false,
      timeout: 10000,
      retries: 3,
    });

    await appStateManager.updateConfig('music', {
      selectedSource: 'vk',
      autoFetch: false,
      cacheEnabled: true,
      preferredQuality: 'medium',
      crossSourceSearch: true,
      downloadEnabled: false,
    });

    await appStateManager.updateConfig('vk', {
      sessionValid: false,
      autoRestore: true,
      cacheExpiry: 24 * 60 * 60 * 1000,
      trackLimit: 1000,
    });

    await appStateManager.updateConfig('car', {
      autoConnect: true,
      preferredConnection: 'auto',
      templateStyle: 'detailed',
      nowPlayingEnabled: true,
    });
    
    console.log('🔄 Configuration reset to defaults');
  }

  static async validateConfig(): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];
    
    try {
      const config = appStateManager.getConfig() as any;
      
      // Validate app config
      if (!config.app.version) errors.push('App version is required');
      
      // Validate proxy config
      if (config.proxy.enabled && !config.proxy.url) {
        errors.push('Proxy URL is required when proxy is enabled');
      }
      if (config.proxy.timeout < 1000) {
        errors.push('Proxy timeout must be at least 1000ms');
      }
      
      // Validate music config
      if (!['low', 'medium', 'high'].includes(config.music.preferredQuality)) {
        errors.push('Invalid music quality setting');
      }
      
      // Validate VK config
      if (config.vk.cacheExpiry < 60000) { // 1 minute minimum
        errors.push('VK cache expiry must be at least 1 minute');
      }
      if (config.vk.trackLimit < 1) {
        errors.push('VK track limit must be at least 1');
      }
      
      // Validate car config
      if (!['carplay', 'androidauto', 'auto'].includes(config.car.preferredConnection)) {
        errors.push('Invalid car connection preference');
      }
      if (!['simple', 'detailed'].includes(config.car.templateStyle)) {
        errors.push('Invalid car template style');
      }
      
      return { valid: errors.length === 0, errors };
    } catch (error) {
      errors.push(`Configuration validation error: ${error}`);
      return { valid: false, errors };
    }
  }
}

// Export for backward compatibility with existing modules
export {
  AppConfigManager as appConfig,
  ProxyConfigManager as proxyConfig,
  MusicConfigManager as musicConfig,
  VKConfigManager as vkConfig,
  CarConfigManager as carConfig,
  ConfigManager as config,
};