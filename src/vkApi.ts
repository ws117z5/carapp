import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RNFS from 'react-native-fs';
import { CACHE_CONFIG } from './CacheConfig';

// Cache utility functions
class AudioCache {
  static async initializeCache(): Promise<void> {
    try {
      // Create audio cache directory if it doesn't exist
      const dirExists = await RNFS.exists(CACHE_CONFIG.AUDIO_CACHE_DIR);
      if (!dirExists) {
        await RNFS.mkdir(CACHE_CONFIG.AUDIO_CACHE_DIR);
        console.log('Created audio cache directory');
      }
    } catch (error) {
      console.error('Error initializing cache:', error);
    }
  }

  static async getCachedTracks(cacheKey: string): Promise<any[] | null> {
    try {
      const cacheData = await AsyncStorage.getItem(`${CACHE_CONFIG.TRACKS_CACHE_KEY}_${cacheKey}`);
      if (!cacheData) return null;

      const parsed = JSON.parse(cacheData);
      
      // If permanent cache is enabled, skip expiry check
      if (!CACHE_CONFIG.PERMANENT_CACHE) {
        const now = Date.now();
        
        // Check if cache is expired (only if not permanent)
        if (CACHE_CONFIG.CACHE_EXPIRY_HOURS > 0 && 
            now - parsed.timestamp > CACHE_CONFIG.CACHE_EXPIRY_HOURS * 60 * 60 * 1000) {
          await AsyncStorage.removeItem(`${CACHE_CONFIG.TRACKS_CACHE_KEY}_${cacheKey}`);
          console.log(`Cache expired for ${cacheKey}, removed`);
          return null;
        }
      }

      console.log(`Found cached tracks for ${cacheKey}:`, parsed.tracks.length);
      return parsed.tracks;
    } catch (error) {
      console.error('Error getting cached tracks:', error);
      return null;
    }
  }

  static async setCachedTracks(cacheKey: string, tracks: any[]): Promise<void> {
    try {
      const cacheData = {
        timestamp: Date.now(),
        tracks: tracks
      };
      await AsyncStorage.setItem(`${CACHE_CONFIG.TRACKS_CACHE_KEY}_${cacheKey}`, JSON.stringify(cacheData));
      console.log(`Cached ${tracks.length} tracks for ${cacheKey}`);
    } catch (error) {
      console.error('Error caching tracks:', error);
    }
  }

  static async getCachedAudioFile(trackId: string): Promise<string | null> {
    try {
      const filePath = `${CACHE_CONFIG.AUDIO_CACHE_DIR}/${trackId}.m4a`;
      const exists = await RNFS.exists(filePath);
      if (exists) {
        console.log(`Found cached audio file for track ${trackId}`);
        return `file://${filePath}`;
      }
      return null;
    } catch (error) {
      console.error('Error checking cached audio file:', error);
      return null;
    }
  }

  static async cacheAudioFile(trackId: string, audioUrl: string): Promise<string | null> {
    try {
      const filePath = `${CACHE_CONFIG.AUDIO_CACHE_DIR}/${trackId}.m4a`;
      
      // Check if file already exists
      const exists = await RNFS.exists(filePath);
      if (exists) {
        return `file://${filePath}`;
      }

      console.log(`Downloading and caching audio for track ${trackId}`);
      
      // Download the audio file
      const downloadResult = await RNFS.downloadFile({
        fromUrl: audioUrl,
        toFile: filePath,
        headers: getHeaders({
              'Accept': '*/*',
            }),
        background: true,
        discretionary: true,
        cacheable: false,
      }).promise;

      if (downloadResult.statusCode === 200) {
        console.log(`Successfully cached audio file for track ${trackId}`);
        return `file://${filePath}`;
      } else {
        console.error(`Failed to download audio file for track ${trackId}:`, downloadResult.statusCode);
        return null;
      }
    } catch (error) {
      console.error('Error caching audio file:', error);
      return null;
    }
  }

  static async cacheAudioChunks(trackId: string, chunks: string[]): Promise<string[]> {
    try {
      const chunkDir = `${CACHE_CONFIG.AUDIO_CACHE_DIR}/${trackId}_chunks`;
      
      // Create chunk directory
      const dirExists = await RNFS.exists(chunkDir);
      if (!dirExists) {
        await RNFS.mkdir(chunkDir);
      }

      const cachedChunks: string[] = [];
      
      for (let i = 0; i < chunks.length; i++) {
        const chunkUrl = chunks[i];
        const chunkPath = `${chunkDir}/chunk_${i}.ts`;
        
        // Check if chunk already exists
        const exists = await RNFS.exists(chunkPath);
        if (exists) {
          cachedChunks.push(`file://${chunkPath}`);
          continue;
        }

        try {
          // Download chunk
          const downloadResult = await RNFS.downloadFile({
            fromUrl: chunkUrl,
            toFile: chunkPath,
            headers: getHeaders({
              'Accept': '*/*',
            }),
            background: true,
            discretionary: true,
            cacheable: false,
          }).promise;

          if (downloadResult.statusCode === 200) {
            cachedChunks.push(`file://${chunkPath}`);
          } else {
            console.error(`Failed to download chunk ${i} for track ${trackId}`);
            cachedChunks.push(chunkUrl); // Fallback to original URL
          }
        } catch (error) {
          console.error(`Error downloading chunk ${i} for track ${trackId}:`, error);
          cachedChunks.push(chunkUrl); // Fallback to original URL
        }
      }

      console.log(`Cached ${cachedChunks.length} chunks for track ${trackId}`);
      return cachedChunks;
    } catch (error) {
      console.error('Error caching audio chunks:', error);
      return chunks; // Return original chunks as fallback
    }
  }

  static async getCacheSize(): Promise<number> {
    try {
      const files = await RNFS.readDir(CACHE_CONFIG.AUDIO_CACHE_DIR);
      let totalSize = 0;
      
      for (const file of files) {
        totalSize += file.size;
      }
      
      return totalSize / (1024 * 1024); // Convert to MB
    } catch (error) {
      console.error('Error calculating cache size:', error);
      return 0;
    }
  }

  static async clearCache(): Promise<void> {
    try {
      // Clear AsyncStorage cache
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith(CACHE_CONFIG.TRACKS_CACHE_KEY));
      await AsyncStorage.multiRemove(cacheKeys);
      
      // Clear audio files
      const exists = await RNFS.exists(CACHE_CONFIG.AUDIO_CACHE_DIR);
      if (exists) {
        await RNFS.unlink(CACHE_CONFIG.AUDIO_CACHE_DIR);
        await RNFS.mkdir(CACHE_CONFIG.AUDIO_CACHE_DIR);
      }
      
      console.log('Cache cleared successfully');
    } catch (error) {
      console.error('Error clearing cache:', error);
    }
  }

  static async manageCacheSize(): Promise<void> {
    try {
      const cacheSize = await this.getCacheSize();
      if (cacheSize > CACHE_CONFIG.MAX_CACHE_SIZE_MB) {
        console.log(`Cache size (${cacheSize}MB) exceeds limit (${CACHE_CONFIG.MAX_CACHE_SIZE_MB}MB), cleaning up...`);
        
        // Get all files with their stats
        const files = await RNFS.readDir(CACHE_CONFIG.AUDIO_CACHE_DIR);
        
        // Sort by modification time (oldest first)
        files.sort((a, b) => {
          const aTime = a.mtime ? new Date(a.mtime).getTime() : 0;
          const bTime = b.mtime ? new Date(b.mtime).getTime() : 0;
          return aTime - bTime;
        });
        
        // Remove files until we're under the limit
        let currentSize = cacheSize;
        for (const file of files) {
          if (currentSize <= CACHE_CONFIG.MAX_CACHE_SIZE_MB * 0.8) break; // Keep 20% buffer
          
          await RNFS.unlink(file.path);
          currentSize -= file.size / (1024 * 1024);
          console.log(`Removed cached file: ${file.name}`);
        }
      }
    } catch (error) {
      console.error('Error managing cache size:', error);
    }
  }

}

// Initialize cache on module load
AudioCache.initializeCache();


//https://vk.com/al_page.php?act=seen -> get statsMeta.id for al_id
//https://vk.com/al_audio.php add request param al_id -> get payload[1][1] -> parse data-section-id=($PUldVA8FR0RzSVNUUlEFAzQKBVQZFlJEfFpFVA0WUVRwWVpOAgMW)
//https://vk.com/audio?act=load_catalog_section add request param section_id -> get payload[1][1].playlist
//ok here we have a list of tracks
//now we need to send request to https://vk.com/al_audio.php?act=reload_audios with param audio_ids
// that will have tracks.owner_id + '_' + tracks.id + '_', comma separated
//this will return an extended list of tracks with direct links to m3u8 files links that we will have to parse again
//the initial link will have audio_api_unavailable.mp3?<code> in it that we have to give to m3u8liker function to get the real link
//after that we parse the m3u8 to get all chunks of the audio and cashe them for storage/playback

var r: string | string[] = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMN0PQRSTUVWXYZO123456789+/=";

interface Track {
  id: number;
  owner_id: number;
  title: string;
  artist: number;

  duration?: number; 
  url?: string;
  originalUrl?: string;
  imageUrl?: string;

  m38u8Data?: string;

  audioChunks?: any[];
  
  // Caching properties
  cachedUrl?: string;
  isCached?: boolean;
}

interface VkSessionInfo {
  headers?: any;
  alId?: string;
  qid?: string;
  section_id?: string;
  block_ids?: string[];
  rawTracks?: any[];
  nextFrom?: string;
  done: boolean;
  owner_id?: string;
}

var defaultHeaders = {
  'Cookie': '',
  'User-Agent': '',
  'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8',
  'X-Requested-With': 'XMLHttpRequest',
  'Accept': 'application/json, text/javascript, */*; q=0.01',
  'Accept-Language': 'en-US,en;q=0.9,ru-RU;q=0.8,ru;q=0.7',
  'Accept-Encoding': 'gzip, deflate, br, zstd',
};

export var VkSessionInfo: VkSessionInfo = {
  done: false,
};

// Add recursion protection
let preloadDepth = 0;
const MAX_PRELOAD_DEPTH = 3;

const getHeaders = (extraHeaders: any = {}) => {
  return { ...defaultHeaders, ...extraHeaders };
}

export const initSession = (sessionData: any): any => {
  const sessionInfo = typeof sessionData === 'string' ? JSON.parse(sessionData) : sessionData;

  defaultHeaders['Cookie'] = sessionInfo.cookies || '';
  defaultHeaders['User-Agent'] = sessionInfo.userAgent || 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1';;
  VkSessionInfo.headers = defaultHeaders;

  // Reset VkSessionInfo state to force re-initialization
  VkSessionInfo.done = false;
  preloadDepth = 0;
  
  return sessionInfo;
}

// Function to initialize session from storage
export const initSessionFromStorage = async (): Promise<any | null> => {
  try {
    const { loadSessionFromStorage } = await import('./VKOAuthScreen');
    return await loadSessionFromStorage();
  } catch (error) {
    console.error('Error initializing session from storage:', error);
    return null;
  }
}

const deobfuscator = (e: any, t: any): any => {
      let n = e.length;
      if (n) {
          const a = function(e: any, t: any) {
              const n = e.length
                , a = [];
              if (n) {
                  let e = n;
                  for (t = Math.abs(t); e--; )
                      t = (n * (e + 1) ^ t + e) % n,
                      a[e] = t
              }
              return a
          }(e, t);
          let r = 0;
          for (e = e.split(""); ++r < n; )
              e[r] = e.splice(a[n - 1 - r], 1, e[r])[0];
          e = e.join("")
      }
      return e
  }

const converter = (e: any, t: any, vkid:any): any => {
  return deobfuscator(e, t ^ vkid);
}

const m3u8liker = (e: any, vkid:any):any => {
  let t, n, a: string = e.split("?extra=")[1].split("#"), r: string|string[] = "" === a[1] ? "" : idformer(a[1]);
  if (a = idformer(a[0]), "string" != typeof r || !a)
      return e;

  r = (typeof r === 'string') ? r.split(String.fromCharCode(9)) : [];
  let c = r.length;

  for (; c--; ) {
    n = r[c].split(String.fromCharCode(11));
    t = n.splice(0, 1, a)[0];

      a = converter(n[0], n[1], vkid)
  }
  if (a && "http" === a.substr(0, 4))
      return a
}

const idformer = (e: any): any => {
    if (!e || e.length % 4 == 1)
        return !1;
    let t = 0, n, a = 0, s = 0, c = "";
    for (; n = e.charAt(s++); )
        n = r.indexOf(n),
        ~n && (t = a % 4 ? 64 * t + n : n,
        a++ % 4) && (c += String.fromCharCode(255 & t >> (-2 * a & 6)));
    return c
}


const vk_query_rand = (e: number, t: number) => {
  return Math.random() * (t - e + 1) + e
}

const generateQueryId = () => {
  return vk_query_rand(-9223372035, 9223372035).toFixed(0).concat(vk_query_rand(0, 999999999).toFixed(0))
};

// VK Audio reloading and processing
export async function reloadAndProcessAudios(audioIds: string, tracksMap: Map<number, number>): Promise<any[]> {
  try {
    console.log('Reloading audios for IDs:', audioIds);
    
    const response = await fetch('https://vk.com/al_audio.php?act=reload_audios', {
      method: 'POST',
      headers: VkSessionInfo.headers || defaultHeaders,
      body: `al=1&audio_ids=${audioIds}`
    });
    
    if (!response.ok) {
      throw new Error(`Reload audios request failed: ${response.status}`);
    }
    
    const responseJson = await response.json();
    console.log('reload_audios response:', responseJson);
    
    // Extract audio data using JSON path: payload[1]
    const audioData = responseJson['payload'][1][0] || [];
    if (!Array.isArray(audioData)) {
      throw new Error('Invalid audio data format in response');
    }
    
    console.log('Found audio data entries:', audioData.length);
    
    // Process each audio entry with m3u8liker
    const processedAudios: Track[] = [];
    
    for (const audio of audioData) {
      if (Array.isArray(audio) && audio.length >= 6) {
        const [id, ownerId, url, title, artist, duration] = audio;
        
        if (url && title && artist) {
          let processedUrl = url;
          
          // Apply m3u8liker processing if URL contains audio_api_unavailable
          if (url.includes('audio_api_unavailable')) {
            try {
              // Set vk.id to the current song's ID for the converter function
              processedUrl = m3u8liker(url, parseInt(ownerId));
              console.log(`Processed URL for "${artist} - ${title}" (ID: ${id}):`, processedUrl);
            } catch (e) {
              console.error(`Error processing URL for "${artist} - ${title}":`, e);
            }
          }
          
          const next: number = processedAudios.push({
            id: parseInt(id),
            owner_id: parseInt(ownerId),
            title: title.trim(),
            artist: artist.trim(),
            duration: duration || 0,
            url: processedUrl,
            originalUrl: url,
          });

          tracksMap.set(parseInt(id), next - 1);
        }
      }
    }
    
    console.log('Processed audios:', processedAudios.length);
    return processedAudios;
    
  } catch (error) {
    console.error('Error reloading and processing audios:', error);
    throw error;
  }
}

// Main function to process VK music list
export async function processVKMusicList(audioIds?: string[]): Promise<any[]> {
  try {
    console.log('Starting VK music processing...');
    let musicList = [];
    // If no audio IDs provided, first get the music list to extract IDs
    if (!audioIds || audioIds.length === 0) {
      console.log('No audio IDs provided, fetching music list first...');
      musicList = await fetchVkMusicWithSession();
    }
    
    // Reload and process the audios
    //const processedAudios = await reloadAndProcessAudios(audioIds);
    
    //console.log('VK music processing completed:', processedAudios.length, 'tracks');
    return musicList;
  } catch (error) {
    console.error('Error processing VK music list:', error);
    throw error;
  }
}


// VK Direct access functions
export async function fetchVkMusicWithSession(sessionData?: any): Promise<any[]> {
  try {
    console.log('Fetching VK music with session data...');
    
    // If sessionData provided, initialize it, otherwise assume already initialized
    if (sessionData) {
      initSession(sessionData);
    }
    
    // Check if headers are properly set
    if (!defaultHeaders['Cookie'] || defaultHeaders['Cookie'] === '') {
      throw new Error('No session initialized. Please call initSession() or loadSessionFromStorage() first.');
    }
    
    // Create cache key based on current session (using cookie hash)
    const cacheKey = `music_session_${defaultHeaders['Cookie'] ? defaultHeaders['Cookie'].substring(0, 10) : 'default'}`;
    
    // Step 0: Check for cached tracks first
    const cachedTracks = await AudioCache.getCachedTracks(cacheKey);
    if (cachedTracks && cachedTracks.length > 0) {
      console.log('Using cached tracks:', cachedTracks.length);
      
      // Check for cached audio files and update URLs
      await Promise.all(cachedTracks.map(async (track) => {
        const trackId = `${track.owner_id}_${track.id}`;
        const cachedAudioFile = await AudioCache.getCachedAudioFile(trackId);
        if (cachedAudioFile) {
          track.cachedUrl = cachedAudioFile;
          track.isCached = true;
        }
      }));
      
      return cachedTracks;
    }
    
    // Follow the VK API sequence:
    // 1. Get tracks via internal API
    // 2. Extract audio IDs 
    // 3. Reload audios to get direct links
    // 4. Process m3u8 links and chunks
    // 5. Cache the results
    
    // Step 1: Get initial track list
    const tracks = await fetchVkMusicViaInternalApi();
    console.log('Extracted tracks via API:', tracks.length);
    
    if (tracks.length === 0) {
      return tracks;
    }
    
    // Step 2: Extract audio IDs for reload_audios
    const audioIdRequests: string[] = [];
    let currentStr = '';
    for (const track of tracks) {
      currentStr += `${track.owner_id}_${track.id}_`;
      if (currentStr.length > 600) {
        audioIdRequests.push(currentStr);
        currentStr = '';
      } else {
        currentStr += ',';
      }
    }
    console.log('Audio IDs for reload:', audioIdRequests.length);

    
    var tracksMap: Map<number, number> = new Map<number, number>();
    var processedTracks: Track[] = [];

    for (const ids_concated of audioIdRequests) {
      processedTracks = processedTracks.concat(await reloadAndProcessAudios(ids_concated, tracksMap));
    }
    
    // Step 3: Reload audios to get direct m3u8 links
    //const processedTracks = await reloadAndProcessAudios(sessionInfo, audioIdRequests, pipeline);
    console.log('Processed tracks with direct links:', processedTracks.length);
    
    // Step 4: For each track with m3u8 URL, fetch and parse chunks
    await Promise.all(processedTracks.map(async (track) => {
      const trackId = `${track.owner_id}_${track.id}`;
      
      if (track.url && /\.m3u8(\?|$)/.test(track.url)) {
        // Check if audio chunks are already cached
        const cachedAudioFile = await AudioCache.getCachedAudioFile(trackId);
        if (cachedAudioFile) {
          track.cachedUrl = cachedAudioFile;
          track.isCached = true;
          track.audioChunks = [];
          console.log(`Using cached audio for: ${track.artist} - ${track.title}`);
        } else {
          // Fetch chunks and cache them
          const chunks = await fetchM3u8Chunks(track.url);
          track.audioChunks = await AudioCache.cacheAudioChunks(trackId, chunks);
          console.log(`Fetched and cached ${track.audioChunks.length} chunks for: ${track.artist} - ${track.title}`);
          
          // Try to cache the complete audio file if it's a direct URL
          if (track.url && !track.url.includes('m3u8')) {
            const cachedUrl = await AudioCache.cacheAudioFile(trackId, track.url);
            if (cachedUrl) {
              track.cachedUrl = cachedUrl;
              track.isCached = true;
            }
          }
        }
      } else {
        track.audioChunks = [];
      }
    }));
    
    // Cache the processed tracks
    await AudioCache.setCachedTracks(cacheKey, processedTracks);
    
    // Manage cache size
    await AudioCache.manageCacheSize();
    
    return processedTracks;
  } catch (error) {
    console.error('Error fetching VK music:', error);
    throw error;
  }
}

async function preloadForSessionInfo(): Promise<VkSessionInfo> {
    // Protection against infinite recursion
    preloadDepth++;
    if (preloadDepth > MAX_PRELOAD_DEPTH) {
        preloadDepth = 0;
        throw new Error(`Maximum preload depth exceeded (${MAX_PRELOAD_DEPTH}). Preventing stack overflow.`);
    }

    try {
    console.log(`Step 1: Getting stats meta ID from al_jobs.php... (depth: ${preloadDepth})`);
    
    // Step 1: Get statsMeta.id for al_id
    const pageResponse = await fetch('https://vk.com/al_jobs.php', {
      method: 'POST',
      headers: defaultHeaders,
      body: `act=get_by_section&al=1&section=feed`
    });

    if (!pageResponse.ok) {
      throw new Error(`al_jobs.php request failed: ${pageResponse.status}`);
    }
    
    const pageJson = await pageResponse.json();
    console.log('al_page.php response:', pageJson);
    
    // Extract al_id using JSON path: statsMeta.id
    if (!pageJson['statsMeta'] || pageJson['statsMeta']['id'] == 'undefined') {
      throw new Error('Could not find statsMeta.id in page response');
    }

    let alId = pageJson['statsMeta']['id']
    
    console.log('Found al_id:', pageJson['statsMeta']['id']);
    
    // Step 2: Get audio section data using al_id
    console.log('Step 2: Getting section data from al_audio.php...');
    
    const audioResponse = await fetch('https://vk.com/al_audio.php', {
      method: 'POST',
      headers: defaultHeaders,
      body: `al=1&al_id=${alId}&__query=audios${alId}&_ref=left_nav&_smt=audio:4`
    });
    
    if (!audioResponse.ok) {
      throw new Error(`al_audio.php request failed: ${audioResponse.status}`);
    }
    
    const audioJson = await audioResponse.json();
    console.log('al_audio.php response:', audioJson);
    
    //Extract section_id using JSON path: payload[1][1] -> parse data-section-id
    const htmlContent = (checkPayload(audioJson)) ? audioJson['payload'][1][1] : null;
    if (!htmlContent || typeof htmlContent !== 'string') {
      throw new Error('Could not find HTML content in audio response');
    }
    
    // Match data-section-id with or without quotes around the value
    const sectionMatch = audioJson['payload'][1][1].match(/data-section-id=([^\s>"]+)/);
    if (!sectionMatch) {
      throw new Error('Could not find section_id in HTML content');
    }
    
    // Extract the section ID - remove quotes if present
    let sectionId = sectionMatch[1];
    if (sectionId.startsWith('"') && sectionId.endsWith('"')) {
      sectionId = sectionId.slice(1, -1);
    }
    console.log('Found section_id:', sectionId);
    
    // Step 3: Load catalog section to get playlist
    console.log('Step 3: Loading catalog section...');
    
    const catalogResponse = await fetch('https://vk.com/audio?act=load_catalog_section', {
      method: 'POST',
      headers: defaultHeaders,
      body: `al=1&section_id=${sectionId}&_smt=audio:1`
    });

    if (!catalogResponse.ok) {
      throw new Error(`Catalog section request failed: ${catalogResponse.status}`);
    }
    
    const catalogJson = await catalogResponse.json();
    console.log('catalog response:', catalogJson);
    
    // Extract playlist using JSON path: payload[1][1].playlist
    const playlistData = (checkPayload(catalogJson)) ? catalogJson['payload'][1][1] : [];
    if (!playlistData.playlist || !Array.isArray(playlistData.playlist.list)) {
      throw new Error('Could not find playlist in catalog response');
    }

    const ownerId = playlistData['ownerId'];
    const BlockIds = playlistData['blockIds'];
    const qid = playlistData['qid'];

    const nextFrom = playlistData['nextFrom'] && playlistData['nextFrom'] !== '' ? playlistData['nextFrom'] : playlistData['next_from'] ;
    const playlist = playlistData.playlist['list'];
    sectionId = playlistData.playlist['id'];
    
    VkSessionInfo.alId = alId;
    VkSessionInfo.section_id = sectionId;
    VkSessionInfo.block_ids = BlockIds;
    VkSessionInfo.rawTracks = playlist;
    VkSessionInfo.nextFrom = nextFrom;
    VkSessionInfo.qid = qid;
    VkSessionInfo.owner_id = ownerId;
    VkSessionInfo.done = true;

    // Reset recursion depth on successful completion
    preloadDepth = 0;
    return VkSessionInfo;

  } catch (error) {
    // Reset recursion depth on error
    preloadDepth = 0;
    console.error('Error in VK preload API sequence:', error);
    throw error;
  }
}

// Implement VK internal API sequence for music fetching
async function fetchVkMusicViaInternalApi(): Promise<any[]> {
  try {
    if (!VkSessionInfo.done) {
      console.log('VkSessionInfo not ready, initializing...');
      VkSessionInfo = await preloadForSessionInfo();
    }

    // Step 4: Load additional sections if next_from is present
    console.log('Step 4: Loading additional sections if next_from is present...');

    var i = 0;
    const limiter = 3;

    var nextFrom = VkSessionInfo.nextFrom || '';
    var playlist = VkSessionInfo.rawTracks || [];

    while (nextFrom != '' && i < limiter) {
      const catalogResponse = await fetch('https://vk.com/audio?act=load_catalog_section', {
        method: 'POST',
        headers: VkSessionInfo.headers || defaultHeaders,
        body: `al=1&section_id=${VkSessionInfo.section_id}&_smt=audio:1&start_from=${nextFrom}`
      });
      let catalogJson = await catalogResponse.json();
      console.log('catalog response:', catalogJson);

      // Update nextFrom for the next iteration
      const playlistData = (checkPayload(catalogJson)) ? catalogJson['payload'][1][1] : [];
      nextFrom = playlistData['next_from'] && playlistData['next_from'] !== '' ? playlistData['next_from'] : '';

      if (playlistData['playlist']['list'] && playlistData['playlist']['list'].length > 0) {
        playlist = playlist.concat(playlistData['playlist']['list']);
      }
      i++;
    }

    const tracks: any[] = [];
    playlist.forEach((track: any, index: number) => {
      if (track && Array.isArray(track) && track.length >= 6) {
        // VK track format: [id, owner_id, url, title, artist, duration, ...]
        const [id, ownerId, url, title, artist, duration] = track;
        if (title && artist) {
          tracks.push({
            id: id || index,
            owner_id: ownerId || 0,
            title: title.trim(),
            artist: artist.trim(),
            duration: duration || 0,
            url: url || '',
            source: 'vk'
          });
        }
      }
    });
    
    console.log('Extracted tracks from playlist:', tracks.length);
    return tracks;
    
  } catch (error) {
    console.error('Error in VK internal API sequence:', error);
    throw error;
  }
}


const checkPayload = (responseJson: any) => {
  return responseJson['payload'] && responseJson['payload'][1] && responseJson['payload'][1][1]
}


export async function searchVkMusicViaScraping(sessionData: string, query: string): Promise<any[]> {
  try {
    // Initialize session with provided data if needed
    if (sessionData) {
      initSession(sessionData);
    }
    
    if (!VkSessionInfo || !VkSessionInfo.done) {
      console.log('VkSessionInfo not ready for search, initializing...');
      VkSessionInfo = await preloadForSessionInfo();
    }

    console.log('Searching VK music via scraping for query:', query);

    const headers = getHeaders({ ...VkSessionInfo.headers, ...{
      'referer': `https://vk.com/audios2623877?q=${query}`,
    }});
    
    const response = await fetch('https://vk.com/audio?act=section', {
        method: 'POST',
        headers: headers,
        body: `_smt=audio:6&al=1&claim=0&is_layer=0&owner_id=${VkSessionInfo.owner_id}&q=${query}&query_id=${generateQueryId()}&section=search`
      });

    if (!response.ok) {
      throw new Error(`Search failed: ${response.status}`);
    }

    const responseJson = await response.json();


    if (!checkPayload(responseJson) || !responseJson['payload'][1][1]['playlists']) {
      throw new Error('Invalid search response format');
    }

    const results = responseJson['payload'][1][1]['playlists'][0]['list'] || [];

    const tracks: any[] = [];
    results.forEach((track: any, index: number) => {
      if (track && Array.isArray(track) && track.length >= 6) {
        // VK track format: [id, owner_id, url, title, artist, duration, ...]
        const [id, ownerId, url, title, artist, duration] = track;
        if (title && artist) {
          tracks.push({
            id: id || index,
            owner_id: ownerId || 0,
            title: title.trim(),
            artist: artist.trim(),
            duration: duration || 0,
            url: url || '',
          });
        }
      }
    });
    
    console.log('Search results found:', tracks.length);
    return tracks;
  } catch (error) {
    console.error('Search scraping error:', error);
    throw error;
  }
}

// Fetch and parse m3u8 playlist, return array of chunk URLs
async function fetchM3u8Chunks(m3u8Url: string): Promise<string[]> {
  try {
    const response = await fetch(m3u8Url);
    if (!response.ok) throw new Error(`Failed to fetch m3u8: ${response.status}`);
    const text = await response.text();
    // Parse lines that are not comments and end with .ts or .aac or .mp3 (chunk files)
    return text
      .split('\n')
      .map(line => line.trim())
      .filter(line => line && !line.startsWith('#') && /\.(ts|aac|mp3|m4a)(\?.*)?$/.test(line));
  } catch (e) {
    console.error('Error fetching/parsing m3u8:', m3u8Url, e);
    return [];
  }
}

export async function fetchVkMusicViaScraping(sessionData: string): Promise<any[]> {
  try {
    // Initialize session from provided data
    let sessionInfo: any;
    try {
      sessionInfo = typeof sessionData === 'string' ? JSON.parse(sessionData) : sessionData;
    } catch (e) {
      // If parsing fails, treat as raw cookies
      sessionInfo = { cookies: sessionData };
    }

    // Initialize the session headers
    initSession(sessionInfo);

    // Use the direct VK API sequence
    return await fetchVkMusicWithSession();
  } catch (error) {
    console.error('Music scraping error:', error);
    throw error;
  }
}

// Legacy API functions (kept for backward compatibility but will use scraping)
export async function fetchVkMusic(accessToken: string): Promise<any[]> {
  return fetchVkMusicViaScraping(accessToken);
}

export async function countPlayableSongs(songs: any[]): Promise<number> {
  let playableCount = 0;
  
  for (const song of songs) {
    if (song.url && song.url !== '') {
      try {
        // Direct test
        const response = await fetch(song.url, { method: 'HEAD' });
        if (response.ok) {
          playableCount++;
        }
      } catch (error) {
        // Continue counting, ignore individual errors
      }
    }
  }
  
  return playableCount;
}

// Public cache management functions
export async function getCacheSize(): Promise<number> {
  return await AudioCache.getCacheSize();
}

export async function clearMusicCache(): Promise<void> {
  return await AudioCache.clearCache();
}

export async function preloadTrackAudio(track: any): Promise<string | null> {
  const trackId = `${track.owner_id}_${track.id}`;
  
  // Check if already cached
  const cachedFile = await AudioCache.getCachedAudioFile(trackId);
  if (cachedFile) {
    return cachedFile;
  }
  
  // Cache the audio file
  if (track.url) {
    return await AudioCache.cacheAudioFile(trackId, track.url);
  }
  
  return null;
}

export async function isTrackCached(track: any): Promise<boolean> {
  const trackId = `${track.owner_id}_${track.id}`;
  const cachedFile = await AudioCache.getCachedAudioFile(trackId);
  return cachedFile !== null;
}

export async function getCachedTrackUrl(track: any): Promise<string | null> {
  const trackId = `${track.owner_id}_${track.id}`;
  return await AudioCache.getCachedAudioFile(trackId);
}

// Additional VK API utilities for external use

/**
 * Get current VK session information
 */
export function getVkSessionInfo() {
  return VkSessionInfo;
}

/**
 * Check if VK session is valid and not expired
 */
export function isVkSessionValid(): boolean {
  return VkSessionInfo.headers?.Cookie && 
         VkSessionInfo.headers.Cookie.length > 0 &&
         !VkSessionInfo.done;
}

/**
 * Get VK API headers for making authenticated requests
 */
export function getVkHeaders(additionalHeaders: Record<string, string> = {}): Record<string, string> {
  return getHeaders(additionalHeaders);
}

/**
 * Validate VK track object structure
 */
export function isValidVkTrack(track: any): boolean {
  return track && 
         (track.id || track.aid) && 
         track.owner_id !== undefined &&
         track.title && 
         track.artist;
}

/**
 * Extract track ID from VK track object
 */
export function getVkTrackId(track: any): string {
  return track.id || track.aid || `${track.owner_id}_${track.title}`;
}

/**
 * Convert VK track to standardized format
 */
export function normalizeVkTrack(track: any): any {
  return {
    id: getVkTrackId(track),
    sourceId: track.id || track.aid,
    owner_id: track.owner_id,
    title: track.title || 'Unknown Title',
    artist: track.artist || 'Unknown Artist',
    duration: track.duration || 0,
    url: track.url || '',
    access_key: track.access_key,
    source: 'vk',
    timestamp: Date.now()
  };
}

/**
 * Cache management utilities
 */
export const VkCacheUtils = {
  AudioCache,
  getCacheSize,
  clearMusicCache,
  preloadTrackAudio,
  isTrackCached,
  getCachedTrackUrl
};

/**
 * Session management utilities  
 */
export const VkSessionUtils = {
  initSession,
  initSessionFromStorage,
  getVkSessionInfo,
  isVkSessionValid
};

/**
 * Track processing utilities
 */
export const VkTrackUtils = {
  processVKMusicList,
  reloadAndProcessAudios,
  isValidVkTrack,
  getVkTrackId,
  normalizeVkTrack,
  countPlayableSongs
};

/**
 * API utilities
 */
export const VkApiUtils = {
  fetchVkMusicWithSession,
  searchVkMusicViaScraping,
  fetchVkMusicViaScraping,
  fetchVkMusic,
  getVkHeaders
};
