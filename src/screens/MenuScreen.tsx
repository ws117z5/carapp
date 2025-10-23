import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, NativeModules, Alert } from 'react-native';
import MaterialSVGIcon from '../icons/MaterialSVGIcon';
import { VKIcon } from '../icons';
import { log } from '../services/NativeLoggingService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import appStateManager from '../AppStateManager';

declare var global: any;

interface MenuScreenProps {
  onNavigate: (screen: string) => void;
  isCarConnected: boolean;
  carType: string;
  vkToken: string | null;
  proxyUrl: string;
}

const MenuScreen: React.FC<MenuScreenProps> = ({ 
  onNavigate, 
  isCarConnected, 
  carType, 
  vkToken,
  proxyUrl 
}) => {
  // Debug logging for VK token status
  log.debug(`MenuScreen rendered with vkToken: ${vkToken ? 'present' : 'null'} (${typeof vkToken})`, 'MENU_DEBUG');
  log.event('MenuScreenRender', { 
    hasVkToken: !!vkToken, 
    vkTokenType: typeof vkToken, 
    vkTokenLength: vkToken?.length || 0 
  });

  // Debug: Check what's actually in AsyncStorage
  // Refactor checkStorage so it can be called from event handler
  const checkStorage = async () => {
    try {
      // Check multiple possible storage keys for VK session
      const keys = [
        '@AppStateManager:cache:vk:session', // Primary key used by AppStateManager
        'vk_session_data', // Legacy key
        'vk_auth_token' // Alternative key
      ];
      for (const key of keys) {
        const value = await AsyncStorage.getItem(key);
        if (value) {
          log.debug(`Found VK data in storage key "${key}": ${value.substring(0, 100)}...`, 'MENU_STORAGE_DEBUG');
          try {
            const parsed = JSON.parse(value);
            log.event('VKStorageFound', { 
              key, 
              hasAccessToken: !!parsed.access_token, 
              hasToken: !!parsed.token,
              userId: parsed.userId || parsed.user_id,
              propToken: !!vkToken 
            });
          } catch (e) {
            log.debug(`Storage key "${key}" contains non-JSON data`, 'MENU_STORAGE_DEBUG');
          }
        }
      }
    } catch (error) {
      log.error('Error checking VK storage', 'MENU_STORAGE_DEBUG', error instanceof Error ? error : new Error(String(error)));
    }
  };

  React.useEffect(() => {
    checkStorage();
    // Subscribe to screen:changed event
    const handler = () => {
      log.debug('screen:changed event received, re-checking VK storage', 'MENU_STORAGE_DEBUG');
      checkStorage();
    };
    appStateManager.on('screen:changed', handler);
    return () => {
      appStateManager.removeListener('screen:changed', handler);
    };
  }, [vkToken]);

  const getCarStatusText = (connected: boolean, type: string) => {
    if (!connected) {
      return 'No Car Connected';
    }
    
    switch (type) {
      case 'carplay':
        return 'CarPlay Connected';
      case 'androidauto':
        return 'Android Auto Connected';
      default:
        return 'Car Connected';
    }
  };

  const menuItems = [
    {
      id: 'car',
      title: 'Car Connection',
      subtitle: getCarStatusText(isCarConnected, carType),
      icon: 'directions-car' as const,
      iconColor: '#6750A4',
      screen: 'car'
    },
    {
      id: 'proxy',
      title: 'Connection Settings',
      subtitle: proxyUrl ? `Proxy: ${proxyUrl}` : 'Direct VK Access',
      icon: 'plug-connect' as const,
      viewBox: "0 -960 960 960",
      iconColor: '#6750A4',
      screen: 'proxy'
    },
    {
      id: 'automotive',
      title: 'Car Music Interface',
      subtitle: isCarConnected ? `Optimized for ${carType}` : 'Car-optimized music player',
      icon: 'directions-car' as const,
      iconColor: '#6750A4',
      screen: 'automotive'
    },
    {
      id: 'vk',
      title: 'Music',
      subtitle: (() => {
        const isAuthenticated = !!vkToken;
        log.debug(`VK menu item: isAuthenticated=${isAuthenticated}, token=${vkToken ? 'present' : 'null'}`, 'MENU_VK');
        return isAuthenticated ? 'Authenticated' : 'Not authenticated';
      })(),
      icon: vkToken ? ('music-note' as const) : ('lock' as const),
      iconColor: '#6750A4',
      screen: vkToken ? 'music' : 'vk-auth'
    },
    {
      id: 'storage',
      title: 'AsyncStorage Manager',
      subtitle: 'View and edit stored data',
      icon: 'save' as const,
      iconColor: '#6750A4',
      screen: 'storage'
    },
    {
      id: 'cache',
      title: 'Cache Settings',
      subtitle: 'Manage music cache and storage',
      icon: 'database-search' as const,

      viewBox: "0 -960 960 960",
      iconColor: '#6750A4',
      screen: 'cache-settings'
    },
    {
      id: 'debug',
      title: 'Debug Tools',
      subtitle: __DEV__ ? 'Development mode' : 'Production mode',
      icon: 'bug-report' as const,
      iconColor: '#6750A4',
      screen: 'debug'
    }
  ];

  const handleNavigation = (screen: string) => {
    log.userAction('menu_item_pressed', 'MenuScreen', `screen: ${screen}`);
    
    if (screen === 'debug') {
      log.event('DebugMenuRequested', { devMode: __DEV__ }, 'DEBUG');
      if (__DEV__ && NativeModules.DevSettings) {
        Alert.alert(
          'Debug Tools',
          'Enable remote JS debugging?',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Enable Debugging', 
              onPress: () => {
                try {
                  // Use the global function we set up
                  if (global.enableRemoteDebugging && global.enableRemoteDebugging()) {
                    Alert.alert('Success', 'Remote debugging enabled! Check react-native-debugger.');
                  } else if (NativeModules.DevSettings) {
                    // Fallback to opening dev menu
                    if (typeof NativeModules.DevSettings.openDeveloperMenu === 'function') {
                      NativeModules.DevSettings.openDeveloperMenu();
                      Alert.alert('Debug Menu', 'Developer menu opened. Select "Debug" option.');
                    } else {
                      Alert.alert('Manual Setup', 'Shake device or use Cmd+M to open debug menu, then select "Debug"');
                    }
                  } else {
                    Alert.alert('Error', 'DevSettings not available');
                  }
                } catch (error) {
                  Alert.alert('Error', 'Could not enable debugging: ' + (error instanceof Error ? error.message : String(error)));
                }
              }
            }
          ]
        );
      } else {
        Alert.alert('Debug', 'Debug tools not available in this build');
      }
    } else {
      onNavigate(screen);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>CarAmp</Text>
        <Text style={styles.headerSubtitle}>Car Music System</Text>
      </View>
      
      <View style={styles.menuContainer}>
        {menuItems.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.menuItem}
            onPress={() => handleNavigation(item.screen)}
          >
            <View style={styles.menuIconContainer}>
              {item.id === 'vk' && vkToken ? (
                <VKIcon size={24} color="#0077FF" />
              ) : (
                <MaterialSVGIcon 
                  viewBox={item.viewBox?item.viewBox: "0 0 24 24"}
                  name={item.icon} 
                  size={24} 
                  color={item.iconColor}
                />
              )}
            </View>
            <View style={styles.menuContent}>
              <Text style={styles.menuTitle}>{item.title}</Text>
              <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
            </View>
            <MaterialSVGIcon 
              name="chevron-right" 
              size={20} 
              color="#79747E"
            />
          </TouchableOpacity>
        ))}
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
    paddingBottom: 40,
    paddingHorizontal: 24,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '400',
    color: '#ffffff', // Material 3 on primary
    marginBottom: 8,
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)', // Material 3 on primary with opacity
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  menuContainer: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 24,
  },
  menuItem: {
    backgroundColor: '#f7f2fa', // Material 3 surface container high
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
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
  menuIcon: {
    fontSize: 28,
    marginRight: 16,
  },
  menuIconContainer: {
    marginRight: 16,
  },
  menuContent: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1d1b20', // Material 3 on surface
    marginBottom: 4,
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  menuSubtitle: {
    fontSize: 14,
    color: '#49454f', // Material 3 on surface variant
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  menuArrow: {
    fontSize: 24,
    color: '#79747e', // Material 3 outline
    fontWeight: '300',
  },
});

export default MenuScreen;
