// Simple UUID generator
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Base interfaces for music sources
export interface MusicTrack {
  id: string; // UUID - our internal identifier
  sourceId: string; // Source-specific ID (e.g., VK track ID)
  source: string; // Source name (e.g., 'vk', 'spotify', 'apple')
  title: string;
  artist: string;
  album?: string;
  duration?: number;
  url?: string;
  artwork?: string;
  metadata?: Record<string, any>;
}

export interface AuthCredentials {
  token?: string;
  refreshToken?: string;
  expiresAt?: number;
  userId?: string;
  metadata?: Record<string, any>;
}

export interface SearchOptions {
  query: string;
  limit?: number;
  offset?: number;
  type?: 'track' | 'album' | 'artist' | 'playlist';
}

export interface ListOptions {
  limit?: number;
  offset?: number;
  category?: string; // e.g., 'library', 'playlists', 'favorites'
}

export interface MusicSourceCapabilities {
  supportsSearch: boolean;
  supportsLibrary: boolean;
  supportsPlaylists: boolean;
  supportsAuth: boolean;
  requiresAuth: boolean;
}

// Abstract base class for music sources
export abstract class MusicSource {
  abstract readonly name: string;
  abstract readonly displayName: string;
  abstract readonly capabilities: MusicSourceCapabilities;

  // Authentication methods
  abstract isAuthenticated(): Promise<boolean>;
  abstract authenticate(): Promise<AuthCredentials | null>;
  abstract logout(): Promise<void>;
  abstract getAuthUrl?(): string;

  // Core functionality
  abstract search(options: SearchOptions): Promise<MusicTrack[]>;
  abstract getUserLibrary(options?: ListOptions): Promise<MusicTrack[]>;
  
  // Optional playlist support
  async getPlaylists?(options?: ListOptions): Promise<any[]> {
    throw new Error('Playlists not supported by this source');
  }

  // Track processing
  protected createTrack(sourceData: any): MusicTrack {
    return {
      id: generateUUID(),
      sourceId: sourceData.id || sourceData.aid || String(sourceData.sourceId),
      source: this.name,
      title: sourceData.title || 'Unknown Title',
      artist: sourceData.artist || 'Unknown Artist',
      album: sourceData.album,
      duration: sourceData.duration,
      url: sourceData.url,
      artwork: sourceData.artwork || sourceData.thumb,
      metadata: sourceData
    };
  }

  // Utility methods
  protected validateAuth(credentials: AuthCredentials | null): boolean {
    if (!credentials || !credentials.token) return false;
    if (credentials.expiresAt && Date.now() > credentials.expiresAt) return false;
    return true;
  }
}

export default MusicSource;