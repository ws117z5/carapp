import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  ScrollView,
  TextInput,
  BackHandler,
} from 'react-native';
import {
  CacheConfigManager,
  getCacheInfo,
  setCacheMode,
  setMaxCacheSize,
  setCacheExpiryHours,
  resetCacheConfig,
} from '../CacheConfig';
import {
  getCacheSize,
  clearMusicCache,
} from '../vkApi';
import appStateManager from '../AppStateManager';

interface CacheSettingsScreenProps {
  navigation: any;
}

const CacheSettingsScreen: React.FC<CacheSettingsScreenProps> = ({ navigation }) => {
  const [cacheInfo, setCacheInfo] = useState<any>({});
  const [cacheSize, setCacheSizeState] = useState<number>(0);
  const [maxSizeInput, setMaxSizeInput] = useState<string>('');
  const [expiryInput, setExpiryInput] = useState<string>('');

  // Shared back handler for both hardware and UI back
  const handleBack = () => {
    navigation.goBack();
    try { appStateManager.emit('screen:changed', 'cache-settings'); } catch (e) {}
    return true;
  };

  useEffect(() => {
    loadCacheInfo();
    const backHandler = BackHandler.addEventListener('hardwareBackPress', handleBack);
    return () => backHandler.remove();
  }, [navigation]);

  const loadCacheInfo = async () => {
    try {
      const info = getCacheInfo();
      setCacheInfo(info);
      setMaxSizeInput(info.maxSizeMB.toString());
      setExpiryInput(info.expiryHours.toString());
      
      const size = await getCacheSize();
      setCacheSizeState(size);
    } catch (error) {
      console.error('Error loading cache info:', error);
    }
  };

  const handleCacheModeChange = (mode: 'temporary' | 'permanent' | 'session') => {
    setCacheMode(mode);
    loadCacheInfo();
  };

  const handleMaxSizeChange = () => {
    const size = parseInt(maxSizeInput);
    if (!isNaN(size) && size > 0) {
      setMaxCacheSize(size);
      loadCacheInfo();
    } else {
      Alert.alert('Error', 'Please enter a valid size in MB');
    }
  };

  const handleExpiryChange = () => {
    const hours = parseInt(expiryInput);
    if (!isNaN(hours) && hours >= 0) {
      setCacheExpiryHours(hours);
      loadCacheInfo();
    } else {
      Alert.alert('Error', 'Please enter a valid number of hours (0 for no expiry)');
    }
  };

  const handleClearCache = () => {
    Alert.alert(
      'Clear Cache',
      'Are you sure you want to clear all cached music data?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearMusicCache();
              loadCacheInfo();
              Alert.alert('Success', 'Cache cleared successfully');
            } catch (error) {
              Alert.alert('Error', 'Failed to clear cache');
            }
          },
        },
      ]
    );
  };

  const handleResetSettings = () => {
    Alert.alert(
      'Reset Settings',
      'Reset all cache settings to default values?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            resetCacheConfig();
            loadCacheInfo();
            Alert.alert('Success', 'Settings reset to defaults');
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
        >
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cache Settings</Text>
      </View>

      <ScrollView style={styles.content}>
        {/* Current Cache Status */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Cache Status</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Current Mode:</Text>
            <Text style={styles.infoValue}>{cacheInfo.mode}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Cache Size:</Text>
            <Text style={styles.infoValue}>{cacheSize.toFixed(2)} MB</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Max Size:</Text>
            <Text style={styles.infoValue}>{cacheInfo.maxSizeMB} MB</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Expiry:</Text>
            <Text style={styles.infoValue}>
              {cacheInfo.expiryHours === 0 ? 'Never' : `${cacheInfo.expiryHours} hours`}
            </Text>
          </View>
        </View>

        {/* Cache Mode Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Cache Mode</Text>
          
          <TouchableOpacity
            style={[styles.modeButton, cacheInfo.mode === 'Permanent' && styles.selectedMode]}
            onPress={() => handleCacheModeChange('permanent')}
          >
            <Text style={[styles.modeButtonText, cacheInfo.mode === 'Permanent' && styles.selectedModeText]}>
              Permanent
            </Text>
            <Text style={styles.modeDescription}>Store music forever</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeButton, cacheInfo.mode === 'Temporary' && styles.selectedMode]}
            onPress={() => handleCacheModeChange('temporary')}
          >
            <Text style={[styles.modeButtonText, cacheInfo.mode === 'Temporary' && styles.selectedModeText]}>
              Temporary
            </Text>
            <Text style={styles.modeDescription}>Cache expires after set time</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeButton, cacheInfo.mode === 'Session' && styles.selectedMode]}
            onPress={() => handleCacheModeChange('session')}
          >
            <Text style={[styles.modeButtonText, cacheInfo.mode === 'Session' && styles.selectedModeText]}>
              Session Only
            </Text>
            <Text style={styles.modeDescription}>Clear cache on app restart</Text>
          </TouchableOpacity>
        </View>

        {/* Cache Size Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Cache Size Limit</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.textInput}
              value={maxSizeInput}
              onChangeText={setMaxSizeInput}
              placeholder="Size in MB"
              keyboardType="numeric"
            />
            <TouchableOpacity style={styles.applyButton} onPress={handleMaxSizeChange}>
              <Text style={styles.applyButtonText}>Apply</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Expiry Settings (only show if not permanent) */}
        {!cacheInfo.isPermanent && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Cache Expiry</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.textInput}
                value={expiryInput}
                onChangeText={setExpiryInput}
                placeholder="Hours (0 = never)"
                keyboardType="numeric"
              />
              <TouchableOpacity style={styles.applyButton} onPress={handleExpiryChange}>
                <Text style={styles.applyButtonText}>Apply</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.note}>Set to 0 for no expiry, or number of hours</Text>
          </View>
        )}

        {/* Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>
          
          <TouchableOpacity style={styles.actionButton} onPress={loadCacheInfo}>
            <Text style={styles.actionButtonText}>Refresh Info</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionButton, styles.dangerButton]} onPress={handleClearCache}>
            <Text style={[styles.actionButtonText, styles.dangerButtonText]}>Clear Cache</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionButton, styles.dangerButton]} onPress={handleResetSettings}>
            <Text style={[styles.actionButtonText, styles.dangerButtonText]}>Reset to Defaults</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6750a4',
    paddingTop: 44,
    paddingBottom: 16,
    paddingHorizontal: 16,
  },
  backButton: {
    padding: 8,
    marginRight: 16,
  },
  backButtonText: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  infoLabel: {
    fontSize: 16,
    color: '#666',
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  modeButton: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ddd',
    marginBottom: 8,
  },
  selectedMode: {
    borderColor: '#6750a4',
    backgroundColor: '#f0ebff',
  },
  modeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  selectedModeText: {
    color: '#6750a4',
  },
  modeDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginRight: 8,
  },
  applyButton: {
    backgroundColor: '#6750a4',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },
  applyButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  note: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
  },
  actionButton: {
    backgroundColor: '#6750a4',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    alignItems: 'center',
  },
  actionButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  dangerButton: {
    backgroundColor: '#d32f2f',
  },
  dangerButtonText: {
    color: 'white',
  },
});

export default CacheSettingsScreen;
