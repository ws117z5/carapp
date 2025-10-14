import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  FlatList, 
  SafeAreaView,
  BackHandler
} from 'react-native';
import MaterialSVGIcon from '../icons/MaterialSVGIcon';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CarIntegration from '../CarIntegration';
import { musicSourceFactory } from '../sources/MusicSourceFactory';
import { MusicTrack } from '../sources/MusicSource';

const VK_MUSIC_STORAGE_KEY = 'vk_music_data';

interface AutomotiveScreenProps {
  onBack: () => void;
  isCarConnected: boolean;
  carType: string;
}

// MusicTrack interface now imported from MusicSource

const AutomotiveScreen: React.FC<AutomotiveScreenProps> = ({ 
  onBack, 
  isCarConnected, 
  carType 
}) => {
  const [musicLibrary, setMusicLibrary] = useState<MusicTrack[]>([]);
  const [currentTrack, setCurrentTrack] = useState<MusicTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Handle Android back button
  useEffect(() => {
    const backAction = () => {
      onBack();
      return true;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );

    return () => backHandler.remove();
  }, [onBack]);

  // Load music library from AsyncStorage
  useEffect(() => {
    loadMusicLibrary();
  }, []);

  const loadMusicLibrary = async () => {
    setIsLoading(true);
    try {
      // Try to get combined library from all authenticated sources
      const libraryResults = await musicSourceFactory.getCombinedLibrary();
      
      // Flatten the results
      const allTracks: MusicTrack[] = [];
      libraryResults.forEach(result => {
        allTracks.push(...result.tracks);
      });
      
      if (allTracks.length > 0) {
        setMusicLibrary(allTracks);
        console.log(`Loaded ${allTracks.length} tracks from music sources for automotive display`);
      } else {
        // Fallback to legacy AsyncStorage
        const storedMusic = await AsyncStorage.getItem(VK_MUSIC_STORAGE_KEY);
        if (storedMusic) {
          const music = JSON.parse(storedMusic);
          // Convert legacy format to MusicTrack
          const convertedMusic: MusicTrack[] = music.map((track: any) => ({
            id: track.uuid || track.id,
            sourceId: track.id,
            source: track.source || 'vk',
            title: track.title,
            artist: track.artist,
            duration: track.duration,
            url: track.url,
            metadata: {
              artist_id: track.artist_id,
              owner_id: track.owner_id,
              access_key: track.access_key,
            }
          }));
          setMusicLibrary(convertedMusic);
          console.log(`Loaded ${convertedMusic.length} tracks from legacy storage for automotive display`);
        }
      }
    } catch (error) {
      console.error('Error loading music library:', error);
    }
    setIsLoading(false);
  };

  const handleTrackSelect = async (track: MusicTrack) => {
    setCurrentTrack(track);
    setIsPlaying(true);
    console.log(`Selected track: ${track.artist} - ${track.title}`);
    
    // Update car display if connected
    if (isCarConnected) {
      try {
        await CarIntegration.updateNowPlaying({
          title: track.title,
          artist: track.artist,
          duration: track.duration,
          url: track.url
        });
        console.log('Updated car display with current track');
      } catch (error) {
        console.error('Failed to update car display:', error);
      }
    }
    
    // TODO: Integrate with actual audio playback
    // This is where you'd integrate with react-native-sound or similar
  };

  const handlePlayPause = async () => {
    const newPlayingState = !isPlaying;
    setIsPlaying(newPlayingState);
    console.log(`${isPlaying ? 'Paused' : 'Playing'} track: ${currentTrack?.title}`);
    
    // Update car display if connected
    if (isCarConnected && currentTrack) {
      try {
        await CarIntegration.updateNowPlaying({
          ...currentTrack,
          isPlaying: newPlayingState
        });
        console.log('Updated car display play state');
      } catch (error) {
        console.error('Failed to update car display:', error);
      }
    }
    
    // TODO: Integrate with actual audio playback controls
  };

  const handleNext = () => {
    if (currentTrack && musicLibrary.length > 0) {
      const currentIndex = musicLibrary.findIndex(track => track.id === currentTrack.id);
      const nextIndex = (currentIndex + 1) % musicLibrary.length;
      setCurrentTrack(musicLibrary[nextIndex]);
      console.log(`Next track: ${musicLibrary[nextIndex].title}`);
    }
  };

  const handlePrevious = () => {
    if (currentTrack && musicLibrary.length > 0) {
      const currentIndex = musicLibrary.findIndex(track => track.id === currentTrack.id);
      const prevIndex = currentIndex > 0 ? currentIndex - 1 : musicLibrary.length - 1;
      setCurrentTrack(musicLibrary[prevIndex]);
      console.log(`Previous track: ${musicLibrary[prevIndex].title}`);
    }
  };

  const formatDuration = (duration?: number): string => {
    if (!duration) return '--:--';
    const minutes = Math.floor(duration / 60);
    const seconds = duration % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const getCarIcon = () => {
    // Using MaterialSVGIcon component instead
    return 'directions-car';
  };

  const renderTrackItem = ({ item }: { item: MusicTrack }) => (
    <TouchableOpacity 
      style={[
        styles.trackItem,
        currentTrack?.id === item.id && styles.currentTrackItem
      ]}
      onPress={() => handleTrackSelect(item)}
    >
      <View style={styles.trackInfo}>
        <Text style={styles.trackTitle} numberOfLines={1}>
          {item.title || 'Unknown Title'}
        </Text>
        <Text style={styles.trackArtist} numberOfLines={1}>
          {item.artist || 'Unknown Artist'}
        </Text>
      </View>
      <View style={styles.trackMeta}>
        <Text style={styles.trackDuration}>
          {formatDuration(item.duration)}
        </Text>
        {currentTrack?.id === item.id && (
          <MaterialSVGIcon 
            name={isPlaying ? "play-arrow" : "pause"} 
            size={16} 
            color="#6750A4" 
          />
        )}
      </View>
    </TouchableOpacity>
  );

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <View style={styles.connectionStatus}>
        <MaterialSVGIcon name="directions-car" size={24} color="#6750A4" />
        <Text style={styles.connectionText}>
          {isCarConnected ? `Connected to ${carType}` : 'Car Integration Ready'}
        </Text>
      </View>
      
      <View style={styles.libraryStats}>
        <Text style={styles.statsText}>
          {musicLibrary.length} tracks in library
        </Text>
      </View>
    </View>
  );

  const renderCurrentTrack = () => {
    if (!currentTrack) return null;

    return (
      <View style={styles.currentTrackContainer}>
        <View style={styles.currentTrackInfo}>
          <Text style={styles.currentTrackTitle} numberOfLines={1}>
            {currentTrack.title}
          </Text>
          <Text style={styles.currentTrackArtist} numberOfLines={1}>
            {currentTrack.artist}
          </Text>
        </View>
        
        <View style={styles.controlsContainer}>
          <TouchableOpacity style={styles.controlButton} onPress={handlePrevious}>
            <MaterialSVGIcon name="skip-previous" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.playPauseButton} onPress={handlePlayPause}>
            <MaterialSVGIcon 
              name={isPlaying ? "pause" : "play-arrow"} 
              size={32} 
              color="#FFFFFF" 
            />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.controlButton} onPress={handleNext}>
            <MaterialSVGIcon name="skip-next" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <MaterialSVGIcon name="music-note" size={48} color="#666666" />
      <Text style={styles.emptyTitle}>No Music Library</Text>
      <Text style={styles.emptySubtext}>
        Go to Connection Settings to fetch music from VK
      </Text>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <MaterialSVGIcon name="arrow-back" size={20} color="#FFFFFF" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Car Music</Text>
        </View>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading music library...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <MaterialSVGIcon name="arrow-back" size={20} color="#FFFFFF" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Car Music</Text>
      </View>

      <FlatList
        data={musicLibrary}
        renderItem={renderTrackItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View>
            {renderHeader()}
            {renderCurrentTrack()}
          </View>
        }
        ListEmptyComponent={renderEmpty}
        style={styles.list}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000', // Dark theme for automotive
  },
  header: {
    backgroundColor: '#1a1a1a',
    paddingTop: 10,
    paddingBottom: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 15,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  backButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '500',
    marginLeft: 5,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
  },
  headerContainer: {
    padding: 20,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  connectionStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  carIcon: {
    fontSize: 20,
    marginRight: 10,
  },
  connectionText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  libraryStats: {
    alignItems: 'center',
  },
  statsText: {
    color: '#cccccc',
    fontSize: 14,
  },
  currentTrackContainer: {
    backgroundColor: '#2a2a2a',
    margin: 20,
    borderRadius: 12,
    padding: 20,
  },
  currentTrackInfo: {
    alignItems: 'center',
    marginBottom: 20,
  },
  currentTrackTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 5,
    textAlign: 'center',
  },
  currentTrackArtist: {
    color: '#cccccc',
    fontSize: 14,
    textAlign: 'center',
  },
  controlsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButton: {
    padding: 15,
    marginHorizontal: 20,
  },
  controlButtonText: {
    fontSize: 24,
  },
  playPauseButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 30,
    padding: 15,
    marginHorizontal: 10,
  },
  playPauseButtonText: {
    fontSize: 28,
  },
  list: {
    flex: 1,
  },
  trackItem: {
    backgroundColor: '#2a2a2a',
    marginHorizontal: 20,
    marginVertical: 5,
    borderRadius: 8,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  currentTrackItem: {
    backgroundColor: '#3a4f3a',
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  trackInfo: {
    flex: 1,
    marginRight: 15,
  },
  trackTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 3,
  },
  trackArtist: {
    color: '#cccccc',
    fontSize: 14,
  },
  trackMeta: {
    alignItems: 'flex-end',
  },
  trackDuration: {
    color: '#999999',
    fontSize: 12,
    marginBottom: 3,
  },
  nowPlayingIndicator: {
    fontSize: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 20,
  },
  emptyTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 10,
    textAlign: 'center',
  },
  emptySubtext: {
    color: '#cccccc',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 16,
  },
});

export default AutomotiveScreen;