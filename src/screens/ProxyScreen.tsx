import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ScrollView, TextInput, ActivityIndicator, BackHandler, Modal } from 'react-native';
import { WebView } from 'react-native-webview';
import { countPlayableSongs, fetchVkMusicWithSession } from '../vkApi';
import { musicSourceFactory } from '../sources/MusicSourceFactory';
import MusicSource from '../sources/MusicSource';
import MaterialSVGIcon from '../icons/MaterialSVGIcon';

import AsyncStorage from '@react-native-async-storage/async-storage';

interface ProxyScreenProps {
  onBack: () => void;
  vkMusic: any[];
  onMusicFetched?: () => Promise<void>;
}

// Simple proxy storage functions
const PROXY_URL_STORAGE_KEY = 'vkApi_proxyUrl';
const VK_MUSIC_STORAGE_KEY = 'vk_music_data';
const SELECTED_MUSIC_SOURCE_KEY = 'selected_music_source';
const MUSIC_SOURCE_CONFIG_KEY = 'music_source_config';

export async function setProxyUrl(url: string): Promise<void> {
  try {
    await AsyncStorage.setItem(PROXY_URL_STORAGE_KEY, url);
  } catch (error) {
    console.error('Error saving proxy URL:', error);
  }
}

export async function getProxyUrl(): Promise<string> {
  try {
    const storedUrl = await AsyncStorage.getItem(PROXY_URL_STORAGE_KEY);
    return storedUrl || '';
  } catch (error) {
    console.error('Error loading proxy URL:', error);
    return '';
  }
}

// Music source configuration functions
export async function setSelectedMusicSource(sourceName: string): Promise<void> {
  try {
    await AsyncStorage.setItem(SELECTED_MUSIC_SOURCE_KEY, sourceName);
    console.log(`Selected music source set to: ${sourceName}`);
  } catch (error) {
    console.error('Error saving selected music source:', error);
  }
}

export async function getSelectedMusicSource(): Promise<string> {
  try {
    const storedSource = await AsyncStorage.getItem(SELECTED_MUSIC_SOURCE_KEY);
    return storedSource || 'vk'; // Default to VK
  } catch (error) {
    console.error('Error loading selected music source:', error);
    return 'vk';
  }
}

export async function setMusicSourceConfig(config: Record<string, any>): Promise<void> {
  try {
    await AsyncStorage.setItem(MUSIC_SOURCE_CONFIG_KEY, JSON.stringify(config));
    console.log('Music source configuration saved:', config);
  } catch (error) {
    console.error('Error saving music source config:', error);
  }
}

export async function getMusicSourceConfig(): Promise<Record<string, any>> {
  try {
    const storedConfig = await AsyncStorage.getItem(MUSIC_SOURCE_CONFIG_KEY);
    if (storedConfig) {
      return JSON.parse(storedConfig);
    }
    return {
      autoFetch: true,
      cacheEnabled: true,
      preferredQuality: 'high',
      crossSourceSearch: true
    };
  } catch (error) {
    console.error('Error loading music source config:', error);
    return {
      autoFetch: true,
      cacheEnabled: true,
      preferredQuality: 'high',
      crossSourceSearch: true
    };
  }
}

export async function saveVkMusicToStorage(music: any[]): Promise<void> {
  try {
    // Add source information and UUIDs to tracks
    const enrichedMusic = music.map(track => ({
      ...track,
      id: track.id || generateTrackUUID(),
      sourceId: track.aid || track.id || track.sourceId,
      source: 'vk',
      cached_at: Date.now()
    }));
    
    await AsyncStorage.setItem(VK_MUSIC_STORAGE_KEY, JSON.stringify(enrichedMusic));
    console.log(`Saved ${enrichedMusic.length} songs to AsyncStorage with source info`);
  } catch (error) {
    console.error('Error saving VK music to storage:', error);
    throw error;
  }
}

// Generate UUID for tracks
function generateTrackUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export async function loadVkMusicFromStorage(): Promise<any[]> {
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

export async function testProxyConnection(): Promise<boolean> {
  try {
    // Test direct VK access
    const response = await fetch('https://vk.com/', {
      method: 'HEAD',
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1'
      }
    });
    return response.ok;
  } catch (error) {
    console.error('Connection test failed:', error);
    return false;
  }
}

const ProxyScreen: React.FC<ProxyScreenProps> = ({ onBack, vkMusic, onMusicFetched }) => {
  const [proxyUrl, setProxyUrlState] = useState(''); // Default to empty for direct access
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [playableCount, setPlayableCount] = useState<number | null>(null);
  const [isCountingSongs, setIsCountingSongs] = useState(false);
  const [isFetchingMusic, setIsFetchingMusic] = useState(false);
  const [storedMusicCount, setStoredMusicCount] = useState(0);
  const [availableSources, setAvailableSources] = useState<string[]>([]);
  const [authenticatedSources, setAuthenticatedSources] = useState<string[]>([]);
  const [selectedSource, setSelectedSource] = useState<string>('vk');
  const [showVkWebview, setShowVkWebview] = useState(false);

  useEffect(() => {
    const loadProxyUrl = async () => {
      const storedUrl = await getProxyUrl();
      setProxyUrlState(storedUrl);
    };
    const loadStoredMusicCount = async () => {
      const storedMusic = await loadVkMusicFromStorage();
      setStoredMusicCount(storedMusic.length);
    };
    const loadMusicSources = async () => {
      const sources = musicSourceFactory.getAvailableSources();
      const sourceNames = sources.map(source => source.name);
      setAvailableSources(sourceNames);
      
      const authStates = await Promise.all(
        sourceNames.map(async (sourceName) => {
          const source = musicSourceFactory.getSource(sourceName);
          return source ? await source.isAuthenticated() : false;
        })
      );
      
      const authenticated = sourceNames.filter((_, index) => authStates[index]);
      setAuthenticatedSources(authenticated);
    };
    
    const loadSelectedSource = async () => {
      const storedSource = await getSelectedMusicSource();
      setSelectedSource(storedSource);
      console.log(`Loaded selected music source: ${storedSource}`);
    };
    
    loadProxyUrl();
    loadStoredMusicCount();
    loadMusicSources();
    loadSelectedSource();
    testConnection();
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

  const testConnection = async () => {
    setIsTestingConnection(true);
    try {
      const connected = await testProxyConnection();
      setIsConnected(connected);
    } catch (error) {
      setIsConnected(false);
    }
    setIsTestingConnection(false);
  };

  const saveProxyUrl = () => {
    // Allow empty proxy URL for direct access
    if (proxyUrl.trim() === '') {
      setProxyUrl('');
      Alert.alert('Success', 'Configuration saved - using direct VK access');
      testConnection();
      return;
    }

    // Validate URL if provided
    try {
      new URL(proxyUrl);
    } catch (error) {
      Alert.alert('Error', 'Please enter a valid URL (e.g., https://your-proxy.com) or leave empty for direct access');
      return;
    }

    setProxyUrl(proxyUrl);
    Alert.alert('Success', 'Proxy URL saved successfully');
    testConnection();
  };

  const countPlayable = async () => {
    if (vkMusic.length === 0) {
      Alert.alert('No Music', 'No VK music available to test');
      return;
    }

    setIsCountingSongs(true);
    try {
      const count = await countPlayableSongs(vkMusic);
      setPlayableCount(count);
    } catch (error) {
      Alert.alert('Error', 'Failed to check playable songs');
    }
    setIsCountingSongs(false);
  };

  const fetchMusicFromSource = async (sourceName: string) => {
    setIsFetchingMusic(true);
    try {
      const source = musicSourceFactory.getSource(sourceName);
      if (!source) {
        throw new Error(`Music source '${sourceName}' not found`);
      }

      console.log(`Fetching music from ${source.displayName}...`);
      
      // Check authentication
      const isAuth = await source.isAuthenticated();
      if (!isAuth) {
        throw new Error(`Not authenticated with ${source.displayName}`);
      }

      // Fetch library
      const musicData = await source.getUserLibrary();
      console.log(`Fetched ${musicData.length} songs from ${source.displayName}`);
      
      // Convert to legacy format and save to AsyncStorage
      const legacyFormat = musicData.map(track => ({
        title: track.title,
        artist: track.artist,
        duration: track.duration,
        id: track.sourceId, // Use source-specific ID for legacy compatibility
        aid: track.sourceId,
        artist_id: track.metadata?.artist_id,
        owner_id: track.metadata?.owner_id,
        access_key: track.metadata?.access_key,
        url: track.url,
        uuid: track.id, // Our internal UUID
        source: track.source,
        cached_at: Date.now()
      }));
      
      await saveVkMusicToStorage(legacyFormat);
      setStoredMusicCount(legacyFormat.length);
      
      // Notify parent component to refresh music list
      if (onMusicFetched) {
        await onMusicFetched();
      }
      
      Alert.alert(
        'Success', 
        `Fetched and saved ${musicData.length} songs from ${source.displayName}`
      );
    } catch (error) {
      console.error(`Error fetching music from ${sourceName}:`, error);
      Alert.alert('Error', `Failed to fetch music from ${sourceName}. ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
    setIsFetchingMusic(false);
  };

  const fetchMusicFromVK = async () => {
    await fetchMusicFromSource('vk');
  };

  const handleSourceSelection = async (sourceName: string) => {
    try {
      // Update local state
      setSelectedSource(sourceName);
      
      // Save to AsyncStorage
      await setSelectedMusicSource(sourceName);
      
      // Update music source factory active sources
      musicSourceFactory.enableSource(sourceName);
      
      // Get source info for display
      const source = musicSourceFactory.getSource(sourceName);
      const displayName = source?.displayName || sourceName;
      
      Alert.alert(
        'Music Source Selected',
        `Selected ${displayName} as your music source.\n\nYou can now fetch music from this source.`,
        [{ text: 'OK' }]
      );
      
      console.log(`Music source changed to: ${sourceName} (${displayName})`);
    } catch (error) {
      console.error('Error selecting music source:', error);
      Alert.alert('Error', 'Failed to save music source selection');
    }
  };

  const handleSourceConfig = async () => {
    try {
      const config = await getMusicSourceConfig();
      
      Alert.alert(
        'Music Source Configuration',
        `Current Config:
• Auto-fetch: ${config.autoFetch ? 'Enabled' : 'Disabled'}
• Cache: ${config.cacheEnabled ? 'Enabled' : 'Disabled'}  
• Quality: ${config.preferredQuality}
• Cross-source search: ${config.crossSourceSearch ? 'Enabled' : 'Disabled'}

Tap to modify configuration.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Modify', onPress: showConfigOptions }
        ]
      );
    } catch (error) {
      console.error('Error loading config:', error);
    }
  };

  const showConfigOptions = () => {
    Alert.alert(
      'Quick Config',
      'Choose a configuration preset:',
      [
        { text: 'High Quality', onPress: () => saveQuickConfig('high') },
        { text: 'Balanced', onPress: () => saveQuickConfig('balanced') },
        { text: 'Fast/Low Data', onPress: () => saveQuickConfig('fast') },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  const saveQuickConfig = async (preset: string) => {
    try {
      let config;
      switch (preset) {
        case 'high':
          config = {
            autoFetch: true,
            cacheEnabled: true,
            preferredQuality: 'high',
            crossSourceSearch: true
          };
          break;
        case 'balanced':
          config = {
            autoFetch: true,
            cacheEnabled: true,
            preferredQuality: 'medium',
            crossSourceSearch: true
          };
          break;
        case 'fast':
          config = {
            autoFetch: false,
            cacheEnabled: false,
            preferredQuality: 'low',
            crossSourceSearch: false
          };
          break;
        default:
          return;
      }
      
      await setMusicSourceConfig(config);
      Alert.alert('Success', `Configuration set to ${preset} quality preset`);
    } catch (error) {
      console.error('Error saving config:', error);
      Alert.alert('Error', 'Failed to save configuration');
    }
  };

  const clearStoredMusic = async () => {
    Alert.alert(
      'Clear Music Library',
      'Are you sure you want to clear all stored music? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.removeItem(VK_MUSIC_STORAGE_KEY);
              setStoredMusicCount(0);
              
              // Notify parent component to refresh music list
              if (onMusicFetched) {
                await onMusicFetched();
              }
              
              Alert.alert('Success', 'Music library cleared');
            } catch (error) {
              Alert.alert('Error', 'Failed to clear music library');
            }
          }
        }
      ]
    );
  };

  const getConnectionStatus = (): { text: string; color: string; iconName: 'warning' | 'check-circle' | 'cancel'; iconColor: string } => {
    if (isConnected === null) return { text: 'Unknown', color: '#95a5a6', iconName: 'warning', iconColor: '#95a5a6' };
    if (isConnected) return { text: 'Connected', color: '#27ae60', iconName: 'check-circle', iconColor: '#4CAF50' };
    return { text: 'Disconnected', color: '#e74c3c', iconName: 'cancel', iconColor: '#F44336' };
  };

  const status = getConnectionStatus();

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
                <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <MaterialSVGIcon name="arrow-back" size={20} color="#FFFFFF" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Connection Settings</Text>
      </View>

      {/* Modal WebView for vk.com preview (top-level so it always mounts) */}
      <Modal visible={showVkWebview} animationType="slide" presentationStyle="fullScreen">
        <View style={{ flex: 1 }}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setShowVkWebview(false)} style={styles.backButton}>
              <MaterialSVGIcon name="close" size={20} color="#FFFFFF" />
              <Text style={styles.backButtonText}>Close</Text>
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { marginLeft: 0 }]}>vk.com</Text>
          </View>
          <WebView source={{ uri: 'https://vk.com/' }} style={{ flex: 1 }} />
        </View>
      </Modal>

      <View style={styles.statusContainer}>
        <View style={[styles.statusCard, { borderLeftColor: status.color }]}>
          <MaterialSVGIcon 
            name={status.iconName} 
            size={24} 
            color={status.iconColor}
            style={styles.statusIconContainer}
          />
          <View style={styles.statusInfo}>
            <Text style={styles.statusTitle}>
              {proxyUrl ? 'Proxy Status' : 'Direct Access Status'}
            </Text>
            <Text style={[styles.statusValue, { color: status.color }]}>
              {status.text}
            </Text>
          </View>
          {isTestingConnection && (
            <ActivityIndicator size="small" color={status.color} />
          )}
        </View>
      </View>

      <View style={styles.configContainer}>
        <Text style={styles.sectionTitle}>Connection Configuration</Text>
        
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Proxy URL (Optional)</Text>
          <TextInput
            style={styles.textInput}
            value={proxyUrl}
            onChangeText={setProxyUrlState}
            placeholder="Leave empty for direct access, or enter proxy URL"
            placeholderTextColor="#95a5a6"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.helpText}>
            Leave empty to access VK directly, or enter a proxy server URL for routing through proxy
          </Text>
        </View>

        <TouchableOpacity
          style={styles.openVkButton}
          onPress={() => {
            console.log('Open vk.com button pressed -> setShowVkWebview(true)');
            setShowVkWebview(true);
          }}
        >
          <MaterialSVGIcon name="download" size={18} color="#FFFFFF" />
          <Text style={styles.openVkButtonText}>Open vk.com in WebView</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.saveButton} onPress={saveProxyUrl}>
          <MaterialSVGIcon name="save" size={20} color="#FFFFFF" />
          <Text style={styles.saveButtonText}>Save Configuration</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.testButton} onPress={testConnection}>
          {isTestingConnection ? (
            <>
              <MaterialSVGIcon name="refresh" size={20} color="#FFFFFF" />
              <Text style={styles.testButtonText}>Testing...</Text>
            </>
          ) : (
            <>
              <MaterialSVGIcon name="bug-report" size={20} color="#FFFFFF" />
              <Text style={styles.testButtonText}>
                {proxyUrl ? 'Test Proxy' : 'Test Direct Access'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.musicContainer}>
        <Text style={styles.sectionTitle}>Music Source Management</Text>
        
        {/* Music Source Selection */}
        {availableSources.length > 0 && (
          <View style={styles.sourceSelection}>
            <View style={styles.sourceHeader}>
              <Text style={styles.sourceLabel}>Select Music Source:</Text>
              <TouchableOpacity
                style={styles.configButton}
                onPress={handleSourceConfig}
              >
                <MaterialSVGIcon name="settings" size={20} color="#6750A4" />
              </TouchableOpacity>
            </View>

              {/* Modal WebView for vk.com preview is rendered at top-level so it mounts regardless of availableSources */}
            
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sourceScrollView}>
              {availableSources.map((sourceName) => {
                const source = musicSourceFactory.getSource(sourceName);
                const isAuthenticated = authenticatedSources.includes(sourceName);
                const isSelected = selectedSource === sourceName;
                
                return (
                  <TouchableOpacity
                    key={sourceName}
                    style={[
                      styles.sourceButton,
                      isSelected && styles.sourceButtonSelected,
                      !isAuthenticated && styles.sourceButtonDisabled
                    ]}
                    onPress={() => handleSourceSelection(sourceName)}
                    disabled={!isAuthenticated}
                  >
                    <View style={styles.sourceButtonContent}>
                      <MaterialSVGIcon 
                        name={isAuthenticated ? "check-circle" : "cancel"} 
                        size={16} 
                        color={isAuthenticated ? "#4CAF50" : "#F44336"} 
                      />
                      <Text style={[
                        styles.sourceButtonText,
                        isSelected && styles.sourceButtonTextSelected,
                        !isAuthenticated && styles.sourceButtonTextDisabled
                      ]}>
                        {source?.displayName || sourceName}
                      </Text>
                    </View>
                    {isSelected && (
                      <View style={styles.selectedIndicator}>
                        <MaterialSVGIcon name="check" size={16} color="#FFFFFF" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            
            {selectedSource && (
              <View style={styles.sourceInfo}>
                <Text style={styles.sourceInfoText}>
                  Active: {musicSourceFactory.getSource(selectedSource)?.displayName || selectedSource}
                </Text>
                <View style={styles.sourceInfoRow}>
                  <MaterialSVGIcon name="save" size={14} color="#6750A4" />
                  <Text style={styles.sourceInfoSubtext}>
                    Saved to device preferences
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}
        
        <View style={styles.musicStats}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{storedMusicCount}</Text>
            <Text style={styles.statLabel}>Stored Songs</Text>
          </View>
          
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{vkMusic.length}</Text>
            <Text style={styles.statLabel}>Current Session</Text>
          </View>
          
          <View style={styles.statItem}>
            <MaterialSVGIcon 
              name={storedMusicCount > 0 ? "check-circle" : "cancel"} 
              size={20} 
              color={storedMusicCount > 0 ? "#4CAF50" : "#F44336"}
            />
            <Text style={styles.statLabel}>Library Status</Text>
          </View>
          
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{authenticatedSources.length}</Text>
            <Text style={styles.statLabel}>Auth Sources</Text>
          </View>
        </View>

        <TouchableOpacity 
          style={[styles.fetchButton, { 
            opacity: isFetchingMusic || !authenticatedSources.includes(selectedSource) ? 0.5 : 1 
          }]} 
          onPress={() => fetchMusicFromSource(selectedSource)}
          disabled={isFetchingMusic || !authenticatedSources.includes(selectedSource)}
        >
{isFetchingMusic ? (
            <>
              <MaterialSVGIcon name="refresh" size={20} color="#FFFFFF" />
              <Text style={styles.fetchButtonText}>Fetching...</Text>
            </>
          ) : (
            <>
              <MaterialSVGIcon name="download" size={20} color="#FFFFFF" />
              <Text style={styles.fetchButtonText}>
                Fetch Music from {musicSourceFactory.getSource(selectedSource)?.displayName || selectedSource}
              </Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.clearButton, { opacity: storedMusicCount === 0 ? 0.5 : 1 }]} 
          onPress={clearStoredMusic}
          disabled={storedMusicCount === 0}
        >
<MaterialSVGIcon name="delete" size={20} color="#FFFFFF" />
          <Text style={styles.clearButtonText}>
            Clear Music Library
          </Text>
        </TouchableOpacity>

        {isFetchingMusic && (
          <View style={styles.progressContainer}>
            <ActivityIndicator size="small" color="#6750a4" />
            <Text style={styles.progressText}>Fetching music from VK...</Text>
          </View>
        )}
      </View>

      <View style={styles.musicContainer}>
        <Text style={styles.sectionTitle}>Music Playability</Text>
        
        <View style={styles.musicStats}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{vkMusic.length}</Text>
            <Text style={styles.statLabel}>Total Songs</Text>
          </View>
          
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {playableCount !== null ? playableCount : '?'}
            </Text>
            <Text style={styles.statLabel}>Playable Songs</Text>
          </View>
          
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {playableCount !== null && vkMusic.length > 0 
                ? `${Math.round((playableCount / vkMusic.length) * 100)}%`
                : '?%'
              }
            </Text>
            <Text style={styles.statLabel}>Success Rate</Text>
          </View>
        </View>

        <TouchableOpacity 
          style={[styles.countButton, { opacity: vkMusic.length === 0 ? 0.5 : 1 }]} 
          onPress={countPlayable}
          disabled={vkMusic.length === 0 || isCountingSongs}
        >
{isCountingSongs ? (
            <>
              <MaterialSVGIcon name="refresh" size={20} color="#FFFFFF" />
              <Text style={styles.countButtonText}>Checking...</Text>
            </>
          ) : (
            <>
              <MaterialSVGIcon name="music-note" size={20} color="#FFFFFF" />
              <Text style={styles.countButtonText}>Check Playable Songs</Text>
            </>
          )}
        </TouchableOpacity>

        {isCountingSongs && (
          <View style={styles.progressContainer}>
            <ActivityIndicator size="small" color="#3498db" />
            <Text style={styles.progressText}>Testing song accessibility...</Text>
          </View>
        )}
      </View>
    </ScrollView>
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
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 18,
    fontWeight: '500',
    fontFamily: 'System',
    marginLeft: 4,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '400',
    color: '#ffffff', // Material 3 on primary
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  statusContainer: {
    padding: 20,
  },
  statusCard: {
    backgroundColor: '#f7f2fa', // Material 3 surface container high
    borderRadius: 16,
    padding: 24,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e8def8', // Material 3 outline variant
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    borderLeftWidth: 4,
  },
  statusIcon: {
    fontSize: 28,
    marginRight: 20,
  },
  statusIconContainer: {
    marginRight: 20,
  },
  statusInfo: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1d1b20', // Material 3 on surface
    marginBottom: 4,
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  configContainer: {
    margin: 20,
    backgroundColor: '#f7f2fa', // Material 3 surface container high
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e8def8', // Material 3 outline variant
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#1d1b20', // Material 3 on surface
    marginBottom: 20,
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#49454f', // Material 3 on surface variant
    marginBottom: 8,
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  helpText: {
    fontSize: 12,
    color: '#79747e', // Material 3 outline
    marginTop: 8,
    fontFamily: 'System',
    letterSpacing: 0.4,
    lineHeight: 16,
  },
  textInput: {
    borderWidth: 2,
    borderColor: '#79747e', // Material 3 outline
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1d1b20', // Material 3 on surface
    backgroundColor: '#ffffff', // Material 3 surface
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  saveButton: {
    backgroundColor: '#4f8a0a', // Material 3 success green
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  saveButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
    marginLeft: 8,
  },
  testButton: {
    backgroundColor: '#6750a4', // Material 3 primary
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  testButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
    marginLeft: 8,
  },
  musicContainer: {
    margin: 20,
    backgroundColor: '#f7f2fa', // Material 3 surface container high
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e8def8', // Material 3 outline variant
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  musicStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 24,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: '400',
    color: '#6750a4', // Material 3 primary
    marginBottom: 4,
    fontFamily: 'System',
  },
  statLabel: {
    fontSize: 12,
    color: '#49454f', // Material 3 on surface variant
    textAlign: 'center',
    fontFamily: 'System',
    letterSpacing: 0.4,
  },
  countButton: {
    backgroundColor: '#7c4dff', // Material 3 secondary
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  countButtonText: {
    color: '#ffffff', // Material 3 on secondary
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
    marginLeft: 8,
  },
  fetchButton: {
    backgroundColor: '#4f8a0a', // Material 3 success green
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  fetchButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
    marginLeft: 8,
  },
  clearButton: {
    backgroundColor: '#ba1a1a', // Material 3 error red
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  clearButtonText: {
    color: '#ffffff', // Material 3 on error
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
    marginLeft: 8,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  progressText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#49454f', // Material 3 on surface variant
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  sourceSelection: {
    marginBottom: 16,
  },
  sourceLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1d1b20', // Material 3 on surface
    marginBottom: 8,
    fontFamily: 'System',
  },
  sourceScrollView: {
    flexDirection: 'row',
  },
  sourceButton: {
    backgroundColor: '#e7e0ec', // Material 3 secondary container
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    minWidth: 100,
    alignItems: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  sourceButtonSelected: {
    backgroundColor: '#6750a4', // Material 3 primary
  },
  sourceButtonDisabled: {
    backgroundColor: '#f7f2fa', // Material 3 surface variant
    opacity: 0.6,
  },
  sourceButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#1d1b20', // Material 3 on secondary container
    textAlign: 'center',
    fontFamily: 'System',
    marginLeft: 4,
  },
  sourceButtonTextSelected: {
    color: '#ffffff', // Material 3 on primary
  },
  sourceButtonTextDisabled: {
    color: '#79747e', // Material 3 on surface variant
  },
  sourceButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  configButton: {
    backgroundColor: '#e7e0ec', // Material 3 secondary container
    borderRadius: 12,
    padding: 6,
    minWidth: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  configButtonText: {
    fontSize: 16,
    color: '#1d1b20', // Material 3 on secondary container
  },
  selectedIndicator: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#27ae60', // Success green
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    fontSize: 12,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  sourceInfo: {
    backgroundColor: '#f7f2fa', // Material 3 surface variant
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#6750a4', // Material 3 primary
  },
  sourceInfoText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1d1b20', // Material 3 on surface
    fontFamily: 'System',
  },
  sourceInfoSubtext: {
    fontSize: 12,
    color: '#79747e', // Material 3 on surface variant
    marginTop: 2,
    fontFamily: 'System',
    marginLeft: 4,
  },
  sourceInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  openVkButton: {
    backgroundColor: '#6750a4',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  openVkButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
  },
});

export default ProxyScreen;
