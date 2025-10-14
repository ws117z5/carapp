/** https://github.com/facebook/react-native
 *
 * @format
 */

// Force development mode for debugging
declare var global: any;
declare var __DEV__: boolean;
global.__DEV__ = true;

import { StatusBar, useColorScheme, View, Alert, ActivityIndicator, Text } from 'react-native';
import {
  SafeAreaProvider,
} from 'react-native-safe-area-context';
import React, { useEffect, useState } from 'react';

// Import centralized state management
import appStateManager from './src/AppStateManager';
import { ServiceRegistry } from './src/ServiceRegistry';
import { CacheManager } from './src/CacheManager';
import { ProxyConfigManager, VKConfigManager, MusicConfigManager } from './src/ConfigHelpers';

// Import native logging service
import { Logger, log, LogLevel } from './src/services/NativeLoggingService';

// Screen imports
import MenuScreen from './src/screens/MenuScreen';
import CarScreen from './src/screens/CarScreen';
import ProxyScreen from './src/screens/ProxyScreen';
import VKAuthScreen from './src/screens/VKAuthScreen';
import MusicScreen from './src/screens/MusicScreen';
import StorageScreen from './src/screens/StorageScreen';
import CacheSettingsScreen from './src/screens/CacheSettingsScreen';
import AutomotiveScreen from './src/screens/AutomotiveScreen';

type Screen = 'menu' | 'car' | 'proxy' | 'vk-auth' | 'music' | 'storage' | 'cache-settings' | 'automotive';

interface NavigationState {
  screen: Screen;
  timestamp: number;
}

import { NativeModules } from 'react-native';
console.log('NativeModules.CarIntegration:', NativeModules.CarIntegration);

// Setup for react-native-debugger with forced __DEV__
if (global.__DEV__) {
  console.log('🐛 Development mode enabled - setting up debugging');
  
  //Enable network requests in react-native-debugger
  const originalXMLHttpRequest = global.originalXMLHttpRequest ? 
    global.originalXMLHttpRequest : 
    global.XMLHttpRequest;

  global.XMLHttpRequest = originalXMLHttpRequest;

  global._fetch = fetch;
  global.fetch = function (uri: string, options?: RequestInit, ...args: any[]) {
    return global._fetch(uri, options, ...args).then((response: Response) => {
      console.log('Fetch', { request: { uri, options, ...args }, response });
      return response;
    });
  };
}

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  // Initialize logging as early as possible
  useEffect(() => {
    log.info('React Native Car App starting...', 'BOOTSTRAP');
    log.event('AppBootstrap', { 
      isDarkMode, 
      platform: 'ios', // Will be dynamic in real implementation
      devMode: __DEV__ 
    });
    
    log.debug(`Color scheme detected: ${isDarkMode ? 'dark' : 'light'}`, 'UI');
  }, [isDarkMode]);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  
  const [currentScreen, setCurrentScreen] = useState<Screen>('menu');
  const [navigationHistory, setNavigationHistory] = useState<NavigationState[]>([{ screen: 'menu', timestamp: Date.now() }]);
  const [isCarConnected, setIsCarConnected] = useState(false);
  const [carType, setCarType] = useState<string>('none');
  const [vkToken, setVkToken] = useState<string|null>(null);
  const [vkMusic, setVkMusic] = useState<any[]>([]);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [proxyUrl, setProxyUrl] = useState<string>('');

  // Debug logging for VK token state changes
  React.useEffect(() => {
    log.debug(`VK token state changed: ${vkToken ? 'present' : 'null'} (${typeof vkToken})`, 'VK_TOKEN_DEBUG');
    log.event('VKTokenStateChange', { 
      hasToken: !!vkToken, 
      tokenType: typeof vkToken, 
      tokenLength: vkToken?.length || 0 
    });
  }, [vkToken]);

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    const startTime = Date.now();
    
    try {
      // Configure native logging
      Logger.configure({
        enabled: true,
        minLevel: __DEV__ ? LogLevel.DEBUG : LogLevel.INFO,
        enableNativeLogging: true,
        enableConsoleLogging: true,
        tagPrefix: 'CarApp',
      });

      log.info('Starting app initialization...', 'INIT');
      await log.event('AppInitStart', { timestamp: Date.now() });
      
      // Initialize centralized state management
      log.debug('Initializing core services...', 'INIT');
      const servicesStartTime = Date.now();
      
      await appStateManager.initialize();
      log.debug('AppStateManager initialized', 'INIT');
      
      await ServiceRegistry.initialize();
      log.debug('ServiceRegistry initialized', 'INIT');
      
      await CacheManager.initialize();
      log.debug('CacheManager initialized', 'INIT');
      
      const servicesDuration = Date.now() - servicesStartTime;
      log.info(`Core services initialized successfully in ${servicesDuration}ms`, 'INIT');
      await log.performance('CoreServicesInit', servicesDuration, { services: ['AppStateManager', 'ServiceRegistry', 'CacheManager'] });
      
      // Load proxy URL
      log.debug('Loading proxy configuration...', 'INIT');
      const currentProxyUrl = await ProxyConfigManager.getProxyUrl();
      setProxyUrl(currentProxyUrl);
      log.debug(`Proxy URL loaded: ${currentProxyUrl || 'none'}`, 'INIT');
      
      // Restore VK session
      log.debug('Restoring VK session...', 'INIT');
      await restoreVkSession();
      
      // Check car connection
      log.debug('Checking car connection...', 'INIT');
      await checkCarConnection();

      // Listen for car connection events through centralized system
      appStateManager.on('car:connected', (type: string) => {
        log.info(`Car connected: ${type}`, 'CAR');
        log.event('CarConnected', { carType: type });
        log.stateChange('App', { isCarConnected: false, carType: 'none' }, { isCarConnected: true, carType: type });
        setIsCarConnected(true);
        setCarType(type);
      });

      appStateManager.on('car:disconnected', () => {
        log.info('Car disconnected', 'CAR');
        log.event('CarDisconnected', {});
        log.stateChange('App', { isCarConnected: true }, { isCarConnected: false, carType: 'none' });
        setIsCarConnected(false);
        setCarType('none');
      });

      // Listen for music updates
      appStateManager.on('music:fetched', (source: string, tracks: any[]) => {
        log.info(`Music fetched from ${source}: ${tracks.length} tracks`, 'MUSIC');
        log.event('MusicFetched', { source, trackCount: tracks.length });
        log.stateChange('App', { musicTrackCount: vkMusic.length }, { musicTrackCount: tracks.length });
        setVkMusic(tracks);
      });

      // Listen for VK session events
      appStateManager.on('vk:session:created', (session: any) => {
        const token = session.access_token || 'session_restored';
        log.info('VK session created successfully', 'VK_SESSION');
        log.debug(`Setting VK token from session created event: ${token.substring(0, 10)}...`, 'VK_SESSION');
        log.event('VKSessionCreated', { hasToken: !!token, userId: session.user_id });
        log.stateChange('App', { vkToken: null }, { vkToken: token });
        setVkToken(token);
      });

      appStateManager.on('vk:session:expired', () => {
        log.warn('VK session expired', 'VK_SESSION');
        log.event('VKSessionExpired', {});
        log.stateChange('App', { vkToken: vkToken }, { vkToken: null });
        setVkToken(null);
      });

      const totalDuration = Date.now() - startTime;
      log.info(`App initialization completed successfully in ${totalDuration}ms`, 'INIT');
      await log.performance('AppInitialization', totalDuration, { 
        screen: currentScreen,
        hasVkToken: !!vkToken,
        isCarConnected,
        carType 
      });
      await log.event('AppInitComplete', { 
        duration: totalDuration,
        initialScreen: currentScreen,
        timestamp: Date.now() 
      });
      
      setIsRestoringSession(false);
      log.stateChange('App', { isRestoringSession: true }, { isRestoringSession: false });

      return () => {
        log.info('Cleaning up app state listeners', 'CLEANUP');
        log.event('AppCleanup', {});
        // Cleanup will be handled by ServiceRegistry
      };
    } catch (error) {
      const totalDuration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      log.error('Error initializing app', 'INIT', error instanceof Error ? error : new Error(errorMessage));
      await log.event('AppInitError', { 
        error: errorMessage,
        duration: totalDuration 
      });
      
      setIsRestoringSession(false);
    }
  };

    const restoreVkSession = async () => {
    const startTime = Date.now();
    log.info('Attempting to restore VK session...', 'VK_RESTORE');
    
    try {
      // First check if session exists in AsyncStorage directly
      log.debug('Checking AsyncStorage for VK session data', 'VK_RESTORE');
      const AsyncStorage = await import('@react-native-async-storage/async-storage');
      const directSessionCheck = await AsyncStorage.default.getItem('vk_session_data');
      
      const hasDirectSession = !!directSessionCheck;
      log.debug(`Direct session check in AsyncStorage: ${hasDirectSession ? 'Found' : 'Not found'}`, 'VK_RESTORE');
      
      if (directSessionCheck) {
        const parsedSession = JSON.parse(directSessionCheck);
        log.debug('Direct session data found in AsyncStorage', 'VK_RESTORE');
        await log.event('VKDirectSessionFound', { 
          hasAccessToken: !!parsedSession.access_token,
          hasUserId: !!parsedSession.user_id,
          expiresAt: parsedSession.expires_at 
        });
      }
      
      log.debug('Attempting session restoration via VKConfigManager', 'VK_RESTORE');
      // Try VKConfigManager first
      let sessionData = await VKConfigManager.restoreSession();
      
      // If not found, try direct AsyncStorage check (fallback)
      if (!sessionData && directSessionCheck) {
        try {
          sessionData = JSON.parse(directSessionCheck);
          log.debug('VK session found via direct AsyncStorage check', 'VK_RESTORE');
        } catch (e) {
          log.warn('Failed to parse VK session from direct storage check', 'VK_RESTORE');
        }
      }
      
      if (sessionData) {
        // Handle both token-based and cookie-based authentication
        const token = sessionData.access_token || 
                     sessionData.token || 
                     (sessionData.cookies ? 'cookie_session' : null);
        
        if (token) {
          const duration = Date.now() - startTime;
          
          log.info(`VK session restored successfully in ${duration}ms (type: ${sessionData.access_token ? 'token' : sessionData.cookies ? 'cookies' : 'other'})`, 'VK_RESTORE');
          log.debug(`Setting VK token: ${token.substring(0, 10)}...`, 'VK_RESTORE');
        
        await log.event('VKSessionRestored', { 
          hasAccessToken: !!sessionData.access_token,
          userId: sessionData.user_id,
          duration 
        });
        await log.performance('VKSessionRestore', duration, { success: true });
        
        setVkToken(token);
        log.stateChange('App', { vkToken: null }, { vkToken: token });
        
        try {
          // Load music from cache through centralized system
          log.debug('Loading cached VK music tracks', 'VK_RESTORE');
          const musicStartTime = Date.now();
          const music = await appStateManager.getMusicTracks('vk');
          
          if (music && music.length > 0) {
            const musicDuration = Date.now() - musicStartTime;
            setVkMusic(music);
            log.info(`Loaded ${music.length} songs from cache in ${musicDuration}ms`, 'VK_RESTORE');
            await log.event('VKCachedMusicLoaded', { 
              trackCount: music.length,
              duration: musicDuration 
            });
            log.stateChange('App', { musicTrackCount: 0 }, { musicTrackCount: music.length });
          } else {
            log.debug('No cached music tracks found', 'VK_RESTORE');
            await log.event('VKCachedMusicEmpty', {});
          }
        } catch (musicError) {
          const errorMessage = musicError instanceof Error ? musicError.message : String(musicError);
          log.warn(`No cached music found or error loading music: ${errorMessage}`, 'VK_RESTORE');
          await log.event('VKCachedMusicError', { error: errorMessage });
        }
        } else {
          const duration = Date.now() - startTime;
          log.warn(`VK session found but no valid token/cookies (${duration}ms)`, 'VK_RESTORE');
          await log.event('VKSessionInvalid', { duration, hasData: true });
          await log.performance('VKSessionRestore', duration, { success: false });
        }
      } else {
        const duration = Date.now() - startTime;
        log.info(`No VK session found to restore (${duration}ms)`, 'VK_RESTORE');
        await log.event('VKSessionNotFound', { duration });
        await log.performance('VKSessionRestore', duration, { success: false });
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      log.error('Error restoring VK session', 'VK_RESTORE', error instanceof Error ? error : new Error(errorMessage));
      await log.event('VKSessionRestoreError', { 
        error: errorMessage,
        duration 
      });
      await log.performance('VKSessionRestore', duration, { success: false, error: errorMessage });
    }
  };

  const checkCarConnection = async () => {
    const startTime = Date.now();
    log.info('Checking car connection status...', 'CAR_CHECK');
    
    try {
      // Get car integration service through service registry
      log.debug('Retrieving car integration service from registry', 'CAR_CHECK');
      const carIntegration = appStateManager.getService('carIntegration');
      
      if (carIntegration) {
        log.debug('Car integration service found, checking connection', 'CAR_CHECK');
        const connected = await carIntegration.isCarConnected();
        const type = await carIntegration.getCarType();
        
        const duration = Date.now() - startTime;
        
        log.info(`Car connection status: ${connected ? 'connected' : 'disconnected'} (${type}) - ${duration}ms`, 'CAR_CHECK');
        
        await log.event('CarConnectionCheck', { 
          connected,
          carType: type,
          duration 
        });
        await log.performance('CarConnectionCheck', duration, { connected, carType: type });
        
        setIsCarConnected(connected);
        setCarType(type);
        
        log.stateChange('App', 
          { isCarConnected: isCarConnected, carType: carType }, 
          { isCarConnected: connected, carType: type }
        );
      } else {
        const duration = Date.now() - startTime;
        log.warn(`Car integration service not available (${duration}ms)`, 'CAR_CHECK');
        
        await log.event('CarServiceNotAvailable', { duration });
        
        setIsCarConnected(false);
        setCarType('none');
        
        log.stateChange('App', 
          { isCarConnected: isCarConnected, carType: carType }, 
          { isCarConnected: false, carType: 'none' }
        );
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      log.error('Error checking car connection', 'CAR_CHECK', error instanceof Error ? error : new Error(errorMessage));
      await log.event('CarConnectionCheckError', { 
        error: errorMessage,
        duration 
      });
      
      setIsCarConnected(false);
      setCarType('none');
    }
  };

  const handleNavigate = (screen: string) => {
    const fromScreen = currentScreen;
    const navigationId = `${Date.now()}_${fromScreen}_to_${screen}`;
    
    log.info(`Navigation requested: ${fromScreen} → ${screen}`, 'NAVIGATION');
    log.navigation(fromScreen, screen);
    log.userAction('navigate', 'App', `from ${fromScreen} to ${screen}`);
    
    if (screen === 'vk-auth' && vkToken) {
      // If user is already authenticated, go to music instead
      log.info('User already authenticated, redirecting to music screen', 'NAVIGATION');
      log.event('NavigationRedirect', { 
        requestedScreen: screen,
        actualScreen: 'music',
        reason: 'already_authenticated',
        navigationId 
      });
      
      setNavigationHistory(prev => [...prev, { screen: 'music', timestamp: Date.now() }]);
      setCurrentScreen('music');
      
      log.stateChange('App', 
        { currentScreen: fromScreen }, 
        { currentScreen: 'music' }
      );
    } else {
      log.debug(`Setting current screen to: ${screen}`, 'NAVIGATION');
      log.event('NavigationComplete', { 
        fromScreen,
        toScreen: screen,
        navigationId,
        historyLength: navigationHistory.length + 1 
      });
      
      setNavigationHistory(prev => [...prev, { screen: screen as Screen, timestamp: Date.now() }]);
      setCurrentScreen(screen as Screen);
      
      log.stateChange('App', 
        { currentScreen: fromScreen }, 
        { currentScreen: screen }
      );
    }
  };

  const handleBackToMenu = () => {
    const fromScreen = currentScreen;
    
    log.info(`Back navigation requested from: ${fromScreen}`, 'NAVIGATION');
    log.userAction('back_navigation', 'App', `from ${fromScreen}`);
    
    // Use navigation history if available, otherwise go to menu
    if (navigationHistory.length > 1) {
      const newHistory = navigationHistory.slice(0, -1);
      const previousScreen = newHistory[newHistory.length - 1];
      
      log.debug(`Using navigation history: ${fromScreen} → ${previousScreen.screen}`, 'NAVIGATION');
      log.navigation(fromScreen, previousScreen.screen);
      
      log.event('BackNavigation', { 
        fromScreen,
        toScreen: previousScreen.screen,
        method: 'history',
        historyLength: newHistory.length 
      });
      
      setNavigationHistory(newHistory);
      setCurrentScreen(previousScreen.screen);
      
      log.stateChange('App', 
        { currentScreen: fromScreen, historyLength: navigationHistory.length }, 
        { currentScreen: previousScreen.screen, historyLength: newHistory.length }
      );
    } else {
      log.debug(`No navigation history, defaulting to menu from: ${fromScreen}`, 'NAVIGATION');
      log.navigation(fromScreen, 'menu');
      
      log.event('BackNavigation', { 
        fromScreen,
        toScreen: 'menu',
        method: 'default',
        historyLength: 1 
      });
      
      setNavigationHistory([{ screen: 'menu', timestamp: Date.now() }]);
      setCurrentScreen('menu');
      
      log.stateChange('App', 
        { currentScreen: fromScreen, historyLength: navigationHistory.length }, 
        { currentScreen: 'menu', historyLength: 1 }
      );
    }
  };

  const refreshMusicList = async () => {
    const startTime = Date.now();
    log.info('Refreshing music list from cache...', 'MUSIC_REFRESH');
    
    // Load music from cache through centralized system
    try {
      const music = await appStateManager.getMusicTracks('vk');
      const duration = Date.now() - startTime;
      
      setVkMusic(music);
      
      log.info(`Loaded ${music.length} tracks from cache in ${duration}ms`, 'MUSIC_REFRESH');
      await log.event('MusicRefresh', { 
        trackCount: music.length,
        duration,
        source: 'cache' 
      });
      await log.performance('MusicRefresh', duration, { 
        trackCount: music.length,
        source: 'cache' 
      });
      
      log.stateChange('App', 
        { musicTrackCount: vkMusic.length }, 
        { musicTrackCount: music.length }
      );
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      log.error('Error loading music from cache', 'MUSIC_REFRESH', error instanceof Error ? error : new Error(errorMessage));
      await log.event('MusicRefreshError', { 
        error: errorMessage,
        duration 
      });
    }
  };

  const handleConnectionChange = (connected: boolean, type: string) => {
    const previousState = { connected: isCarConnected, type: carType };
    const newState = { connected, type };
    
    log.info(`Car connection change: ${previousState.connected ? 'connected' : 'disconnected'} (${previousState.type}) → ${newState.connected ? 'connected' : 'disconnected'} (${newState.type})`, 'CAR_CONNECTION');
    
    log.event('CarConnectionChange', {
      previousConnected: previousState.connected,
      previousType: previousState.type,
      newConnected: newState.connected,
      newType: newState.type
    });
    
    log.stateChange('App', 
      { isCarConnected: previousState.connected, carType: previousState.type }, 
      { isCarConnected: newState.connected, carType: newState.type }
    );
    
    setIsCarConnected(connected);
    setCarType(type);
  };

  //todo move source auth to sources 
  const handleVkAuth = async (token: string) => {
    const startTime = Date.now();
    
    log.info('VK authentication handler called', 'VK_AUTH');
    log.event('VKAuthHandler', { hasToken: !!token, tokenLength: token?.length || 0 });
    
    if (token === '') {
      // Logout
      log.info('VK logout initiated by user', 'VK_AUTH');
      log.event('VKLogoutInitiated', { fromScreen: currentScreen });
      log.userAction('logout', 'VKAuth', 'user_initiated');
      
      log.stateChange('App', 
        { vkToken: vkToken, musicCount: vkMusic.length, currentScreen }, 
        { vkToken: null, musicCount: 0, currentScreen: 'menu' }
      );
      
      setVkToken(null);
      setVkMusic([]);
      setCurrentScreen('menu');
      
      log.navigation(currentScreen, 'menu');
      return;
    }

    const duration = Date.now() - startTime;
    log.info(`VK authentication successful, token length: ${token.length} (${duration}ms)`, 'VK_AUTH');
    log.event('VKAuthSuccess', { 
      tokenLength: token.length,
      duration,
      fromScreen: currentScreen 
    });
    
    setVkToken(token);
    log.stateChange('App', { vkToken: vkToken }, { vkToken: token });
    
    // Load music from cache through centralized system
    try {
      log.debug('Loading VK music from cache after authentication...', 'VK_AUTH');
      const musicStartTime = Date.now();
      const music = await appStateManager.getMusicTracks('vk');
      const musicDuration = Date.now() - musicStartTime;
      
      log.info(`Loaded ${music.length} tracks from cache in ${musicDuration}ms`, 'VK_AUTH');
      log.event('VKAuthMusicLoaded', { 
        trackCount: music.length,
        duration: musicDuration 
      });
      
      setVkMusic(music);
      setCurrentScreen('music');
      
      log.navigation(currentScreen, 'music');
      log.stateChange('App', 
        { currentScreen, musicCount: vkMusic.length }, 
        { currentScreen: 'music', musicCount: music.length }
      );
    } catch (error) {
      const musicDuration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      log.warn(`Error loading VK music from cache: ${errorMessage}`, 'VK_AUTH');
      log.event('VKAuthMusicError', { 
        error: errorMessage,
        duration: musicDuration 
      });
      
      // Still navigate to music screen, user can fetch from Connection Settings
      setCurrentScreen('music');
      log.navigation(currentScreen, 'music');
      log.info('Navigating to music screen despite cache error', 'VK_AUTH');
    }
  };

  const renderCurrentScreen = () => {
    log.debug(`Rendering screen: ${currentScreen}, VK token: ${vkToken ? 'present' : 'null'}`, 'RENDER');
    
    log.event('ScreenRender', { 
      screen: currentScreen,
      hasVkToken: !!vkToken,
      isRestoringSession,
      isCarConnected,
      carType,
      musicCount: vkMusic.length 
    });
    
    if (isRestoringSession) {
      log.debug('Rendering session restoration screen', 'RENDER');
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fef7ff' }}>
          <ActivityIndicator size="large" color="#6750a4" />
          <Text style={{ marginTop: 16, color: '#1d1b20', fontSize: 16 }}>Restoring session...</Text>
        </View>
      );
    }
    
    log.debug(`Rendering ${currentScreen} screen component`, 'RENDER');
    
    switch (currentScreen) {
      case 'menu':
        log.lifecycle('MenuScreen', 'rendering', { isCarConnected, carType, hasVkToken: !!vkToken });
        return (
          <MenuScreen
            onNavigate={handleNavigate}
            isCarConnected={isCarConnected}
            carType={carType}
            vkToken={vkToken}
            proxyUrl={proxyUrl}
          />
        );
      
      case 'car':
        log.lifecycle('CarScreen', 'rendering', { isCarConnected, carType });
        return (
          <CarScreen
            onBack={handleBackToMenu}
            isCarConnected={isCarConnected}
            carType={carType}
            onConnectionChange={handleConnectionChange}
          />
        );
      
      case 'proxy':
        log.lifecycle('ProxyScreen', 'rendering', { musicCount: vkMusic.length });
        return (
          <ProxyScreen
            onBack={handleBackToMenu}
            vkMusic={vkMusic}
            onMusicFetched={refreshMusicList}
          />
        );
      
      case 'vk-auth':
        log.debug('Rendering VK auth screen', 'RENDER');
        log.lifecycle('VKAuthScreen', 'rendering', { hasVkToken: !!vkToken });
        return (
          <VKAuthScreen
            onBack={handleBackToMenu}
            onAuthSuccess={handleVkAuth}
            vkToken={vkToken}
          />
        );
      
      case 'music':
        log.debug('Rendering music screen', 'RENDER');
        log.lifecycle('MusicScreen', 'rendering', { hasVkToken: !!vkToken, musicCount: vkMusic.length });
        return (
          <MusicScreen
            onBack={() => handleNavigate('menu')}
            vkToken={vkToken!}
            initialMusic={vkMusic}
          />
        );
      
      case 'storage':
        log.lifecycle('StorageScreen', 'rendering', {});
        return (
          <StorageScreen
            onBack={handleBackToMenu}
          />
        );

      case 'cache-settings':
        log.lifecycle('CacheSettingsScreen', 'rendering', {});
        return (
          <CacheSettingsScreen
            navigation={{ goBack: handleBackToMenu }}
          />
        );

      case 'automotive':
        log.lifecycle('AutomotiveScreen', 'rendering', { isCarConnected, carType });
        return (
          <AutomotiveScreen
            onBack={handleBackToMenu}
            isCarConnected={isCarConnected}
            carType={carType}
          />
        );
      
      default:
        log.warn(`Unknown screen requested: ${currentScreen}, falling back to menu`, 'RENDER');
        log.event('UnknownScreenFallback', { requestedScreen: currentScreen });
        log.lifecycle('MenuScreen', 'rendering', { fallback: true, requestedScreen: currentScreen });
        return (
          <MenuScreen
            onNavigate={handleNavigate}
            isCarConnected={isCarConnected}
            carType={carType}
            vkToken={vkToken}
            proxyUrl={proxyUrl}
          />
        );
    }
  };

  return (
    <View style={{ flex: 1 }}>
      {renderCurrentScreen()}
    </View>
  );
}

export default App;
