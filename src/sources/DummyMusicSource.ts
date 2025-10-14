import { MusicSource, MusicTrack, AuthCredentials, SearchOptions, ListOptions, MusicSourceCapabilities } from './MusicSource';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * DummyMusicSource - A reference implementation showing how to create a music source
 * 
 * This is a template/example implementation that demonstrates:
 * - How to extend the MusicSource base class
 * - Required method implementations
 * - Authentication flow structure
 * - Search and library functionality patterns
 * - Error handling approaches
 * 
 * Use this as a reference when creating new music sources like Spotify, Apple Music, etc.
 */
export default class DummyMusicSource extends MusicSource {
  readonly name = 'dummy';
  readonly displayName = 'Dummy Music';
  readonly capabilities: MusicSourceCapabilities = {
    supportsAuth: true,
    supportsSearch: true,
    supportsLibrary: true,
    supportsPlaylists: false,
    requiresAuth: true,
  };

  private readonly CREDENTIALS_KEY = 'dummy_music_credentials';

  // Authentication Methods
  async isAuthenticated(): Promise<boolean> {
    try {
      // Check if we have stored credentials
      const credentials = await this.getStoredCredentials();
      
      // In a real implementation, you might verify the token is still valid
      // by making a test API call
      if (credentials?.token) {
        console.log(`${this.displayName}: Found stored authentication`);
        return this.validateAuth(credentials);
      }
      
      return false;
    } catch (error) {
      console.error(`${this.displayName}: Error checking authentication:`, error);
      return false;
    }
  }

  async authenticate(): Promise<AuthCredentials | null> {
    try {
      console.log(`${this.displayName}: Starting authentication process`);
      
      // In a real implementation, you would:
      // 1. Open OAuth flow or redirect to login
      // 2. Handle the callback with authorization code
      // 3. Exchange code for access tokens
      
      // For demo purposes, we'll simulate successful authentication
      const dummyCredentials: AuthCredentials = {
        token: `dummy_access_token_${Date.now()}`,
        refreshToken: `dummy_refresh_token_${Date.now()}`,
        expiresAt: Date.now() + (24 * 60 * 60 * 1000), // 24 hours from now
        userId: 'dummy_user_123',
        metadata: {
          authenticated_at: new Date().toISOString(),
          source: this.name,
        }
      };
      
      await this.saveCredentials(dummyCredentials);
      console.log(`${this.displayName}: Authentication successful`);
      return dummyCredentials;
    } catch (error) {
      console.error(`${this.displayName}: Authentication error:`, error);
      return null;
    }
  }

  async logout(): Promise<void> {
    try {
      console.log(`${this.displayName}: Logging out`);
      
      // In a real implementation, you might revoke tokens with the API
      await AsyncStorage.removeItem(this.CREDENTIALS_KEY);
      
      console.log(`${this.displayName}: Logout successful`);
    } catch (error) {
      console.error(`${this.displayName}: Error during logout:`, error);
      throw error;
    }
  }

  getAuthUrl(): string {
    // In a real implementation, this would be the OAuth authorization URL
    return `https://dummy-music-api.com/oauth/authorize?client_id=dummy_client&response_type=code&redirect_uri=dummy://callback&scope=read_library,read_user`;
  }

  // Credential Management (Private Helper Methods)
  private async getStoredCredentials(): Promise<AuthCredentials | null> {
    try {
      const stored = await AsyncStorage.getItem(this.CREDENTIALS_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
      return null;
    } catch (error) {
      console.error(`${this.displayName}: Error loading credentials:`, error);
      return null;
    }
  }

  private async saveCredentials(credentials: AuthCredentials): Promise<void> {
    try {
      await AsyncStorage.setItem(this.CREDENTIALS_KEY, JSON.stringify(credentials));
      console.log(`${this.displayName}: Credentials saved successfully`);
    } catch (error) {
      console.error(`${this.displayName}: Error saving credentials:`, error);
      throw error;
    }
  }

  async refreshAuthentication(): Promise<boolean> {
    try {
      const credentials = await this.getStoredCredentials();
      
      if (!credentials?.refreshToken) {
        console.log(`${this.displayName}: No refresh token available`);
        return false;
      }
      
      // In a real implementation, you would use the refresh token
      // to get a new access token from the API
      console.log(`${this.displayName}: Refreshing authentication...`);
      
      // Simulate successful refresh
      const refreshedCredentials = {
        ...credentials,
        token: `refreshed_${Date.now()}`,
        expiresAt: Date.now() + (24 * 60 * 60 * 1000),
      };
      
      await this.saveCredentials(refreshedCredentials);
      console.log(`${this.displayName}: Authentication refreshed successfully`);
      return true;
    } catch (error) {
      console.error(`${this.displayName}: Error refreshing authentication:`, error);
      return false;
    }
  }

  // Search Methods
  async search(options: SearchOptions): Promise<MusicTrack[]> {
    try {
      console.log(`${this.displayName}: Searching for "${options.query}"`);
      
      // Check authentication first
      const isAuth = await this.isAuthenticated();
      if (!isAuth) {
        throw new Error('Not authenticated');
      }
      
      // In a real implementation, you would make API calls to search
      // Here we'll return dummy results based on the query
      const dummyResults: MusicTrack[] = [];
      const limit = Math.min(options.limit || 20, 50);
      
      for (let i = 1; i <= limit; i++) {
        const track = this.createTrack({
          sourceId: `dummy_track_${i}`,
          title: `${options.query} - Result ${i}`,
          artist: `Dummy Artist ${i}`,
          album: `Demo Album ${Math.ceil(i / 5)}`,
          duration: 180 + (i * 15), // 3-15 minutes
          url: `https://dummy-music-api.com/track/${i}.mp3`,
          artwork: `https://dummy-music-api.com/artwork/${i}.jpg`,
          metadata: {
            popularity: Math.floor(Math.random() * 100),
            explicit: i % 7 === 0, // Every 7th track is explicit
            preview_url: `https://dummy-music-api.com/preview/${i}.mp3`,
            external_urls: {
              dummy_music: `https://dummy-music-app.com/track/${i}`,
            },
          },
        });
        
        dummyResults.push(track);
      }
      
      console.log(`${this.displayName}: Found ${dummyResults.length} search results`);
      return dummyResults;
    } catch (error) {
      console.error(`${this.displayName}: Search error:`, error);
      throw new Error(`Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Library Methods
  async getUserLibrary(options?: ListOptions): Promise<MusicTrack[]> {
    try {
      console.log(`${this.displayName}: Fetching user library`);
      
      // Check authentication first
      const isAuth = await this.isAuthenticated();
      if (!isAuth) {
        throw new Error('Not authenticated');
      }
      
      // In a real implementation, you would fetch the user's saved/liked tracks
      // Here we'll return a dummy library
      const libraryTracks: MusicTrack[] = [];
      
      // Generate some dummy library tracks
      const libraryArtists = [
        'Demo Band', 'Test Orchestra', 'Sample Singers', 'Mock Musicians', 
        'Placeholder Players', 'Example Ensemble', 'Reference Rockers'
      ];
      
      const albumNames = [
        'Greatest Hits', 'Live Album', 'Studio Sessions', 'Acoustic Collection',
        'Remix Edition', 'Classic Tracks', 'New Releases'
      ];
      
      for (let i = 1; i <= 25; i++) {
        const artist = libraryArtists[i % libraryArtists.length];
        const album = albumNames[i % albumNames.length];
        
        const track = this.createTrack({
          sourceId: `library_track_${i}`,
          title: `My Favorite Song ${i}`,
          artist: artist,
          album: album,
          duration: 200 + (i * 10),
          url: `https://dummy-music-api.com/library/track/${i}.mp3`,
          artwork: `https://dummy-music-api.com/library/artwork/${i}.jpg`,
          metadata: {
            added_at: new Date(Date.now() - (i * 24 * 60 * 60 * 1000)).toISOString(),
            play_count: Math.floor(Math.random() * 100),
            last_played: new Date(Date.now() - (Math.random() * 30 * 24 * 60 * 60 * 1000)).toISOString(),
          },
        });
        
        libraryTracks.push(track);
      }
      
      console.log(`${this.displayName}: Retrieved ${libraryTracks.length} library tracks`);
      return libraryTracks;
    } catch (error) {
      console.error(`${this.displayName}: Error fetching user library:`, error);
      throw new Error(`Failed to fetch library: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Utility Methods (examples of additional functionality)
  
  /**
   * Get popular/trending tracks (example of additional API endpoint)
   */
  async getTrendingTracks(limit: number = 20): Promise<MusicTrack[]> {
    try {
      console.log(`${this.displayName}: Fetching trending tracks`);
      
      const isAuth = await this.isAuthenticated();
      if (!isAuth) {
        throw new Error('Not authenticated');
      }
      
      const trendingTracks: MusicTrack[] = [];
      
      for (let i = 1; i <= limit; i++) {
        const track = this.createTrack({
          sourceId: `trending_track_${i}`,
          title: `Trending Hit #${i}`,
          artist: `Popular Artist ${i}`,
          album: 'Chart Toppers',
          duration: 210,
          url: `https://dummy-music-api.com/trending/track/${i}.mp3`,
          artwork: `https://dummy-music-api.com/trending/artwork/${i}.jpg`,
          metadata: {
            chart_position: i,
            trend_score: 100 - i,
            streams: 1000000 - (i * 50000),
          },
        });
        
        trendingTracks.push(track);
      }
      
      console.log(`${this.displayName}: Retrieved ${trendingTracks.length} trending tracks`);
      return trendingTracks;
    } catch (error) {
      console.error(`${this.displayName}: Error fetching trending tracks:`, error);
      throw error;
    }
  }

  /**
   * Example of how to handle API rate limits and retries
   */
  private async makeApiCall(endpoint: string, options?: any): Promise<any> {
    const maxRetries = 3;
    let lastError;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`${this.displayName}: API call attempt ${attempt} to ${endpoint}`);
        
        // In a real implementation, you would make the actual HTTP request here
        // Example: const response = await fetch(endpoint, options);
        
        // Simulate API response
        await new Promise<void>(resolve => setTimeout(resolve, 100 * attempt)); // Simulate network delay
        
        // Simulate occasional rate limit (for demo)
        if (Math.random() < 0.1 && attempt < maxRetries) {
          throw new Error('Rate limit exceeded');
        }
        
        return { success: true, data: {} };
      } catch (error) {
        lastError = error;
        console.log(`${this.displayName}: API call attempt ${attempt} failed:`, error);
        
        if (attempt < maxRetries) {
          const backoffDelay = Math.pow(2, attempt) * 1000; // Exponential backoff
          console.log(`${this.displayName}: Retrying in ${backoffDelay}ms...`);
          await new Promise<void>(resolve => setTimeout(resolve, backoffDelay));
        }
      }
    }
    
    throw new Error(`API call failed after ${maxRetries} attempts: ${lastError}`);
  }
}