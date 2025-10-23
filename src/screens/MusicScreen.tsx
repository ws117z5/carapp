import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  FlatList, 
  TextInput, 
  ActivityIndicator, 
  Alert,
  RefreshControl,
  BackHandler
} from 'react-native';
import { searchVkMusicViaScraping } from '../vkApi';
import { musicSourceFactory } from '../sources/MusicSourceFactory';
import { MusicTrack } from '../sources/MusicSource';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialSVGIcon from '../icons/MaterialSVGIcon';
import { VKIcon } from '../icons';

const VK_MUSIC_STORAGE_KEY = 'vk_music_data';

// Function to load music from AsyncStorage
async function loadVkMusicFromStorage(): Promise<any[]> {
  try {
    const storedMusic = await AsyncStorage.getItem(VK_MUSIC_STORAGE_KEY);
    if (storedMusic) {
      const music = JSON.parse(storedMusic);
      console.log(`Loaded ${music.length} songs from AsyncStorage`);
      return music;
    }
    return [];
  } catch (error) {
    console.error('Error loading VK music from storage:', error);
    return [];
  }
}

interface MusicScreenProps {
  onBack: () => void; // This will open the menu
  vkToken: string;
  initialMusic?: any[];
}

const MusicScreen: React.FC<MusicScreenProps> = ({ onBack, vkToken, initialMusic = [] }) => {
  const [music, setMusic] = useState<any[]>(initialMusic);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const searchDebounceRef = React.useRef<number | null>(null);

  const displayedMusic = searchQuery ? searchResults : music;

  useEffect(() => {
    if (music.length === 0) {
      loadMusic();
    }
  }, []);

  // Handle Android back button
  useEffect(() => {
    const backAction = () => {
      onBack();
      return true; // Prevent default behavior
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [onBack]);

  const loadMusic = async () => {
    setIsLoading(true);
    try {
      const musicData = await loadVkMusicFromStorage();
      setMusic(musicData);
      if (musicData.length === 0) {
        console.log('No music found in storage. Use Connection Settings to fetch music from VK.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load music from storage');
      console.error('Error loading music from storage:', error);
    }
    setIsLoading(false);
  };


  // Debounced search effect
  useEffect(() => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }
    if (!searchQuery.trim() || searchQuery.trim().length < 3) {
      setSearchResults(searchResults);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    searchDebounceRef.current = setTimeout(() => {
      (async () => {
        try {
          // Use music source factory for cross-source search
          const searchResults = await musicSourceFactory.searchAcrossSources(searchQuery);
          // Flatten and convert MusicTrack[] to legacy format for display
          const allTracks: MusicTrack[] = [];
          searchResults.forEach(result => {
            allTracks.push(...result.tracks);
          });
          const legacyResults = allTracks.map(track => ({
            title: track.title,
            artist: track.artist,
            duration: track.duration,
            id: track.sourceId,
            aid: track.sourceId,
            artist_id: track.metadata?.artist_id,
            owner_id: track.metadata?.owner_id,
            access_key: track.metadata?.access_key,
            url: track.url,
            uuid: track.id,
            source: track.source,
          }));
          setSearchResults(legacyResults);
        } catch (error) {
          // Fallback to VK search if factory search fails
          try {
            console.log('Factory search failed, falling back to VK search');
            const results = await searchVkMusicViaScraping(vkToken, searchQuery);
            setSearchResults(results);
          } catch (vkError) {
            Alert.alert('Search Error', 'Failed to search music from all sources');
            console.error('Search error:', error, vkError);
          }
        }
        setIsSearching(false);
      })();
    }, 400);
    // Cleanup on unmount or query change
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [searchQuery]);

  // Handler for TextInput
  const handleSearchInput = (query: string) => {
    setSearchQuery(query);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadMusic(); // This now loads from AsyncStorage
    setRefreshing(false);
  };

  const renderMusicItem = ({ item, index }: { item: any; index: number }) => {
    const hasUrl = item.url && item.url !== '';
    
    return (
      <View style={styles.musicItem}>
        <View style={styles.musicInfo}>
          <Text style={styles.musicTitle} numberOfLines={2}>
            {String(item.title || 'Unknown Title')}
          </Text>
          <Text style={styles.musicArtist} numberOfLines={1}>
            {String(item.artist || 'Unknown Artist')}
          </Text>
          <View style={styles.musicMeta}>
            <Text style={styles.musicDuration}>
              {item.duration ? `${Math.floor(item.duration / 60)}:${(item.duration % 60).toString().padStart(2, '0')}` : '--:--'}
            </Text>
            <View style={[
              styles.playabilityDot,
              hasUrl ? styles.playableDot : styles.nonPlayableDot
            ]} />
            <Text style={[
              styles.playabilityText,
              hasUrl ? styles.playableText : styles.nonPlayableText
            ]}>
              {hasUrl ? 'Playable' : 'Not Available'}
            </Text>
          </View>
        </View>
        
        <TouchableOpacity 
          style={[
            styles.playButton,
            !hasUrl && styles.playButtonDisabled
          ]}
          disabled={!hasUrl}
          onPress={() => {
            if (hasUrl) {
              Alert.alert('Play', `Playing: ${item.artist} - ${item.title}`);
            }
          }}
        >
          {hasUrl ? (
            <MaterialSVGIcon name="play-arrow" size={16} color="#FFFFFF" />
          ) : (
            <MaterialSVGIcon name="block" size={16} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </View>
    );
  };

  // Memoize ListHeaderComponent to prevent FlatList remounting
  const headerComponent = React.useMemo(() => (
    <View style={styles.headerContent}>
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search music..."
          placeholderTextColor="#95a5a6"
          value={searchQuery}
          onChangeText={handleSearchInput}
          returnKeyType="search"
        />
        {isSearching && (
          <ActivityIndicator size="small" color="#6750a4" style={styles.searchLoader} />
        )}
      </View>
      <View style={styles.statsContainer}>
        <Text style={styles.statsText}>
          {searchQuery 
            ? `${String(searchResults.length)} search results`
            : `${String(music.length)} songs in library`
          }
        </Text>
        {!searchQuery && (
          <Text style={styles.playableStats}>
            {String(music.filter(item => item.url && item.url !== '').length)} playable
          </Text>
        )}
        {!searchQuery && music.length === 0 && (
          <Text style={styles.helpText}>
            Go to Connection Settings → Fetch Music from VK to populate your library
          </Text>
        )}
      </View>
    </View>
  ), [searchQuery, isSearching, searchResults.length, music.length, music]);

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      {isLoading ? (
        <>
          <ActivityIndicator size="large" color="#6750a4" />
          <Text style={styles.emptyText}>Loading your music...</Text>
        </>
      ) : searchQuery ? (
        <>
          <MaterialSVGIcon name="warning" size={48} color="#666666" />
          <Text style={styles.emptyText}>No results found</Text>
          <Text style={styles.emptySubtext}>Try different keywords</Text>
        </>
      ) : (
        <>
          <MaterialSVGIcon name="music-note" size={48} color="#666666" />
          <Text style={styles.emptyText}>No music in library</Text>
          <Text style={styles.emptySubtext}>Use Connection Settings to fetch music from VK</Text>
        </>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <MaterialSVGIcon name="settings" size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Music</Text>
          <VKIcon size={18} color="#FFFFFF" />
        </View>
      </View>

      <FlatList
        data={displayedMusic}
        renderItem={renderMusicItem}
        keyExtractor={(item, index) => {
          // Prefer a stable, unique string key
          if (item.id) return `id_${item.id}`;
          if (item.aid) return `aid_${item.aid}`;
          // fallback: use index, but this is not ideal
          return `idx_${index}`;
        }}
        ListHeaderComponent={headerComponent}
        ListEmptyComponent={renderEmpty}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#6750a4"
          />
        }
        style={styles.list}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fef7ff', // Material 3 surface container lowest
  },
  header: {
    backgroundColor: '#6750a4', // Material 3 primary
    paddingTop: 50, // Add padding from top of screen
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  backButton: {
    marginRight: 15,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 20,
    fontWeight: '500',
    fontFamily: 'System',
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '400',
    color: '#ffffff', // Material 3 on primary
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  list: {
    flex: 1,
  },
  headerContent: {
    backgroundColor: '#f7f2fa', // Material 3 surface container high
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#cac4d0', // Material 3 outline variant
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#79747e', // Material 3 outline
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1d1b20', // Material 3 on surface
    backgroundColor: '#ffffff', // Material 3 surface
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  searchLoader: {
    marginLeft: 12,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statsText: {
    fontSize: 14,
    color: '#49454f', // Material 3 on surface variant
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  playableStats: {
    fontSize: 12,
    color: '#4f8a0a', // Material 3 success green
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.4,
  },
  musicItem: {
    backgroundColor: '#f7f2fa', // Material 3 surface container high
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e8def8', // Material 3 outline variant
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  musicInfo: {
    flex: 1,
    marginRight: 16,
  },
  musicTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1d1b20', // Material 3 on surface
    marginBottom: 4,
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  musicArtist: {
    fontSize: 14,
    color: '#49454f', // Material 3 on surface variant
    marginBottom: 8,
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  musicMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  musicDuration: {
    fontSize: 12,
    color: '#79747e', // Material 3 outline
    marginRight: 8,
    fontFamily: 'System',
    letterSpacing: 0.4,
  },
  playabilityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  playableDot: {
    backgroundColor: '#4f8a0a', // Material 3 success green
  },
  nonPlayableDot: {
    backgroundColor: '#ba1a1a', // Material 3 error
  },
  playabilityText: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.4,
  },
  playableText: {
    color: '#4f8a0a', // Material 3 success green
  },
  nonPlayableText: {
    color: '#ba1a1a', // Material 3 error
  },
  playButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#6750a4', // Material 3 primary
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  playButtonDisabled: {
    backgroundColor: '#cac4d0', // Material 3 outline variant
  },
  playButtonText: {
    fontSize: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 40,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#49454f', // Material 3 on surface variant
    marginBottom: 8,
    textAlign: 'center',
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#79747e', // Material 3 outline
    textAlign: 'center',
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  helpText: {
    fontSize: 12,
    color: '#6750a4', // Material 3 primary
    textAlign: 'center',
    fontFamily: 'System',
    letterSpacing: 0.4,
    fontStyle: 'italic',
    marginTop: 8,
  },
});

export default MusicScreen;
