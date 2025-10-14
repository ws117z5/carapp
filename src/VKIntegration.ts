// VK Integration - Main Export File
// This file consolidates all VK-related functionality for easy importing

// Core VK API functionality
import {
  // Session management
  VkSessionInfo,
  initSession,
  initSessionFromStorage,
  getVkSessionInfo,
  isVkSessionValid,
  
  // Music processing
  processVKMusicList,
  fetchVkMusicWithSession,
  reloadAndProcessAudios,
  
  // Search functionality
  searchVkMusicViaScraping,
  fetchVkMusicViaScraping,
  fetchVkMusic,
  
  // Track utilities
  countPlayableSongs,
  isValidVkTrack,
  getVkTrackId,
  normalizeVkTrack,
  
  // Cache management
  getCacheSize,
  clearMusicCache,
  preloadTrackAudio,
  isTrackCached,
  getCachedTrackUrl,
  
  // Headers and utilities
  getVkHeaders,
  
  // Organized utility objects
  VkCacheUtils,
  VkSessionUtils,
  VkTrackUtils,
  VkApiUtils,
} from './vkApi';

export {
  // Session management
  VkSessionInfo,
  initSession,
  initSessionFromStorage,
  getVkSessionInfo,
  isVkSessionValid,
  
  // Music processing
  processVKMusicList,
  fetchVkMusicWithSession,
  reloadAndProcessAudios,
  
  // Search functionality
  searchVkMusicViaScraping,
  fetchVkMusicViaScraping,
  fetchVkMusic,
  
  // Track utilities
  countPlayableSongs,
  isValidVkTrack,
  getVkTrackId,
  normalizeVkTrack,
  
  // Cache management
  getCacheSize,
  clearMusicCache,
  preloadTrackAudio,
  isTrackCached,
  getCachedTrackUrl,
  
  // Headers and utilities
  getVkHeaders,
  
  // Organized utility objects
  VkCacheUtils,
  VkSessionUtils,
  VkTrackUtils,
  VkApiUtils,
};

// OAuth Screen and session management
import VKOAuthScreenComponent, {
  processVKMusic,
  loadSessionFromStorage,
  clearSessionFromStorage,
  VK_CONSTANTS,
  isVKSessionValid,
  extractVKSessionInfo,
} from './VKOAuthScreen';

export {
  VKOAuthScreenComponent as VKOAuthScreen,
  processVKMusic,
  loadSessionFromStorage,
  clearSessionFromStorage,
  VK_CONSTANTS,
  isVKSessionValid,
  extractVKSessionInfo,
};

// Music Source Integration
import VkMusicSourceClass from './sources/VkMusicSource';
import DummyMusicSourceClass from './sources/DummyMusicSource';
import { musicSourceFactory } from './sources/MusicSourceFactory';

export {
  VkMusicSourceClass as VkMusicSource,
  DummyMusicSourceClass as DummyMusicSource,
  musicSourceFactory,
};

export {
  MusicSource,
  type MusicTrack,
  type AuthCredentials,
  type SearchOptions,
  type ListOptions,
  type MusicSourceCapabilities,
} from './sources/MusicSource';

// Re-export cache configuration for advanced users
export { CACHE_CONFIG } from './CacheConfig';

/**
 * Quick Start Guide:
 * 
 * 1. Authentication:
 *    import { VKOAuthScreen, loadSessionFromStorage } from './VKIntegration';
 * 
 * 2. Music Processing:
 *    import { processVKMusic, fetchVkMusicWithSession } from './VKIntegration';
 * 
 * 3. Music Source Factory (Recommended):
 *    import { musicSourceFactory } from './VKIntegration';
 *    const vkSource = musicSourceFactory.getSource('vk');
 * 
 * 4. Cache Management:
 *    import { VkCacheUtils } from './VKIntegration';
 * 
 * 5. Session Management:
 *    import { VkSessionUtils } from './VKIntegration';
 */

// Default export provides the most commonly used functionality
export default {
  // Components
  VKOAuthScreen: VKOAuthScreenComponent,
  
  // Session
  loadSessionFromStorage,
  clearSessionFromStorage,
  isVKSessionValid,
  
  // Music
  processVKMusic,
  fetchVkMusicWithSession,
  
  // Factory
  musicSourceFactory,
  
  // Constants
  VK_CONSTANTS,
};