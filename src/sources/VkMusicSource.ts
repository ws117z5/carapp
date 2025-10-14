import AsyncStorage from '@react-native-async-storage/async-storage';
import MusicSource, { 
  MusicTrack, 
  AuthCredentials, 
  SearchOptions, 
  ListOptions,
  MusicSourceCapabilities 
} from './MusicSource';
import { 
  fetchVkMusicWithSession, 
  searchVkMusicViaScraping, 
  initSession 
} from '../vkApi';
import { log } from '../services/NativeLoggingService';

const VK_AUTH_STORAGE_KEY = 'vk_session_data';

export class VkMusicSource extends MusicSource {
  readonly name = 'vk';
  readonly displayName = 'VK Music';
  readonly capabilities: MusicSourceCapabilities = {
    supportsSearch: true,
    supportsLibrary: true,
    supportsPlaylists: false,
    supportsAuth: true,
    requiresAuth: true
  };

  // Override validateAuth to handle both token and cookie-based sessions
  protected validateAuth(credentials: any): boolean {
    if (!credentials) return false;
    
    // Check for token-based authentication
    if (credentials.token && (!credentials.expiresAt || Date.now() <= credentials.expiresAt)) {
      return true;
    }
    
    // Check for cookie-based authentication (VK uses cookies)
    if (credentials.cookies && typeof credentials.cookies === 'string' && credentials.cookies.length > 0) {
      return true;
    }
    
    // Check for session data with cookies
    if (credentials.hasCookies || (credentials.metadata && credentials.metadata.cookies)) {
      return true;
    }
    
    return false;
  }

  async isAuthenticated(): Promise<boolean> {
    log.debug('Checking VK authentication status', 'VK_AUTH');
    
    try {
      const sessionData = await AsyncStorage.getItem(VK_AUTH_STORAGE_KEY);
      if (!sessionData) {
        log.info('No VK session data found in storage', 'VK_AUTH');
        await log.event('VKAuthCheck', { authenticated: false, reason: 'no_session_data' });
        return false;
      }

      const credentials = JSON.parse(sessionData);
      log.debug('VK session data retrieved from storage', 'VK_AUTH');
      
      const isValid = this.validateAuth(credentials);
      log.info(`VK authentication validation result: ${isValid}`, 'VK_AUTH');
      
      await log.event('VKAuthCheck', { 
        authenticated: isValid, 
        userId: credentials.userId || credentials.user_id,
        hasToken: !!credentials.token,
        hasCookies: !!(credentials.cookies || credentials.hasCookies),
        expiresAt: credentials.expiresAt 
      });
      
      return isValid;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      log.error('VK auth check failed', 'VK_AUTH', error instanceof Error ? error : new Error(errorMessage));
      await log.event('VKAuthError', { error: errorMessage, operation: 'isAuthenticated' });
      return false;
    }
  }

  //todo if no session data load auth logic from vkoauth
  //add event emmiter onauth on authfail 
  async authenticate(): Promise<AuthCredentials | null> {
    // This would typically redirect to VK OAuth or show login screen
    // For now, we'll return the stored session if available
    log.info('Starting VK authentication process', 'VK_AUTH');
    
    try {
      const sessionData = await AsyncStorage.getItem(VK_AUTH_STORAGE_KEY);
      if (sessionData) {
        log.debug('Found existing VK session data', 'VK_AUTH');
        const credentials = JSON.parse(sessionData);
        
        if (this.validateAuth(credentials)) {
          // Initialize VK session
          log.debug('Initializing VK session', 'VK_AUTH');
          initSession(credentials);
          
          log.info('VK authentication successful with stored credentials', 'VK_AUTH');
          await log.event('VKAuthSuccess', { 
            userId: credentials.userId,
            method: 'stored_session',
            expiresAt: credentials.expiresAt 
          });
          
          return credentials;
        } else {
          log.warn('Stored VK credentials are invalid or expired', 'VK_AUTH');
          await log.event('VKAuthFailed', { reason: 'invalid_stored_credentials' });
        }
      } else {
        log.info('No stored VK session found, authentication required', 'VK_AUTH');
        await log.event('VKAuthRequired', { reason: 'no_stored_session' });
      }
      return null;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      log.error('VK authentication failed', 'VK_AUTH', error instanceof Error ? error : new Error(errorMessage));
      await log.event('VKAuthError', { error: errorMessage, operation: 'authenticate' });
      return null;
    }
  }

  async logout(): Promise<void> {
    log.info('Starting VK logout process', 'VK_AUTH');
    
    try {
      await AsyncStorage.removeItem(VK_AUTH_STORAGE_KEY);
      log.info('VK logged out successfully', 'VK_AUTH');
      await log.event('VKLogout', { success: true });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      log.error('VK logout failed', 'VK_AUTH', error instanceof Error ? error : new Error(errorMessage));
      await log.event('VKLogoutError', { error: errorMessage });
    }
  }

  getAuthUrl(): string {
    log.debug('Generating VK OAuth URL', 'VK_AUTH');
    
    // VK OAuth URL - this would be used for web-based authentication
    const clientId = 'your_vk_client_id';
    const redirectUri = 'your_redirect_uri';
    const scope = 'audio,offline';
    
    const authUrl = `https://oauth.vk.com/authorize?client_id=${clientId}&display=mobile&redirect_uri=${redirectUri}&scope=${scope}&response_type=token&v=5.131`;
    
    log.info('VK OAuth URL generated', 'VK_AUTH');
    log.event('VKAuthUrlGenerated', { clientId, scope, redirectUri });
    
    return authUrl;
  }

  async search(options: SearchOptions): Promise<MusicTrack[]> {
    const startTime = Date.now();
    log.info(`Starting VK music search for: "${options.query}"`, 'VK_SEARCH');
    
    const isAuth = await this.isAuthenticated();
    if (!isAuth) {
      log.error('VK authentication required for search', 'VK_SEARCH');
      await log.event('VKSearchError', { error: 'authentication_required', query: options.query });
      throw new Error('VK authentication required for search');
    }

    try {
      // Get current session for search
      const sessionData = await AsyncStorage.getItem(VK_AUTH_STORAGE_KEY);
      if (!sessionData) {
        log.error('No VK session available for search', 'VK_SEARCH');
        await log.event('VKSearchError', { error: 'no_session_data', query: options.query });
        throw new Error('No VK session available');
      }

      log.debug('Retrieved VK session for search', 'VK_SEARCH');
      const session = JSON.parse(sessionData);
      
      log.debug(`Performing VK music search via scraping for query: "${options.query}"`, 'VK_SEARCH');
      await log.network('POST', 'VK_MUSIC_SEARCH', 0, 0); // Will be updated when we get response
      
      // For cookie-based sessions, pass the entire session object as JSON string
      const sessionForSearch = session.token ? session.token : JSON.stringify(session);
      const rawTracks = await searchVkMusicViaScraping(sessionForSearch, options.query);
      
      const tracks = rawTracks.map(track => this.createTrack({
        id: track.id || track.aid,
        title: track.title,
        artist: track.artist,
        duration: track.duration,
        url: track.url,
        ...track
      }));
      
      const duration = Date.now() - startTime;
      log.info(`VK search completed successfully. Found ${tracks.length} tracks in ${duration}ms`, 'VK_SEARCH');
      
      await log.performance('VKMusicSearch', duration, { 
        query: options.query,
        resultCount: tracks.length 
      });
      
      await log.event('VKSearchSuccess', { 
        query: options.query,
        resultCount: tracks.length,
        duration 
      });
      
      return tracks;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      log.error(`VK search failed for query: "${options.query}"`, 'VK_SEARCH', error instanceof Error ? error : new Error(errorMessage));
      
      await log.event('VKSearchError', { 
        error: errorMessage, 
        query: options.query,
        duration 
      });
      
      throw error;
    }
  }

  async getUserLibrary(options?: ListOptions): Promise<MusicTrack[]> {
    const startTime = Date.now();
    log.info('Starting VK user library fetch', 'VK_LIBRARY');
    
    const isAuth = await this.isAuthenticated();
    if (!isAuth) {
      log.error('VK authentication required for library access', 'VK_LIBRARY');
      await log.event('VKLibraryError', { error: 'authentication_required' });
      throw new Error('VK authentication required for library access');
    }

    try {
      log.debug('Fetching VK music library with current session', 'VK_LIBRARY');
      await log.network('GET', 'VK_USER_LIBRARY', 0, 0); // Will be updated when we get response
      
      const rawTracks = await fetchVkMusicWithSession();
      
      const tracks = rawTracks.map(track => this.createTrack({
        id: track.id || track.aid,
        title: track.title,
        artist: track.artist,
        duration: track.duration,
        url: track.url,
        ...track
      }));
      
      const duration = Date.now() - startTime;
      log.info(`VK library fetch completed successfully. Found ${tracks.length} tracks in ${duration}ms`, 'VK_LIBRARY');
      
      await log.performance('VKLibraryFetch', duration, { 
        trackCount: tracks.length,
        options 
      });
      
      await log.event('VKLibrarySuccess', { 
        trackCount: tracks.length,
        duration 
      });
      
      return tracks;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      log.error('VK library fetch failed', 'VK_LIBRARY', error instanceof Error ? error : new Error(errorMessage));
      
      await log.event('VKLibraryError', { 
        error: errorMessage,
        duration 
      });
      
      throw error;
    }
  }

  // VK-specific helper methods
  async saveSession(sessionData: any): Promise<void> {
    log.info('Saving VK session data to storage', 'VK_SESSION');
    
    try {
      const credentials: AuthCredentials = {
        token: sessionData.token || sessionData.access_token,
        userId: sessionData.userId || sessionData.user_id,
        expiresAt: sessionData.expiresAt || (Date.now() + 24 * 60 * 60 * 1000), // 24 hours default
        metadata: sessionData
      };

      log.debug('Structured VK credentials for storage', 'VK_SESSION');
      
      await AsyncStorage.setItem(VK_AUTH_STORAGE_KEY, JSON.stringify(credentials));
      
      log.info('VK session saved successfully', 'VK_SESSION');
      await log.event('VKSessionSaved', { 
        userId: credentials.userId,
        expiresAt: credentials.expiresAt,
        hasToken: !!credentials.token 
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      log.error('Failed to save VK session', 'VK_SESSION', error instanceof Error ? error : new Error(errorMessage));
      await log.event('VKSessionSaveError', { error: errorMessage });
      throw error;
    }
  }

  async getStoredSession(): Promise<any | null> {
    log.debug('Retrieving stored VK session from AsyncStorage', 'VK_SESSION');
    
    try {
      const sessionData = await AsyncStorage.getItem(VK_AUTH_STORAGE_KEY);
      const session = sessionData ? JSON.parse(sessionData) : null;
      
      if (session) {
        log.debug('VK session retrieved from storage', 'VK_SESSION');
        await log.event('VKSessionRetrieved', { 
          hasSession: true,
          userId: session.userId,
          expiresAt: session.expiresAt 
        });
      } else {
        log.debug('No VK session found in storage', 'VK_SESSION');
        await log.event('VKSessionRetrieved', { hasSession: false });
      }
      
      return session;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      log.error('Failed to get VK session from storage', 'VK_SESSION', error instanceof Error ? error : new Error(errorMessage));
      await log.event('VKSessionRetrieveError', { error: errorMessage });
      return null;
    }
  }
}

export default VkMusicSource;