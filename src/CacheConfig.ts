import RNFS from 'react-native-fs';

// Cache configuration interface
export interface CacheConfig {
  TRACKS_CACHE_KEY: string;
  AUDIO_CACHE_DIR: string;
  CACHE_EXPIRY_HOURS: number;
  MAX_CACHE_SIZE_MB: number;
  PERMANENT_CACHE: boolean;
}

// Default cache configuration
export const DEFAULT_CACHE_CONFIG: CacheConfig = {
  TRACKS_CACHE_KEY: 'vk_tracks_cache',
  AUDIO_CACHE_DIR: `${RNFS.DocumentDirectoryPath}/vk_audio_cache`,
  CACHE_EXPIRY_HOURS: 24, // Cache expires after 24 hours (set to 0 for permanent)
  MAX_CACHE_SIZE_MB: 500, // Maximum cache size in MB
  PERMANENT_CACHE: false, // Set to true for permanent caching
};

// Current cache configuration (modifiable)
export let CACHE_CONFIG: CacheConfig = { ...DEFAULT_CACHE_CONFIG };

// Cache configuration manager
export class CacheConfigManager {
  static getConfig(): CacheConfig {
    return { ...CACHE_CONFIG };
  }

  static setPermanentCache(enabled: boolean): void {
    CACHE_CONFIG.PERMANENT_CACHE = enabled;
    console.log(`Permanent cache ${enabled ? 'enabled' : 'disabled'}`);
  }

  static setCacheExpiryHours(hours: number): void {
    CACHE_CONFIG.CACHE_EXPIRY_HOURS = hours;
    console.log(`Cache expiry set to ${hours} hours`);
  }

  static setMaxCacheSize(sizeMB: number): void {
    CACHE_CONFIG.MAX_CACHE_SIZE_MB = sizeMB;
    console.log(`Max cache size set to ${sizeMB}MB`);
  }

  static resetToDefaults(): void {
    CACHE_CONFIG = { ...DEFAULT_CACHE_CONFIG };
    console.log('Cache config reset to defaults');
  }

  static updateConfig(updates: Partial<CacheConfig>): void {
    CACHE_CONFIG = { ...CACHE_CONFIG, ...updates };
    console.log('Cache config updated:', updates);
  }

  // Preset cache modes
  static setCacheMode(mode: 'temporary' | 'permanent' | 'session'): void {
    switch (mode) {
      case 'permanent':
        this.setPermanentCache(true);
        break;
      case 'temporary':
        this.setPermanentCache(false);
        this.setCacheExpiryHours(24);
        break;
      case 'session':
        this.setPermanentCache(false);
        this.setCacheExpiryHours(0); // Expires immediately on restart
        break;
    }
    console.log(`Cache mode set to: ${mode}`);
  }

  // Get human-readable cache info
  static getCacheInfo(): any {
    const config = this.getConfig();
    return {
      mode: config.PERMANENT_CACHE ? 'Permanent' : 
            (config.CACHE_EXPIRY_HOURS === 0 ? 'Session' : 'Temporary'),
      expiryHours: config.CACHE_EXPIRY_HOURS,
      maxSizeMB: config.MAX_CACHE_SIZE_MB,
      isPermanent: config.PERMANENT_CACHE,
      cacheDirectory: config.AUDIO_CACHE_DIR,
    };
  }
}

// Export convenience functions
export const enablePermanentCache = () => CacheConfigManager.setPermanentCache(true);
export const disablePermanentCache = () => CacheConfigManager.setPermanentCache(false);
export const setCacheExpiryHours = (hours: number) => CacheConfigManager.setCacheExpiryHours(hours);
export const setMaxCacheSize = (sizeMB: number) => CacheConfigManager.setMaxCacheSize(sizeMB);
export const setCacheMode = (mode: 'temporary' | 'permanent' | 'session') => CacheConfigManager.setCacheMode(mode);
export const getCacheConfig = () => CacheConfigManager.getConfig();
export const getCacheInfo = () => CacheConfigManager.getCacheInfo();
export const resetCacheConfig = () => CacheConfigManager.resetToDefaults();
