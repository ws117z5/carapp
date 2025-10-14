import appStateManager from './AppStateManager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';

/**
 * Unified Cache Management System
 * 
 * This module provides a centralized interface for managing all types of cache
 * in the application, including music tracks, VK session data, audio files,
 * and temporary data.
 */

export interface CacheEntry {
  key: string;
  value: any;
  timestamp: number;
  expiry: number;
  size: number;
  type: 'music' | 'vk' | 'audio' | 'config' | 'temp';
  metadata?: any;
}

export interface CacheOptions {
  expiry?: number; // Milliseconds from now
  type?: 'music' | 'vk' | 'audio' | 'config' | 'temp';
  metadata?: any;
  compress?: boolean;
}

export interface CacheStats {
  totalSize: number;
  itemCount: number;
  typeBreakdown: Record<string, { count: number; size: number }>;
  oldestEntry: number;
  newestEntry: number;
  expiredCount: number;
}

export class CacheManager {
  private static readonly CACHE_PREFIX = '@UnifiedCache:';
  private static readonly AUDIO_CACHE_DIR = RNFS.DocumentDirectoryPath + '/audio_cache';
  private static readonly MAX_CACHE_SIZE = 500 * 1024 * 1024; // 500MB
  private static readonly CLEANUP_THRESHOLD = 0.8; // Cleanup at 80% capacity

  /**
   * Initialize cache system
   */
  static async initialize(): Promise<void> {
    try {
      // Ensure audio cache directory exists
      await this.ensureAudioCacheDir();
      
      // Load existing cache metadata
      await this.loadCacheMetadata();
      
      // Cleanup expired entries
      await this.cleanupExpired();
      
      // Check if cleanup is needed
      const stats = await this.getStats();
      if (stats.totalSize > this.MAX_CACHE_SIZE * this.CLEANUP_THRESHOLD) {
        await this.performCleanup();
      }
      
      console.log('📦 Cache system initialized');
    } catch (error) {
      console.error('Error initializing cache system:', error);
    }
  }

  /**
   * Store data in cache
   */
  static async set(key: string, value: any, options: CacheOptions = {}): Promise<void> {
    try {
      const entry: CacheEntry = {
        key,
        value,
        timestamp: Date.now(),
        expiry: options.expiry || Date.now() + (24 * 60 * 60 * 1000), // 24h default
        size: JSON.stringify(value).length,
        type: options.type || 'temp',
        metadata: options.metadata,
      };

      // Store through AppStateManager for unified handling
      await appStateManager.setCache(key, entry, entry.expiry);
      
      console.log(`💾 Cache set: ${key} (${entry.size} bytes, type: ${entry.type})`);
    } catch (error) {
      console.error(`Error setting cache ${key}:`, error);
    }
  }

  /**
   * Retrieve data from cache
   */
  static async get(key: string): Promise<any | null> {
    try {
      const entry = await appStateManager.getCache(key);
      if (!entry) return null;

      // Check if entry is expired
      if (Date.now() > entry.expiry) {
        await this.remove(key);
        return null;
      }

      console.log(`📖 Cache hit: ${key}`);
      return entry.value;
    } catch (error) {
      console.error(`Error getting cache ${key}:`, error);
      return null;
    }
  }

  /**
   * Remove specific cache entry
   */
  static async remove(key: string): Promise<void> {
    try {
      await appStateManager.clearCache(key);
      console.log(`🗑️ Cache removed: ${key}`);
    } catch (error) {
      console.error(`Error removing cache ${key}:`, error);
    }
  }

  /**
   * Check if cache entry exists and is valid
   */
  static async has(key: string): Promise<boolean> {
    const entry = await this.get(key);
    return entry !== null;
  }

  /**
   * Music Cache Management
   */
  static async setMusicTracks(source: string, tracks: any[]): Promise<void> {
    const key = `music:tracks:${source}`;
    const expiry = Date.now() + (7 * 24 * 60 * 60 * 1000); // 7 days for music
    
    await this.set(key, tracks, {
      type: 'music',
      expiry,
      metadata: {
        source,
        trackCount: tracks.length,
        lastFetch: Date.now(),
      },
    });

    // Emit music cached event
    appStateManager.emit('music:fetched', source, tracks);
  }

  static async getMusicTracks(source: string): Promise<any[]> {
    const key = `music:tracks:${source}`;
    const tracks = await this.get(key);
    return tracks || [];
  }

  static async clearMusicTracks(source?: string): Promise<void> {
    if (source) {
      await this.remove(`music:tracks:${source}`);
    } else {
      await this.clearByType('music');
    }
  }

  /**
   * VK Session Cache Management
   */
  static async setVKSession(session: any): Promise<void> {
    const expiry = Date.now() + (30 * 24 * 60 * 60 * 1000); // 30 days for VK session
    
    await this.set('vk:session', session, {
      type: 'vk',
      expiry,
      metadata: {
        userId: session.userId || 'unknown',
        sessionType: session.type || 'unknown',
        createdAt: Date.now(),
      },
    });

    appStateManager.emit('vk:session:created', session);
  }

  static async getVKSession(): Promise<any | null> {
    return await this.get('vk:session');
  }

  static async clearVKSession(): Promise<void> {
    await this.remove('vk:session');
    appStateManager.emit('vk:session:expired');
  }

  /**
   * Audio File Cache Management
   */
  static async cacheAudioFile(trackId: string, audioData: ArrayBuffer): Promise<string | null> {
    try {
      await this.ensureAudioCacheDir();
      
      const fileName = `${trackId}.mp3`;
      const filePath = `${this.AUDIO_CACHE_DIR}/${fileName}`;
      
      // Write audio data to file
      await RNFS.writeFile(filePath, Array.from(new Uint8Array(audioData)).map(byte => String.fromCharCode(byte)).join(''), 'ascii');
      
      // Store metadata in cache
      await this.set(`audio:file:${trackId}`, {
        filePath,
        fileName,
        size: audioData.byteLength,
        cached: true,
      }, {
        type: 'audio',
        expiry: Date.now() + (30 * 24 * 60 * 60 * 1000), // 30 days for audio
        metadata: {
          trackId,
          fileSize: audioData.byteLength,
          cachedAt: Date.now(),
        },
      });
      
      console.log(`🎵 Audio cached: ${trackId} (${audioData.byteLength} bytes)`);
      return filePath;
    } catch (error) {
      console.error(`Error caching audio file ${trackId}:`, error);
      return null;
    }
  }

  static async getCachedAudioPath(trackId: string): Promise<string | null> {
    try {
      const audioInfo = await this.get(`audio:file:${trackId}`);
      if (!audioInfo) return null;

      // Check if file still exists
      const exists = await RNFS.exists(audioInfo.filePath);
      if (!exists) {
        // Remove stale cache entry
        await this.remove(`audio:file:${trackId}`);
        return null;
      }

      return audioInfo.filePath;
    } catch (error) {
      console.error(`Error getting cached audio path ${trackId}:`, error);
      return null;
    }
  }

  static async isAudioCached(trackId: string): Promise<boolean> {
    const path = await this.getCachedAudioPath(trackId);
    return path !== null;
  }

  static async clearAudioCache(trackId?: string): Promise<void> {
    try {
      if (trackId) {
        // Clear specific audio file
        const audioInfo = await this.get(`audio:file:${trackId}`);
        if (audioInfo && audioInfo.filePath) {
          await RNFS.unlink(audioInfo.filePath);
        }
        await this.remove(`audio:file:${trackId}`);
      } else {
        // Clear all audio files
        const exists = await RNFS.exists(this.AUDIO_CACHE_DIR);
        if (exists) {
          await RNFS.unlink(this.AUDIO_CACHE_DIR);
          await this.ensureAudioCacheDir();
        }
        await this.clearByType('audio');
      }
    } catch (error) {
      console.error('Error clearing audio cache:', error);
    }
  }

  /**
   * Cache Statistics and Management
   */
  static async getStats(): Promise<CacheStats> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(this.CACHE_PREFIX));
      
      let totalSize = 0;
      let oldestEntry = Date.now();
      let newestEntry = 0;
      let expiredCount = 0;
      const typeBreakdown: Record<string, { count: number; size: number }> = {};
      
      for (const key of cacheKeys) {
        try {
          const stored = await AsyncStorage.getItem(key);
          if (stored) {
            const { value: entry } = JSON.parse(stored);
            
            totalSize += entry.size || 0;
            oldestEntry = Math.min(oldestEntry, entry.timestamp || Date.now());
            newestEntry = Math.max(newestEntry, entry.timestamp || 0);
            
            if (Date.now() > (entry.expiry || 0)) {
              expiredCount++;
            }
            
            const type = entry.type || 'unknown';
            if (!typeBreakdown[type]) {
              typeBreakdown[type] = { count: 0, size: 0 };
            }
            typeBreakdown[type].count++;
            typeBreakdown[type].size += entry.size || 0;
          }
        } catch (error) {
          // Skip invalid entries
          continue;
        }
      }
      
      // Add audio file sizes
      try {
        const audioExists = await RNFS.exists(this.AUDIO_CACHE_DIR);
        if (audioExists) {
          const audioFiles = await RNFS.readDir(this.AUDIO_CACHE_DIR);
          let audioSize = 0;
          
          for (const file of audioFiles) {
            if (file.isFile()) {
              audioSize += file.size;
            }
          }
          
          if (!typeBreakdown.audio) {
            typeBreakdown.audio = { count: 0, size: 0 };
          }
          typeBreakdown.audio.size += audioSize;
          totalSize += audioSize;
        }
      } catch (error) {
        // Skip audio size calculation if error
      }
      
      return {
        totalSize,
        itemCount: cacheKeys.length,
        typeBreakdown,
        oldestEntry,
        newestEntry,
        expiredCount,
      };
    } catch (error) {
      console.error('Error getting cache stats:', error);
      return {
        totalSize: 0,
        itemCount: 0,
        typeBreakdown: {},
        oldestEntry: Date.now(),
        newestEntry: Date.now(),
        expiredCount: 0,
      };
    }
  }

  /**
   * Clear cache by type
   */
  static async clearByType(type: 'music' | 'vk' | 'audio' | 'config' | 'temp'): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(this.CACHE_PREFIX));
      
      const keysToRemove: string[] = [];
      
      for (const key of cacheKeys) {
        try {
          const stored = await AsyncStorage.getItem(key);
          if (stored) {
            const { value: entry } = JSON.parse(stored);
            if (entry.type === type) {
              keysToRemove.push(key);
            }
          }
        } catch (error) {
          // Skip invalid entries
          continue;
        }
      }
      
      if (keysToRemove.length > 0) {
        await AsyncStorage.multiRemove(keysToRemove);
      }
      
      // Special handling for audio files
      if (type === 'audio') {
        await this.clearAudioCache();
      }
      
      console.log(`🧹 Cleared ${keysToRemove.length} cache entries of type: ${type}`);
      appStateManager.emit('cache:cleared', type);
    } catch (error) {
      console.error(`Error clearing cache by type ${type}:`, error);
    }
  }

  /**
   * Cleanup expired entries
   */
  static async cleanupExpired(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(this.CACHE_PREFIX));
      
      const expiredKeys: string[] = [];
      const now = Date.now();
      
      for (const key of cacheKeys) {
        try {
          const stored = await AsyncStorage.getItem(key);
          if (stored) {
            const { value: entry } = JSON.parse(stored);
            if (now > (entry.expiry || 0)) {
              expiredKeys.push(key);
            }
          }
        } catch (error) {
          // Remove invalid entries
          expiredKeys.push(key);
        }
      }
      
      if (expiredKeys.length > 0) {
        await AsyncStorage.multiRemove(expiredKeys);
        console.log(`🧹 Cleaned up ${expiredKeys.length} expired cache entries`);
      }
    } catch (error) {
      console.error('Error cleaning up expired cache:', error);
    }
  }

  /**
   * Perform cache cleanup when approaching size limit
   */
  static async performCleanup(): Promise<void> {
    try {
      console.log('🧹 Performing cache cleanup...');
      
      // First, remove expired entries
      await this.cleanupExpired();
      
      // Check size again
      const stats = await this.getStats();
      if (stats.totalSize <= this.MAX_CACHE_SIZE * this.CLEANUP_THRESHOLD) {
        return;
      }
      
      // Remove oldest temp entries first
      await this.clearOldestByType('temp', 0.5);
      
      // Check again
      const newStats = await this.getStats();
      if (newStats.totalSize > this.MAX_CACHE_SIZE * this.CLEANUP_THRESHOLD) {
        // Remove oldest music entries
        await this.clearOldestByType('music', 0.3);
      }
      
      const finalStats = await this.getStats();
      console.log(`🧹 Cleanup completed. Size reduced from ${(stats.totalSize / 1024 / 1024).toFixed(2)}MB to ${(finalStats.totalSize / 1024 / 1024).toFixed(2)}MB`);
      
      appStateManager.emit('cache:cleaned', finalStats);
    } catch (error) {
      console.error('Error performing cache cleanup:', error);
    }
  }

  /**
   * Clear oldest entries of a specific type
   */
  private static async clearOldestByType(type: string, percentage: number): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(this.CACHE_PREFIX));
      
      const entries: { key: string; timestamp: number }[] = [];
      
      for (const key of cacheKeys) {
        try {
          const stored = await AsyncStorage.getItem(key);
          if (stored) {
            const { value: entry } = JSON.parse(stored);
            if (entry.type === type) {
              entries.push({ key, timestamp: entry.timestamp || 0 });
            }
          }
        } catch (error) {
          continue;
        }
      }
      
      // Sort by timestamp (oldest first)
      entries.sort((a, b) => a.timestamp - b.timestamp);
      
      // Remove oldest percentage
      const countToRemove = Math.floor(entries.length * percentage);
      const keysToRemove = entries.slice(0, countToRemove).map(e => e.key);
      
      if (keysToRemove.length > 0) {
        await AsyncStorage.multiRemove(keysToRemove);
        console.log(`🗑️ Removed ${keysToRemove.length} oldest ${type} entries`);
      }
    } catch (error) {
      console.error(`Error clearing oldest ${type} entries:`, error);
    }
  }

  /**
   * Clear all cache
   */
  static async clearAll(): Promise<void> {
    try {
      await appStateManager.clearCache();
      await this.clearAudioCache();
      
      console.log('🧹 All cache cleared');
      appStateManager.emit('cache:cleared', 'all');
    } catch (error) {
      console.error('Error clearing all cache:', error);
    }
  }

  /**
   * Utility methods
   */
  private static async ensureAudioCacheDir(): Promise<void> {
    try {
      const exists = await RNFS.exists(this.AUDIO_CACHE_DIR);
      if (!exists) {
        await RNFS.mkdir(this.AUDIO_CACHE_DIR);
        console.log('📁 Audio cache directory created');
      }
    } catch (error) {
      console.error('Error creating audio cache directory:', error);
    }
  }

  private static async loadCacheMetadata(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(this.CACHE_PREFIX));
      console.log(`📊 Loaded ${cacheKeys.length} cache entries`);
    } catch (error) {
      console.error('Error loading cache metadata:', error);
    }
  }

  /**
   * Format cache size for display
   */
  static formatSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  }

  /**
   * Get cache age in human readable format
   */
  static formatAge(timestamp: number): string {
    const now = Date.now();
    const diff = now - timestamp;
    
    const minutes = Math.floor(diff / (60 * 1000));
    const hours = Math.floor(diff / (60 * 60 * 1000));
    const days = Math.floor(diff / (24 * 60 * 60 * 1000));
    
    if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    return 'Just now';
  }
}

// Export convenience functions
export const cacheManager = CacheManager;