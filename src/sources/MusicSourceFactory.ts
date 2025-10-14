import MusicSource from './MusicSource';
import VkMusicSource from './VkMusicSource';
import DummyMusicSource from './DummyMusicSource';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Registry for all available music sources
class MusicSourceFactory {
  private static instance: MusicSourceFactory;
  private sources: Map<string, MusicSource> = new Map();
  private activeSources: Set<string> = new Set();

  private constructor() {
    this.registerBuiltInSources();
  }

  static getInstance(): MusicSourceFactory {
    if (!MusicSourceFactory.instance) {
      MusicSourceFactory.instance = new MusicSourceFactory();
    }
    return MusicSourceFactory.instance;
  }

  private registerBuiltInSources(): void {
    // Register VK Music Source
    this.registerSource(new VkMusicSource());
    
    // Register Dummy Music Source (for reference/testing)
    this.registerSource(new DummyMusicSource());
    
    // Future sources can be added here:
    // this.registerSource(new SpotifyMusicSource());
    // this.registerSource(new AppleMusicSource());
    // this.registerSource(new YouTubeMusicSource());
  }

  registerSource(source: MusicSource): void {
    this.sources.set(source.name, source);
    console.log(`Registered music source: ${source.displayName}`);
  }

  getSource(sourceName: string): MusicSource | null {
    return this.sources.get(sourceName) || null;
  }

  getAllSources(): MusicSource[] {
    return Array.from(this.sources.values());
  }

  getAvailableSources(): MusicSource[] {
    return this.getAllSources().filter(source => 
      this.activeSources.has(source.name)
    );
  }

  async getAuthenticatedSources(): Promise<MusicSource[]> {
    const sources = this.getAllSources();
    const authenticated: MusicSource[] = [];

    for (const source of sources) {
      try {
        if (await source.isAuthenticated()) {
          authenticated.push(source);
        }
      } catch (error) {
        console.error(`Error checking auth for ${source.name}:`, error);
      }
    }

    return authenticated;
  }

  enableSource(sourceName: string): void {
    if (this.sources.has(sourceName)) {
      this.activeSources.add(sourceName);
      this.saveActiveSourcesConfig();
    }
  }

  disableSource(sourceName: string): void {
    this.activeSources.delete(sourceName);
    this.saveActiveSourcesConfig();
  }

  isSourceEnabled(sourceName: string): boolean {
    return this.activeSources.has(sourceName);
  }

  // Persistence methods
  private async saveActiveSourcesConfig(): Promise<void> {
    try {
      const config = Array.from(this.activeSources);
      await AsyncStorage.setItem('active_music_sources', JSON.stringify(config));
    } catch (error) {
      console.error('Failed to save active sources config:', error);
    }
  }

  async loadActiveSourcesConfig(): Promise<void> {
    try {
      const configData = await AsyncStorage.getItem('active_music_sources');
      if (configData) {
        const config = JSON.parse(configData);
        this.activeSources = new Set(config);
      } else {
        // Default: enable VK source
        this.activeSources.add('vk');
        this.saveActiveSourcesConfig();
      }
    } catch (error) {
      console.error('Failed to load active sources config:', error);
      // Fallback: enable VK source
      this.activeSources.add('vk');
    }
  }

  // Unified search across multiple sources
  async searchAcrossSources(query: string, limit: number = 50): Promise<{
    source: string;
    tracks: any[];
  }[]> {
    const authenticatedSources = await this.getAuthenticatedSources();
    const results: { source: string; tracks: any[] }[] = [];

    const searchPromises = authenticatedSources
      .filter(source => source.capabilities.supportsSearch)
      .map(async (source) => {
        try {
          const tracks = await source.search({ query, limit });
          return {
            source: source.name,
            tracks
          };
        } catch (error) {
          console.error(`Search failed for ${source.name}:`, error);
          return {
            source: source.name,
            tracks: []
          };
        }
      });

    const searchResults = await Promise.all(searchPromises);
    results.push(...searchResults);

    return results;
  }

  // Get combined library from all authenticated sources
  async getCombinedLibrary(): Promise<{
    source: string;
    tracks: any[];
  }[]> {
    const authenticatedSources = await this.getAuthenticatedSources();
    const results: { source: string; tracks: any[] }[] = [];

    const libraryPromises = authenticatedSources
      .filter(source => source.capabilities.supportsLibrary)
      .map(async (source) => {
        try {
          const tracks = await source.getUserLibrary();
          return {
            source: source.name,
            tracks
          };
        } catch (error) {
          console.error(`Library fetch failed for ${source.name}:`, error);
          return {
            source: source.name,
            tracks: []
          };
        }
      });

    const libraryResults = await Promise.all(libraryPromises);
    results.push(...libraryResults);

    return results;
  }
}

// Export singleton instance
export const musicSourceFactory = MusicSourceFactory.getInstance();
export default MusicSourceFactory;