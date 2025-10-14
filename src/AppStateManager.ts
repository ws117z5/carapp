import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';

// Import existing modules for integration
import CarIntegration from './CarIntegration';
import { musicSourceFactory } from './sources/MusicSourceFactory';
import { VkCacheUtils, VkSessionUtils, VkTrackUtils, VkApiUtils } from './VKIntegration';

// Simple EventEmitter implementation for React Native
class SimpleEventEmitter {
  private listeners: Map<string, Array<(...args: any[]) => void>> = new Map();

  on(event: string, listener: (...args: any[]) => void): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(listener);
  }

  emit(event: string, ...args: any[]): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach(listener => {
        try {
          listener(...args);
        } catch (error) {
          console.error(`Error in event listener for ${event}:`, error);
        }
      });
    }
  }

  removeListener(event: string, listener: (...args: any[]) => void): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      const index = eventListeners.indexOf(listener);
      if (index > -1) {
        eventListeners.splice(index, 1);
      }
    }
  }

  removeAllListeners(event?: string): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }
}

/**
 * Centralized Application State Manager
 * 
 * This singleton class manages:
 * - Configuration persistence and validation
 * - Cache management across all modules  
 * - Event-driven inter-module communication
 * - Service registration and dependency injection
 * - Unified state management
 */

// Configuration interfaces
export interface AppConfig {
  version: string;
  initialized: boolean;
  debugMode: boolean;
  autoSave: boolean;
}

export interface ProxyConfig {
  url: string;
  enabled: boolean;
  timeout: number;
  retries: number;
}

export interface MusicConfig {
  selectedSource: string;
  autoFetch: boolean;
  cacheEnabled: boolean;
  preferredQuality: 'low' | 'medium' | 'high';
  crossSourceSearch: boolean;
  downloadEnabled: boolean;
}

export interface VKConfig {
  sessionValid: boolean;
  autoRestore: boolean;
  cacheExpiry: number;
  trackLimit: number;
}

export interface CarConfig {
  autoConnect: boolean;
  preferredConnection: 'carplay' | 'androidauto' | 'auto';
  templateStyle: 'simple' | 'detailed';
  nowPlayingEnabled: boolean;
}

export interface UnifiedConfig {
  app: AppConfig;
  proxy: ProxyConfig;
  music: MusicConfig;
  vk: VKConfig;
  car: CarConfig;
}

// Cache interfaces
export interface CacheMetadata {
  key: string;
  timestamp: number;
  expiry: number;
  size: number;
  type: string;
}

export interface CacheStats {
  totalSize: number;
  itemCount: number;
  oldestItem: number;
  newestItem: number;
}

// Event types for inter-module communication
export type AppEvents = {
  // Configuration events
  'config:changed': (section: keyof UnifiedConfig, config: any) => void;
  'config:loaded': (config: UnifiedConfig) => void;
  'config:error': (error: Error) => void;
  
  // Music events
  'music:fetched': (source: string, tracks: any[]) => void;
  'music:source:changed': (oldSource: string, newSource: string) => void;
  'music:track:selected': (track: any) => void;
  'music:playback:started': (track: any) => void;
  'music:playback:stopped': () => void;
  
  // VK events
  'vk:session:created': (session: any) => void;
  'vk:session:restored': (session: any) => void;
  'vk:session:expired': () => void;
  'vk:auth:required': () => void;
  
  // Car events
  'car:connected': (type: 'carplay' | 'androidauto') => void;
  'car:disconnected': () => void;
  'car:template:updated': (template: any) => void;
  
  // Cache events
  'cache:cleared': (type: string) => void;
  'cache:size:warning': (stats: CacheStats) => void;
  
  // Proxy events
  'proxy:connected': (url: string) => void;
  'proxy:disconnected': () => void;
  'proxy:error': (error: Error) => void;
  
  // App lifecycle events
  'app:initialized': () => void;
  'app:background': () => void;
  'app:foreground': () => void;
};

class AppStateManager extends SimpleEventEmitter {
  private static instance: AppStateManager;
  private config: UnifiedConfig;
  private cache: Map<string, any> = new Map();
  private cacheMetadata: Map<string, CacheMetadata> = new Map();
  private services: Map<string, any> = new Map();
  private isInitialized = false;

  // Storage keys
  private static readonly CONFIG_KEY = '@AppStateManager:config';
  private static readonly CACHE_PREFIX = '@AppStateManager:cache:';
  
  // Default configuration
  private static readonly DEFAULT_CONFIG: UnifiedConfig = {
    app: {
      version: '1.0.0',
      initialized: false,
      debugMode: __DEV__,
      autoSave: true,
    },
    proxy: {
      url: '',
      enabled: false,
      timeout: 10000,
      retries: 3,
    },
    music: {
      selectedSource: 'vk',
      autoFetch: false,
      cacheEnabled: true,
      preferredQuality: 'medium',
      crossSourceSearch: true,
      downloadEnabled: false,
    },
    vk: {
      sessionValid: false,
      autoRestore: true,
      cacheExpiry: 24 * 60 * 60 * 1000, // 24 hours
      trackLimit: 1000,
    },
    car: {
      autoConnect: true,
      preferredConnection: 'auto',
      templateStyle: 'detailed',
      nowPlayingEnabled: true,
    },
  };

  private constructor() {
    super();
    this.config = { ...AppStateManager.DEFAULT_CONFIG };
    this.setupEventListeners();
  }

  /**
   * Get singleton instance
   */
  public static getInstance(): AppStateManager {
    if (!AppStateManager.instance) {
      AppStateManager.instance = new AppStateManager();
    }
    return AppStateManager.instance;
  }

  /**
   * Initialize the state manager
   */
  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('AppStateManager already initialized');
      return;
    }

    try {
      console.log('🚀 Initializing AppStateManager...');
      
      // Load configuration
      await this.loadConfiguration();
      
      // Initialize services
      await this.initializeServices();
      
      // Setup car integration
      await this.initializeCarIntegration();
      
      // Load cache metadata
      await this.loadCacheMetadata();
      
      // Cleanup expired cache
      await this.cleanupExpiredCache();
      
      this.isInitialized = true;
      this.emit('app:initialized');
      
      console.log('✅ AppStateManager initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize AppStateManager:', error);
      this.emit('config:error', error as Error);
      throw error;
    }
  }

  /**
   * Configuration Management
   */
  public async loadConfiguration(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(AppStateManager.CONFIG_KEY);
      if (stored) {
        const parsedConfig = JSON.parse(stored);
        this.config = this.mergeConfig(AppStateManager.DEFAULT_CONFIG, parsedConfig);
        console.log('📄 Configuration loaded from storage');
      } else {
        this.config = { ...AppStateManager.DEFAULT_CONFIG };
        await this.saveConfiguration();
        console.log('📄 Default configuration created');
      }
      
      this.emit('config:loaded', this.config);
    } catch (error) {
      console.error('Error loading configuration:', error);
      this.config = { ...AppStateManager.DEFAULT_CONFIG };
      this.emit('config:error', error as Error);
    }
  }

  public async saveConfiguration(): Promise<void> {
    try {
      await AsyncStorage.setItem(AppStateManager.CONFIG_KEY, JSON.stringify(this.config));
      console.log('💾 Configuration saved');
    } catch (error) {
      console.error('Error saving configuration:', error);
      this.emit('config:error', error as Error);
    }
  }

  public getConfig<T extends keyof UnifiedConfig>(section?: T): T extends undefined ? UnifiedConfig : UnifiedConfig[T] {
    if (section) {
      return this.config[section] as any;
    }
    return this.config as any;
  }

  public async updateConfig<T extends keyof UnifiedConfig>(
    section: T, 
    updates: Partial<UnifiedConfig[T]>
  ): Promise<void> {
    const oldConfig = { ...this.config[section] };
    this.config[section] = { ...this.config[section], ...updates };
    
    if (this.config.app.autoSave) {
      await this.saveConfiguration();
    }
    
    this.emit('config:changed', section, this.config[section]);
    console.log(`⚙️ Configuration updated - ${section}:`, updates);
  }

  private mergeConfig(defaultConfig: UnifiedConfig, stored: Partial<UnifiedConfig>): UnifiedConfig {
    const merged: UnifiedConfig = { ...defaultConfig };
    
    Object.keys(stored).forEach(key => {
      const section = key as keyof UnifiedConfig;
      if (stored[section] && typeof stored[section] === 'object') {
        (merged[section] as any) = { ...defaultConfig[section], ...stored[section] };
      }
    });
    
    return merged;
  }

  /**
   * Cache Management
   */
  public async setCache(key: string, value: any, expiry?: number): Promise<void> {
    try {
      const metadata: CacheMetadata = {
        key,
        timestamp: Date.now(),
        expiry: expiry || Date.now() + this.config.vk.cacheExpiry,
        size: JSON.stringify(value).length,
        type: typeof value,
      };
      
      this.cache.set(key, value);
      this.cacheMetadata.set(key, metadata);
      
      await AsyncStorage.setItem(AppStateManager.CACHE_PREFIX + key, JSON.stringify({
        value,
        metadata,
      }));
      
      console.log(`📦 Cache set: ${key} (${metadata.size} bytes)`);
    } catch (error) {
      console.error(`Error setting cache ${key}:`, error);
    }
  }

  public async getCache(key: string): Promise<any | null> {
    try {
      // Check memory cache first
      if (this.cache.has(key)) {
        const metadata = this.cacheMetadata.get(key);
        if (metadata && Date.now() < metadata.expiry) {
          return this.cache.get(key);
        } else {
          // Expired, remove from memory
          this.cache.delete(key);
          this.cacheMetadata.delete(key);
        }
      }
      
      // Check persistent storage
      const stored = await AsyncStorage.getItem(AppStateManager.CACHE_PREFIX + key);
      if (stored) {
        const { value, metadata } = JSON.parse(stored);
        
        if (Date.now() < metadata.expiry) {
          // Valid cache, load to memory
          this.cache.set(key, value);
          this.cacheMetadata.set(key, metadata);
          return value;
        } else {
          // Expired, remove from storage
          await AsyncStorage.removeItem(AppStateManager.CACHE_PREFIX + key);
        }
      }
      
      return null;
    } catch (error) {
      console.error(`Error getting cache ${key}:`, error);
      return null;
    }
  }

  public async clearCache(pattern?: string): Promise<void> {
    try {
      if (pattern) {
        // Clear specific pattern
        const keysToRemove: string[] = [];
        
        this.cache.forEach((_, key) => {
          if (key.includes(pattern)) {
            keysToRemove.push(key);
          }
        });
        
        for (const key of keysToRemove) {
          this.cache.delete(key);
          this.cacheMetadata.delete(key);
          await AsyncStorage.removeItem(AppStateManager.CACHE_PREFIX + key);
        }
        
        console.log(`🧹 Cache cleared for pattern: ${pattern} (${keysToRemove.length} items)`);
        this.emit('cache:cleared', pattern);
      } else {
        // Clear all cache
        this.cache.clear();
        this.cacheMetadata.clear();
        
        const keys = await AsyncStorage.getAllKeys();
        const cacheKeys = keys.filter(key => key.startsWith(AppStateManager.CACHE_PREFIX));
        await AsyncStorage.multiRemove(cacheKeys);
        
        console.log(`🧹 All cache cleared (${cacheKeys.length} items)`);
        this.emit('cache:cleared', 'all');
      }
    } catch (error) {
      console.error('Error clearing cache:', error);
    }
  }

  public getCacheStats(): CacheStats {
    let totalSize = 0;
    let oldestItem = Date.now();
    let newestItem = 0;
    
    this.cacheMetadata.forEach(metadata => {
      totalSize += metadata.size;
      oldestItem = Math.min(oldestItem, metadata.timestamp);
      newestItem = Math.max(newestItem, metadata.timestamp);
    });
    
    return {
      totalSize,
      itemCount: this.cacheMetadata.size,
      oldestItem,
      newestItem,
    };
  }

  private async loadCacheMetadata(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(AppStateManager.CACHE_PREFIX));
      
      for (const key of cacheKeys) {
        const stored = await AsyncStorage.getItem(key);
        if (stored) {
          const { metadata } = JSON.parse(stored);
          const cacheKey = key.replace(AppStateManager.CACHE_PREFIX, '');
          this.cacheMetadata.set(cacheKey, metadata);
        }
      }
      
      console.log(`📊 Cache metadata loaded: ${this.cacheMetadata.size} items`);
    } catch (error) {
      console.error('Error loading cache metadata:', error);
    }
  }

  private async cleanupExpiredCache(): Promise<void> {
    try {
      const now = Date.now();
      const expiredKeys: string[] = [];
      
      this.cacheMetadata.forEach((metadata, key) => {
        if (now > metadata.expiry) {
          expiredKeys.push(key);
        }
      });
      
      for (const key of expiredKeys) {
        await this.clearCache(key);
      }
      
      if (expiredKeys.length > 0) {
        console.log(`🧹 Cleaned up ${expiredKeys.length} expired cache items`);
      }
    } catch (error) {
      console.error('Error cleaning up expired cache:', error);
    }
  }

  /**
   * Service Registry
   */
  public registerService(name: string, service: any): void {
    this.services.set(name, service);
    console.log(`📋 Service registered: ${name}`);
  }

  public getService<T = any>(name: string): T | null {
    return this.services.get(name) || null;
  }

  public hasService(name: string): boolean {
    return this.services.has(name);
  }

  /**
   * Service Initialization
   */
  private async initializeServices(): Promise<void> {
    try {
      // Register core services
      this.registerService('musicSourceFactory', musicSourceFactory);
      this.registerService('carIntegration', CarIntegration);
      
      // Register VK utilities
      this.registerService('vkCache', VkCacheUtils);
      this.registerService('vkSession', VkSessionUtils);
      this.registerService('vkTrack', VkTrackUtils);
      this.registerService('vkApi', VkApiUtils);
      
      console.log('🔧 Core services initialized');
    } catch (error) {
      console.error('Error initializing services:', error);
      throw error;
    }
  }

  private async initializeCarIntegration(): Promise<void> {
    try {
      const carConfig = this.getConfig('car');
      
      if (carConfig.autoConnect) {
        // Setup car event listeners
        const connectListener = CarIntegration.onCarConnect((type: 'carplay' | 'androidauto') => {
          console.log('🚗 Car connected:', type);
          this.emit('car:connected', type);
        });

        const disconnectListener = CarIntegration.onCarDisconnect(() => {
          console.log('🚗 Car disconnected');
          this.emit('car:disconnected');
        });
        
        // Store listeners for cleanup
        this.registerService('carConnectListener', connectListener);
        this.registerService('carDisconnectListener', disconnectListener);
      }
      
      console.log('🚗 Car integration initialized');
    } catch (error) {
      console.error('Error initializing car integration:', error);
      // Don't throw - car integration is optional
    }
  }

  /**
   * Event Management
   */
  private setupEventListeners(): void {
    // Internal event handlers
    this.on('config:changed', async (section: any, config: any) => {
      if (section === 'music' && config.selectedSource) {
        const oldSource = this.getConfig('music').selectedSource;
        if (oldSource !== config.selectedSource) {
          this.emit('music:source:changed', oldSource, config.selectedSource);
        }
      }
    });

    // Cache size monitoring
    this.on('cache:cleared', () => {
      const stats = this.getCacheStats();
      if (stats.totalSize > 50 * 1024 * 1024) { // 50MB warning
        this.emit('cache:size:warning', stats);
      }
    });
  }

  /**
   * Convenience methods for common operations
   */
  public async getMusicTracks(source?: string): Promise<any[]> {
    const musicSource = source || this.getConfig('music').selectedSource;
    const cacheKey = `music:tracks:${musicSource}`;
    
    return await this.getCache(cacheKey) || [];
  }

  public async setMusicTracks(tracks: any[], source?: string): Promise<void> {
    const musicSource = source || this.getConfig('music').selectedSource;
    const cacheKey = `music:tracks:${musicSource}`;
    
    await this.setCache(cacheKey, tracks);
    this.emit('music:fetched', musicSource, tracks);
  }

  public async getVKSession(): Promise<any | null> {
    return await this.getCache('vk:session');
  }

  public async setVKSession(session: any): Promise<void> {
    await this.setCache('vk:session', session);
    await this.updateConfig('vk', { sessionValid: true });
    this.emit('vk:session:created', session);
  }

  public async clearVKSession(): Promise<void> {
    await this.clearCache('vk:session');
    await this.updateConfig('vk', { sessionValid: false });
    this.emit('vk:session:expired');
  }

  public async restoreVKSession(): Promise<any | null> {
    const session = await this.getVKSession();
    if (session) {
      this.emit('vk:session:restored', session);
      return session;
    }
    return null;
  }

  /**
   * Cleanup
   */
  public async cleanup(): Promise<void> {
    try {
      // Remove car listeners
      const connectListener = this.getService('carConnectListener');
      const disconnectListener = this.getService('carDisconnectListener');
      
      if (connectListener?.remove) connectListener.remove();
      if (disconnectListener?.remove) disconnectListener.remove();
      
      // Save final configuration
      await this.saveConfiguration();
      
      // Clear memory
      this.cache.clear();
      this.cacheMetadata.clear();
      this.services.clear();
      this.removeAllListeners();
      
      console.log('🧹 AppStateManager cleanup completed');
    } catch (error) {
      console.error('Error during cleanup:', error);
    }
  }
}

// Export singleton instance
export const appStateManager = AppStateManager.getInstance();
export default appStateManager;