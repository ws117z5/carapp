import React, { useState, useRef } from 'react';
import { View, ActivityIndicator, Alert, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { processVKMusicList, initSession } from './vkApi';
import MaterialSVGIcon from './icons/MaterialSVGIcon';

// Standalone function to process VK music that can be imported
export const processVKMusic = async (audioIds?: string[]) => {
  try {
    const sessionData = await loadSessionFromStorage();
    if (!sessionData) {
      throw new Error('No VK session found. Please login first.');
    }
    
    const { processVKMusicList } = await import('./vkApi');
    
    // Use provided audioIds or default example ones
    const defaultAudioIds = [
      '2623877_456239887_', '2623877_456239886_', '2623877_456239885_', '2623877_456239884_',
      '2623877_456239883_', '2623877_456239882_', '2623877_456239881_', '2623877_456239880_',
      '2623877_456239879_', '2623877_456239877_', '2623877_456239876_', '2623877_456239875_',
      '2623877_456239872_', '2623877_456239871_', '2623877_456239870_', '2623877_456239869_',
      '2623877_456239868_', '2623877_456239867_', '2623877_456239865_', '2623877_456239863_',
      '2623877_456239862_', '2623877_456239861_', '2623877_456239860_', '2623877_456239859_',
      '2623877_456239858_', '2623877_456239857_', '2623877_456239855_', '2623877_456239854_',
      '2623877_456239853_', '2623877_456239852_', '2623877_456239851_', '2623877_456239850_',
      '2623877_456239849_', '2623877_456239848_', '2623877_456239846_', '2623877_456239845_'
    ];
    
    const idsToProcess = audioIds || defaultAudioIds;
    return await processVKMusicList(idsToProcess);
  } catch (error) {
    console.error('Error in processVKMusic:', error);
    throw error;
  }
};

const VK_LOGIN_URL = 'https://vk.com/login';
const VK_SESSION_STORAGE_KEY = 'vk_session_data';

// Function to save session data to AsyncStorage
const saveSessionToStorage = async (sessionData: any) => {
  try {
    await AsyncStorage.setItem(VK_SESSION_STORAGE_KEY, JSON.stringify(sessionData));
    console.log('VK session data saved to local storage');
    
    // Initialize default headers with saved session data
    initSession(sessionData);
    
    return true;
  } catch (error) {
    console.error('Error saving VK session to storage:', error);
    return false;
  }
};

// Function to load session data from AsyncStorage
export const loadSessionFromStorage = async () => {
  try {
    const sessionData = await AsyncStorage.getItem(VK_SESSION_STORAGE_KEY);
    if (sessionData) {
      console.log('VK session data loaded from local storage');
      const parsedSessionData = JSON.parse(sessionData);
      
      // Initialize default headers with loaded session data
      initSession(parsedSessionData);
      
      return parsedSessionData;
    }
    return null;
  } catch (error) {
    console.error('Error loading VK session from storage:', error);
    return null;
  }
};

// Function to clear session data from AsyncStorage
export const clearSessionFromStorage = async () => {
  try {
    await AsyncStorage.removeItem(VK_SESSION_STORAGE_KEY);
    console.log('VK session data cleared from local storage');
    return true;
  } catch (error) {
    console.error('Error clearing VK session from storage:', error);
    return false;
  }
};

// Export VK-related constants for external use
export const VK_CONSTANTS = {
  LOGIN_URL: VK_LOGIN_URL,
  SESSION_STORAGE_KEY: VK_SESSION_STORAGE_KEY,
};

// Export session validation utility
export const isVKSessionValid = (sessionData: any): boolean => {
  return sessionData && 
         (sessionData.sessionId || sessionData.cookies) &&
         sessionData.userName;
};

// Export session info extractor
export const extractVKSessionInfo = (sessionData: any) => {
  if (typeof sessionData === 'string') {
    try {
      sessionData = JSON.parse(sessionData);
    } catch {
      return null;
    }
  }
  
  return {
    userId: sessionData.userId,
    userName: sessionData.userName,
    userPhoto: sessionData.userPhoto,
    sessionId: sessionData.sessionId,
    cookies: sessionData.cookies,
    domain: sessionData.domain,
    timestamp: sessionData.timestamp,
    isValid: isVKSessionValid(sessionData)
  };
};

//2778 medical clerk
//27861
//2
//spiel?

export default function VKOAuthScreen({ onSuccess, onCancel }: {
  onSuccess: (sessionData: string) => void;
  onCancel: () => void;
}) {
  console.log('VKOAuthScreen component mounted');
  
  const [isLoading, setIsLoading] = useState(true);
  const [currentUrl, setCurrentUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const safeAreaInsets = useSafeAreaInsets();
  const webViewRef = useRef<WebView>(null);

  // Check for existing session on mount
  React.useEffect(() => {
    checkExistingSession();
  }, []);

  const checkExistingSession = async () => {
    try {
      console.log('Checking for existing VK session...');
      const existingSession = await loadSessionFromStorage();
      
      if (existingSession) {
        console.log('Found existing VK session:', {
          userId: existingSession.userId,
          userName: existingSession.userName,
          hasSessionId: !!existingSession.sessionId,
          hasCookies: !!existingSession.cookies,
          timestamp: existingSession.timestamp ? new Date(existingSession.timestamp).toLocaleString() : 'Unknown'
        });
        
        // Check if session has required data (either sessionId or cookies)
        const hasValidSession = existingSession.sessionId || existingSession.cookies;
        
        if (hasValidSession) {
          // Stop the loading and show the alert
          setIsLoading(false);
          
          Alert.alert(
            'Existing Session Found',
            `Found saved session for ${existingSession.userName || 'VK User'}.\n\nLast used: ${existingSession.timestamp ? new Date(existingSession.timestamp).toLocaleString() : 'Unknown'}\n\nUse this session?`,
            [
              {
                text: 'Use Existing',
                onPress: () => {
                  console.log('Using existing session');
                  onSuccess(JSON.stringify(existingSession));
                }
              },
              {
                text: 'Login Again',
                style: 'cancel',
                onPress: () => {
                  console.log('User chose to login again');
                  setIsLoading(true);
                  // Continue with WebView loading
                }
              }
            ]
          );
        } else {
          console.log('Existing session found but invalid (missing sessionId and cookies)');
          // Clear invalid session
          await clearSessionFromStorage();
        }
      } else {
        console.log('No existing VK session found');
      }
    } catch (error) {
      console.error('Error checking existing session:', error);
    }
  };

  const extractSessionData = async (webView: any) => {
    // This function is no longer used - session extraction is handled via postMessage
    // Keeping for backward compatibility but JavaScript injection now uses postMessage directly
    return null;
  };

  const handleNavigationStateChange = async (navState: any) => {
    console.log('VK WebView navigation:', navState.url);
    setCurrentUrl(navState.url);
    setIsLoading(navState.loading);
    setError(null); // Clear any previous errors

    // Check if user successfully logged in - look for authenticated VK pages
    // After login, VK can redirect to various pages: /id123, /username, /feed, etc.
    const isAuthenticated = (navState.url.includes('vk.com/') && 
                            !navState.url.includes('login') && 
                            !navState.url.includes('restore') &&
                            !navState.url.includes('captcha') &&
                            !navState.url.includes('signup') &&
                            !navState.url.includes('join') &&
                            navState.url !== 'https://vk.com/' &&
                            navState.url !== 'https://vk.com' &&
                            navState.url !== 'https://vk.com/start') &&
                            !navState.loading;

    if (isAuthenticated) {
      console.log('VK session detected, extracting session information...');
      
      // Wait a bit for the page to fully load, then extract session info only
      setTimeout(() => {
        if (webViewRef.current) {
          console.log('Injecting session extraction script...');
          
          const extractScript = `
            (function() {
              try {
                // ENHANCED DEBUG LOGGING - Get all cookies and detailed page info
                const cookies = document.cookie;
                const currentUrl = window.location.href;
                const currentPath = window.location.pathname;
                const domain = window.location.hostname;
                
                // Log everything we can about the current state
                console.log('=== VK DEBUG SESSION EXTRACTION ===');
                console.log('URL:', currentUrl);
                console.log('Path:', currentPath);
                console.log('Domain:', domain);
                console.log('Document ready state:', document.readyState);
                console.log('Raw cookies:', cookies);
                console.log('Cookies length:', cookies.length);
                console.log('User agent:', navigator.userAgent);
                
                // Parse and log individual cookies
                const cookieArray = cookies.split(';').map(c => c.trim());
                console.log('Individual cookies:');
                cookieArray.forEach((cookie, index) => {
                  const [name, value] = cookie.split('=');
                  console.log(\`  \${index + 1}. \${name} = \${value ? value.substring(0, 20) + '...' : 'empty'}\`);
                });
                
                // Check for various VK cookie patterns
                const cookiePatterns = [
                  'remixsid',
                  'remixuid', 
                  'remixlang',
                  'remixstid',
                  'remixrefkey',
                  'remixdt',
                  'l',
                  'p',
                  'remixlhk',
                  // Additional patterns to check
                  'sid',
                  'uid',
                  'user_id',
                  'session_id',
                  'auth',
                  'token'
                ];
                
                console.log('Checking for VK cookie patterns:');
                const foundCookies = {};
                const allCookieNames = [];
                
                // First, let's see ALL cookie names
                cookieArray.forEach(cookie => {
                  if (cookie) {
                    const [name] = cookie.split('=');
                    if (name) allCookieNames.push(name.trim());
                  }
                });
                console.log('All cookie names found:', allCookieNames);
                
                // Now check patterns
                cookiePatterns.forEach(pattern => {
                  const regex = new RegExp(\`\${pattern}=([^;]+)\`);
                  const match = cookies.match(regex);
                  if (match) {
                    foundCookies[pattern] = match[1];
                    console.log(\`  ✓ Found \${pattern}: \${match[1].substring(0, 10)}...\`);
                  } else {
                    console.log(\`  ✗ Missing \${pattern}\`);
                  }
                });
                
                // Check for any cookie that might contain session info using broader search
                console.log('Searching for session-like cookies...');
                const sessionLikeCookies = {};
                cookieArray.forEach(cookie => {
                  const [name, value] = cookie.split('=');
                  if (name && value) {
                    const cleanName = name.trim();
                    const cleanValue = value.trim();
                    // Look for long values that might be session tokens
                    if (cleanValue.length > 15 && (
                      cleanName.toLowerCase().includes('sid') || 
                      cleanName.toLowerCase().includes('session') ||
                      cleanName.toLowerCase().includes('auth') ||
                      cleanName.toLowerCase().includes('token') ||
                      cleanName.toLowerCase().includes('remix') ||
                      cleanName.toLowerCase().includes('uid') ||
                      cleanName.toLowerCase().includes('user')
                    )) {
                      sessionLikeCookies[cleanName] = cleanValue;
                      console.log(\`  Found session-like: \${cleanName} = \${cleanValue.substring(0, 20)}...\`);
                    }
                  }
                });
                
                // Try different regex patterns for session cookies
                console.log('Trying different regex patterns...');
                const regexPatterns = [
                  { name: 'remixsid (standard)', pattern: /remixsid=([^;]+)/ },
                  { name: 'remixsid (loose)', pattern: /remixsid\s*=\s*([^;]+)/ },
                  { name: 'sid (any)', pattern: /\bsid=([^;]+)/ },
                  { name: 'session (any)', pattern: /session[^=]*=([^;]+)/ },
                  { name: 'remix + sid', pattern: /remix.*sid[^=]*=([^;]+)/ },
                  { name: 'remixuid (standard)', pattern: /remixuid=([^;]+)/ },
                  { name: 'remixuid (loose)', pattern: /remixuid\s*=\s*([^;]+)/ },
                  { name: 'uid (any)', pattern: /\buid=([^;]+)/ },
                  { name: 'user_id (any)', pattern: /user[_-]?id[^=]*=([^;]+)/ }
                ];
                
                const patternResults = {};
                regexPatterns.forEach(({ name, pattern }) => {
                  const match = cookies.match(pattern);
                  if (match) {
                    patternResults[name] = match[1];
                    console.log(\`  ✓ Pattern '\${name}': \${match[1].substring(0, 15)}...\`);
                  }
                });
                
                // Try to find session cookies with broader patterns
                const sessionMatch = cookies.match(/remixsid=([^;]+)/);
                const userIdMatch = cookies.match(/remixuid=([^;]+)/);
                
                // If standard patterns don't work, try the alternatives
                let alternativeSessionId = null;
                let alternativeUserId = null;
                
                if (!sessionMatch) {
                  // Try alternative session patterns
                  for (const [key, value] of Object.entries(patternResults)) {
                    if (key.includes('sid') && value && value.length > 10) {
                      alternativeSessionId = value;
                      console.log(\`Using alternative session ID from \${key}: \${value.substring(0, 15)}...\`);
                      break;
                    }
                  }
                }
                
                if (!userIdMatch) {
                  // Try alternative user ID patterns
                  for (const [key, value] of Object.entries(patternResults)) {
                    if (key.includes('uid') || key.includes('user')) {
                      alternativeUserId = value;
                      console.log(\`Using alternative user ID from \${key}: \${value.substring(0, 15)}...\`);
                      break;
                    }
                  }
                }
                
                // Check localStorage and sessionStorage for VK data
                let localStorageData = {};
                let sessionStorageData = {};
                try {
                  console.log('Checking localStorage...');
                  for (let i = 0; i < localStorage.length; i++) {
                    const key = localStorage.key(i);
                    if (key && key.includes('vk') || key.includes('remix')) {
                      localStorageData[key] = localStorage.getItem(key);
                      console.log(\`  localStorage[\${key}] = \${localStorage.getItem(key)?.substring(0, 50)}...\`);
                    }
                  }
                  
                  console.log('Checking sessionStorage...');
                  for (let i = 0; i < sessionStorage.length; i++) {
                    const key = sessionStorage.key(i);
                    if (key && key.includes('vk') || key.includes('remix')) {
                      sessionStorageData[key] = sessionStorage.getItem(key);
                      console.log(\`  sessionStorage[\${key}] = \${sessionStorage.getItem(key)?.substring(0, 50)}...\`);
                    }
                  }
                } catch (storageError) {
                  console.log('Storage access error:', storageError.message);
                }
                
                // Check for meta tags with user info
                const metaTags = Array.from(document.getElementsByTagName('meta'));
                const vkMeta = {};
                metaTags.forEach(meta => {
                  const name = meta.getAttribute('name') || meta.getAttribute('property');
                  if (name && (name.includes('vk') || name.includes('user'))) {
                    vkMeta[name] = meta.getAttribute('content');
                    console.log(\`  Meta: \${name} = \${meta.getAttribute('content')}\`);
                  }
                });
                
                // Try to get user info from page
                let userName = '';
                let userPhoto = '';
                
                const nameSelectors = [
                  '.TopNavBtn__profileName',
                  '.HeaderNav__userName', 
                  '.page_name',
                  '.UserInfo__name',
                  '.top_profile_name',
                  'h1.page_name',
                  '.left_label .labeled',
                  '#page_name',
                  '[data-test-id="username"]',
                  '.profile_name'
                ];
                
                console.log('Looking for user name elements...');
                for (const selector of nameSelectors) {
                  const nameElement = document.querySelector(selector);
                  if (nameElement) {
                    const text = (nameElement.textContent || nameElement.innerText || '').trim();
                    console.log(\`  Found element \${selector}: "\${text}"\`);
                    if (text && !userName) {
                      userName = text;
                    }
                  }
                }
                
                const photoSelectors = [
                  '.TopNavBtn__profileImg img',
                  '.HeaderNav__userPhoto img',
                  '.page_avatar img',
                  '.top_profile_photo img',
                  '.left_menu .photo img',
                  '[data-test-id="user-photo"] img'
                ];
                
                console.log('Looking for user photo elements...');
                for (const selector of photoSelectors) {
                  const photoElement = document.querySelector(selector);
                  if (photoElement && photoElement.src) {
                    console.log(\`  Found photo \${selector}: \${photoElement.src.substring(0, 50)}...\`);
                    if (!userPhoto) {
                      userPhoto = photoElement.src;
                    }
                  }
                }
                
                // Build comprehensive debug data
                const debugData = {
                  sessionId: sessionMatch ? sessionMatch[1] : alternativeSessionId,
                  userId: userIdMatch ? userIdMatch[1] : alternativeUserId,
                  cookies: cookies,
                  cookiesArray: cookieArray,
                  foundCookies: foundCookies,
                  allCookieNames: allCookieNames,
                  sessionLikeCookies: sessionLikeCookies,
                  patternResults: patternResults,
                  alternativeSessionId: alternativeSessionId,
                  alternativeUserId: alternativeUserId,
                  localStorageData: localStorageData,
                  sessionStorageData: sessionStorageData,
                  metaTags: vkMeta,
                  userAgent: navigator.userAgent,
                  userName: userName,
                  userPhoto: userPhoto,
                  url: currentUrl,
                  path: currentPath,
                  domain: domain,
                  timestamp: Date.now(),
                  isFromFeed: currentUrl.includes('/feed'),
                  isFromProfile: currentPath.length > 1 && !currentPath.includes('/feed'),
                  documentReadyState: document.readyState,
                  pageTitle: document.title
                };
                
                console.log('Complete debug data:', debugData);
                
                // Always send all cookies without parsing - let React Native handle it
                console.log('✓ Sending all cookies for external parsing');
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'RAW_COOKIES',
                  cookies: cookies,
                  cookiesArray: cookieArray,
                  allCookieNames: allCookieNames,
                  userName: userName,
                  userPhoto: userPhoto,
                  url: currentUrl,
                  path: currentPath,
                  domain: domain,
                  timestamp: Date.now(),
                  isFromFeed: currentUrl.includes('/feed'),
                  isFromProfile: currentPath.length > 1 && !currentPath.includes('/feed'),
                  documentReadyState: document.readyState,
                  pageTitle: document.title,
                  userAgent: navigator.userAgent
                }));
                
                return 'COOKIES_SENT_FOR_PARSING';
              } catch (error) {
                console.error('Error in session extraction:', error);
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'EXTRACTION_ERROR',
                  error: 'Session extraction failed: ' + error.message,
                  stack: error.stack,
                  url: window.location.href
                }));
                return 'ERROR: ' + error.message;
              }
            })();
          `;
          
          console.log('Injecting session extraction script...');
          webViewRef.current.injectJavaScript(extractScript);

        }
      }, 1500);
    }
  };

  const handleError = (syntheticEvent: any) => {
    const { nativeEvent } = syntheticEvent;
    console.error('VK WebView error:', nativeEvent);
    setError(`Failed to load VK: ${nativeEvent.description || 'Unknown error'}`);
    setIsLoading(false);
    
    // If WebView fails to load, automatically check for existing session
    setTimeout(() => {
      checkExistingSession();
    }, 1000);
  };

  const handleHttpError = (syntheticEvent: any) => {
    const { nativeEvent } = syntheticEvent;
    console.error('VK WebView HTTP error:', nativeEvent);
    setError(`HTTP Error: ${nativeEvent.statusCode} - ${nativeEvent.description || 'Connection failed'}`);
    setIsLoading(false);
    
    // If WebView fails to load, automatically check for existing session
    setTimeout(() => {
      checkExistingSession();
    }, 1000);
  };

  const retryLoad = () => {
    setError(null);
    setIsLoading(true);
  };

  const testMusicProcessing = async () => {
    try {
      const existingSession = await loadSessionFromStorage();
      if (existingSession) {
        console.log('Testing music processing with existing session...');
        await processMusicAfterLogin(existingSession);
      } else {
        Alert.alert('No Session', 'Please log in first to test music processing');
      }
    } catch (error) {
      console.error('Error testing music processing:', error);
      Alert.alert('Error', `Failed to test music processing: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const checkSessionManually = async () => {
    console.log('Manual session check requested');
    setIsLoading(false); // Stop WebView loading
    await checkExistingSession();
  };

  const injectDebugScript = () => {
    if (webViewRef.current) {
      console.log('Manually injecting debug script...');
      const debugScript = `
        (function() {
          console.log('=== MANUAL DEBUG INJECTION ===');
          console.log('Current URL:', window.location.href);
          console.log('Document ready state:', document.readyState);
          console.log('All cookies:', document.cookie);
          
          // Parse and list all cookies individually
          const allCookies = document.cookie.split(';').map(c => c.trim());
          console.log('=== ALL COOKIES BREAKDOWN ===');
          const cookieData = {};
          allCookies.forEach((cookie, index) => {
            if (cookie) {
              const [name, value] = cookie.split('=');
              const cleanName = name ? name.trim() : '';
              const cleanValue = value ? value.trim() : '';
              cookieData[cleanName] = cleanValue;
              console.log(\`\${index + 1}. \${cleanName} = \${cleanValue.substring(0, 30)}\${cleanValue.length > 30 ? '...' : ''}\`);
            }
          });
          
          // Send immediate debug info with all cookie details
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'MANUAL_DEBUG',
            url: window.location.href,
            cookies: document.cookie,
            cookieData: cookieData,
            cookieCount: allCookies.length,
            readyState: document.readyState,
            title: document.title,
            timestamp: Date.now()
          }));
        })();
      `;
      webViewRef.current.injectJavaScript(debugScript);
    }
  };

  const handleMessage = async (event: any) => {
    try {
      console.log('Raw message received from WebView:', event.nativeEvent.data);
      
      // Handle case where data might be a stringified promise or object
      let parsedData;
      try {
        parsedData = JSON.parse(event.nativeEvent.data);
      } catch (parseError) {
        console.log('Failed to parse JSON, treating as string:', event.nativeEvent.data);
        return;
      }
      
      console.log('Parsed message data:', parsedData);
      
      // Check if this is a promise-like object (has _h, _i, _k properties)
      if (parsedData._h !== undefined || parsedData._i !== undefined || parsedData._k !== undefined) {
        console.log('Received promise-like object, ignoring:', parsedData);
        return;
      }
      
      // Handle different message types
      switch (parsedData.type) {
        case 'RAW_COOKIES':
          
          // Pass the raw cookies to your success handler for external parsing
          const cookieData = {
            cookies: parsedData.cookies,
            cookiesArray: parsedData.cookiesArray,
            allCookieNames: parsedData.allCookieNames,
            userName: parsedData.userName,
            userPhoto: parsedData.userPhoto,
            url: parsedData.url,
            domain: parsedData.domain,
            timestamp: parsedData.timestamp,
            pageTitle: parsedData.pageTitle,
            userAgent: parsedData.userAgent
          };
          
          // Save raw cookie data to local storage
          const cookieSaved = await saveSessionToStorage(cookieData);
          if (cookieSaved) {
            console.log('Raw cookie data successfully saved to local storage');
          }
          
          // Close the WebView and pass raw cookie data
          onSuccess(JSON.stringify(cookieData));
          
          // Show success message
          setTimeout(() => {
            Alert.alert(
              'Cookies Retrieved',
              `Got ${parsedData.cookies.length} characters of cookie data from VK.\nUser: ${parsedData.userName || 'Unknown'}\nDomain: ${parsedData.domain}\n\nReady for external parsing.`,
              [
                { text: 'Process Music', onPress: () => processMusicAfterLogin(cookieData) },
                { text: 'Close', style: 'cancel' }
              ]
            );
          }, 500);
          break;
          
        case 'DEBUG_INFO':
          console.log('=== VK DEBUG INFO RECEIVED ===');
          console.log('URL:', parsedData.url);
          console.log('Cookies length:', parsedData.cookies.length);
          console.log('All cookie names:', parsedData.allCookieNames);
          console.log('Found cookies:', parsedData.foundCookies);
          console.log('Session-like cookies:', parsedData.sessionLikeCookies);
          console.log('Pattern results:', parsedData.patternResults);
          console.log('Alternative session ID:', parsedData.alternativeSessionId);
          console.log('Alternative user ID:', parsedData.alternativeUserId);
          console.log('localStorage data:', parsedData.localStorageData);
          console.log('sessionStorage data:', parsedData.sessionStorageData);
          console.log('Meta tags:', parsedData.metaTags);
          console.log('User name:', parsedData.userName);
          console.log('User photo:', parsedData.userPhoto);
          console.log('Document ready state:', parsedData.documentReadyState);
          console.log('Page title:', parsedData.pageTitle);
          console.log('Individual cookies:', parsedData.cookiesArray);
          
          // Show enhanced debug alert with cookie analysis
          const cookieAnalysis = Object.keys(parsedData.sessionLikeCookies || {}).length > 0 
            ? `Session-like cookies: ${Object.keys(parsedData.sessionLikeCookies).join(', ')}`
            : 'No session-like cookies found';
          
          Alert.alert(
            'Enhanced Debug Info',
            `URL: ${parsedData.url}\n\nCookies: ${parsedData.cookies.length} chars\nCookie names: ${(parsedData.allCookieNames || []).length}\n\nSession ID: ${parsedData.sessionId ? 'FOUND' : 'MISSING'}\nUser ID: ${parsedData.userId ? 'FOUND' : 'MISSING'}\n\nAlternative Session: ${parsedData.alternativeSessionId ? 'FOUND' : 'NONE'}\nAlternative User: ${parsedData.alternativeUserId ? 'FOUND' : 'NONE'}\n\n${cookieAnalysis}\n\nUser Name: ${parsedData.userName || 'Not found'}\nReady State: ${parsedData.documentReadyState}`,
            [{ text: 'OK' }]
          );
          break;
          
        case 'SESSION_SUCCESS':
          console.log('Valid session data received:', {
            userId: parsedData.userId,
            userName: parsedData.userName,
            hasSession: !!parsedData.sessionId,
            isFromFeed: parsedData.isFromFeed,
            isFromProfile: parsedData.isFromProfile,
            url: parsedData.url,
            cookiesLength: parsedData.cookies.length,
            retryAttempt: parsedData.retryAttempt
          });
          
          // Save session data to local storage
          let saved = await saveSessionToStorage(parsedData);
          if (saved) {
            console.log('Session data successfully saved to local storage');
          }
          
          // Close the WebView and pass session data
          onSuccess(JSON.stringify(parsedData));
          
          // Show success message after closing
          setTimeout(() => {
            Alert.alert(
              'Login Successful',
              `Welcome ${parsedData.userName || 'VK User'}! Session saved to local storage. Ready to fetch music.${parsedData.retryAttempt ? ` (Found on retry ${parsedData.retryAttempt})` : ''}`
            );
          }, 500);
          break;
          
        case 'SESSION_ERROR':
          console.error('Session extraction error:', parsedData.error);
          console.log('Error details:', {
            url: parsedData.url,
            cookies: parsedData.cookies,
            debugInfo: parsedData.debugInfo,
            retryAttempt: parsedData.retryAttempt
          });
          Alert.alert(
            'Session Extraction Error',
            `Could not extract VK session: ${parsedData.error}\n\nDebug Info:\n• Cookies length: ${parsedData.debugInfo?.cookiesLength || 0}\n• Has VK cookies: ${parsedData.debugInfo?.hasAnyVkCookies ? 'Yes' : 'No'}\n• Page title: ${parsedData.debugInfo?.pageTitle || 'Unknown'}\n• Retry attempt: ${parsedData.retryAttempt || 0}`,
            [
              { 
                text: 'Retry', 
                onPress: () => {
                  if (webViewRef.current) {
                    webViewRef.current.reload();
                  }
                }
              },
              { text: 'Cancel', onPress: onCancel }
            ]
          );
          break;
          
        case 'EXTRACTION_ERROR':
          console.error('JavaScript extraction error:', parsedData.error);
          console.error('Stack trace:', parsedData.stack);
          Alert.alert(
            'JavaScript Error',
            `Script execution failed: ${parsedData.error}\n\nCheck the console for full stack trace.`,
            [
              { 
                text: 'Retry', 
                onPress: () => {
                  if (webViewRef.current) {
                    webViewRef.current.reload();
                  }
                }
              },
              { text: 'Cancel', onPress: onCancel }
            ]
          );
          break;
          
        case 'MANUAL_DEBUG':
          console.log('=== MANUAL DEBUG INFO ===');
          console.log('URL:', parsedData.url);
          console.log('Cookies:', parsedData.cookies);
          console.log('Cookie data:', parsedData.cookieData);
          console.log('Cookie count:', parsedData.cookieCount);
          console.log('Ready State:', parsedData.readyState);
          console.log('Title:', parsedData.title);
          
          // Create a detailed cookie list for the alert
          const cookieList = Object.entries(parsedData.cookieData || {})
            .slice(0, 10) // Show first 10 cookies
            .map(([name, value]) => `${name}: ${String(value).substring(0, 20)}${String(value).length > 20 ? '...' : ''}`)
            .join('\n');
          
          Alert.alert(
            'Manual Debug - Cookie Analysis',
            `URL: ${parsedData.url}\n\nCookies: ${parsedData.cookies.length} chars\nCookie count: ${parsedData.cookieCount}\n\nFirst 10 cookies:\n${cookieList}\n\nReady: ${parsedData.readyState}\nTitle: ${parsedData.title}`,
            [
              { text: 'Copy Cookies', onPress: () => {
                // This would copy to clipboard if available
                console.log('Full cookie string:', parsedData.cookies);
              }},
              { text: 'OK' }
            ]
          );
          break;
          
        default:
          // Handle legacy messages or session data without type
          if (parsedData.sessionId && parsedData.userId) {
            console.log('Legacy session data received:', {
              userId: parsedData.userId,
              userName: parsedData.userName,
              hasSession: !!parsedData.sessionId,
              isFromFeed: parsedData.isFromFeed,
              isFromProfile: parsedData.isFromProfile,
              url: parsedData.url,
              cookiesLength: parsedData.cookies.length
            });
            
            // Save session data to local storage
            let saved = await saveSessionToStorage(parsedData);
            if (saved) {
              console.log('Session data successfully saved to local storage');
            }
            
            // Close the WebView and pass session data
            onSuccess(JSON.stringify(parsedData));
            
            // Show success message after closing
            setTimeout(() => {
              Alert.alert(
                'Login Successful',
                `Welcome ${parsedData.userName || 'VK User'}! Session saved to local storage. Ready to fetch music.`
              );
            }, 500);
          }
          // Handle legacy error messages
          else if (parsedData.error) {
            console.error('Legacy session extraction error:', parsedData.error);
            console.log('Legacy error details:', {
              url: parsedData.url,
              cookies: parsedData.cookies
            });
            Alert.alert(
              'Session Extraction Error',
              `Could not extract VK session: ${parsedData.error}\n\nTry refreshing or logging in again.`,
              [
                { 
                  text: 'Retry', 
                  onPress: () => {
                    if (webViewRef.current) {
                      webViewRef.current.reload();
                    }
                  }
                },
                { text: 'Cancel', onPress: onCancel }
              ]
            );
          }
          // Handle incomplete data
          else {
            console.log('Incomplete or unknown data received:', parsedData);
          }
          break;
      }
    } catch (error) {
      console.error('Failed to process message data:', error);
      console.error('Raw data:', event.nativeEvent.data);
    }
  };

  // Function to process VK music with m3u8liker after login
  const processMusicAfterLogin = async (sessionData: any) => {
    try {
      console.log('Starting VK music processing...');
      
      // Parse session data if it's a string
      const sessionInfo = typeof sessionData === 'string' ? JSON.parse(sessionData) : sessionData;
      
      // Example audio IDs from the user's request
      const exampleAudioIds = [
        '2623877_456239887_', '2623877_456239886_', '2623877_456239885_', '2623877_456239884_',
        '2623877_456239883_', '2623877_456239882_', '2623877_456239881_', '2623877_456239880_',
        '2623877_456239879_', '2623877_456239877_', '2623877_456239876_', '2623877_456239875_',
        '2623877_456239872_', '2623877_456239871_', '2623877_456239870_', '2623877_456239869_',
        '2623877_456239868_', '2623877_456239867_', '2623877_456239865_', '2623877_456239863_',
        '2623877_456239862_', '2623877_456239861_', '2623877_456239860_', '2623877_456239859_',
        '2623877_456239858_', '2623877_456239857_', '2623877_456239855_', '2623877_456239854_',
        '2623877_456239853_', '2623877_456239852_', '2623877_456239851_', '2623877_456239850_',
        '2623877_456239849_', '2623877_456239848_', '2623877_456239846_', '2623877_456239845_'
      ];
      
      // Process the music list
      const processedTracks = await processVKMusicList(exampleAudioIds);
      
      console.log('Music processing completed:', processedTracks.length, 'tracks processed');
      
      // Show results
      Alert.alert(
        'Music Processing Complete',
        `Successfully processed ${processedTracks.length} tracks.\n\nSample track:\n${processedTracks[0]?.artist} - ${processedTracks[0]?.title}\nURL: ${processedTracks[0]?.url?.substring(0, 50)}...`,
        [{ text: 'OK' }]
      );
      
      return processedTracks;
    } catch (error) {
      console.error('Error processing VK music:', error);
      Alert.alert(
        'Music Processing Error',
        `Failed to process VK music: ${error instanceof Error ? error.message : String(error)}`,
        [{ text: 'OK' }]
      );
      return [];
    }
  };

/**
 * scanScope
 * Script to trace debug console scope for some parameter
 * @param whatToScan 
 * @param scanValue 
 */
let scanScope = (whatToScan: any, scanValue: string) => {
	for (var key in whatToScan) {
		if (whatToScan[key].includes(scanValue)) {
			console.log(key + ' = ' + whatToScan[key]); 		
		} else {
			if ((typeof whatToScan[key] === "object") && (key !== null)) {
				scanScope(whatToScan[key], scanValue);
			}
		}
	}
}

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: safeAreaInsets.top + 10 }]}>
        <TouchableOpacity onPress={onCancel} style={styles.cancelButton}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Login to VK</Text>
        <View style={styles.headerButtons}>
          <TouchableOpacity onPress={checkSessionManually} style={styles.sessionButton}>
            <Text style={styles.debugButtonText}>Session</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={testMusicProcessing} style={styles.musicButton}>
            <Text style={styles.debugButtonText}>Music</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={injectDebugScript} style={styles.debugButton}>
            <Text style={styles.debugButtonText}>Debug</Text>
          </TouchableOpacity>
        </View>
      </View>

      {error ? (
        <View style={styles.errorContainer}>
          <MaterialSVGIcon name="warning" size={48} color="#FF5252" />
          <Text style={styles.errorTitle}>Connection Error</Text>
          <Text style={styles.errorText}>{error}</Text>
          <View style={styles.errorButtons}>
            <TouchableOpacity style={styles.retryButton} onPress={retryLoad}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sessionCheckButton} onPress={checkSessionManually}>
              <Text style={styles.sessionCheckButtonText}>Check Saved Session</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <>
          {isLoading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color="#6750a4" />
              <Text style={styles.loadingText}>Loading VK...</Text>
            </View>
          )}

          <WebView
            ref={webViewRef}
            source={{ uri: VK_LOGIN_URL }}
            startInLoadingState={true}
            onNavigationStateChange={handleNavigationStateChange}
            onMessage={handleMessage}
            onError={handleError}
            onHttpError={handleHttpError}
            userAgent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36"
            sharedCookiesEnabled={true}
            thirdPartyCookiesEnabled={true}
            style={styles.webview}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            allowsBackForwardNavigationGestures={true}
            scalesPageToFit={false}
            showsHorizontalScrollIndicator={true}
            showsVerticalScrollIndicator={true}
            onLoadStart={() => {
              console.log('VK WebView load started');
              setIsLoading(true);
            }}
            onLoadEnd={() => {
              console.log('VK WebView load ended');
              setIsLoading(false);
            }}
          />
        </>
      )}

      <View style={[styles.footer, { paddingBottom: safeAreaInsets.bottom + 10 }]}>
        <Text style={styles.footerText}>
          {error ? 'Check your internet connection and try again' : 'Please log in to your VK account to continue'}
        </Text>
        <Text style={styles.urlText}>
          Current: {currentUrl.length > 50 ? currentUrl.substring(0, 50) + '...' : currentUrl || 'Loading...'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fef7ff', // Material 3 surface container lowest
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: '#6750a4', // Material 3 primary
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    backgroundColor: '#fef7ff', // Material 3 surface container lowest
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: '500',
    color: '#ba1a1a', // Material 3 error
    marginBottom: 12,
    textAlign: 'center',
    fontFamily: 'System',
  },
  errorText: {
    fontSize: 14,
    color: '#49454f', // Material 3 on surface variant
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
    fontFamily: 'System',
  },
  retryButton: {
    backgroundColor: '#6750a4', // Material 3 primary
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20, // Material 3 full corner radius
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    marginHorizontal: 8,
  },
  retryButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
  },
  errorButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  sessionCheckButton: {
    backgroundColor: '#7c4dff', // Material 3 secondary
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    marginHorizontal: 8,
  },
  sessionCheckButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
  },
  cancelButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  cancelButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
  },
  debugButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.16)', // Material 3 primary container with opacity
    borderRadius: 12,
    marginRight: 4,
  },
  debugButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 12,
    fontWeight: '500',
    fontFamily: 'System',
  },
  headerTitle: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 22,
    fontWeight: '400',
    fontFamily: 'System',
  },
  placeholder: {
    width: 80,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(103, 80, 164, 0.08)', // Material 3 primary with low opacity
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#6750a4', // Material 3 primary
    fontWeight: '500',
    fontFamily: 'System',
  },
  webview: {
    flex: 1,
    backgroundColor: '#ffffff', // Material 3 surface
  },
  footer: {
    backgroundColor: '#f7f2fa', // Material 3 surface container high
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#cac4d0', // Material 3 outline variant
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  footerText: {
    fontSize: 14,
    color: '#49454f', // Material 3 on surface variant
    textAlign: 'center',
    marginBottom: 8,
    fontFamily: 'System',
    lineHeight: 20,
  },
  urlText: {
    fontSize: 12,
    color: '#79747e', // Material 3 outline
    textAlign: 'center',
    fontFamily: 'monospace',
    letterSpacing: 0.4,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  musicButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.16)', // Material 3 primary container with opacity
    borderRadius: 12,
    marginRight: 4,
  },
  sessionButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.16)', // Material 3 primary container with opacity
    borderRadius: 12,
    marginRight: 4,
  },
});
