package com.carintegration;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.modules.core.DeviceEventManagerModule;
import androidx.annotation.NonNull;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.util.Log;

public class CarIntegrationModule extends ReactContextBaseJavaModule {
    
    private static final String MODULE_NAME = "CarIntegration";
    private ReactApplicationContext reactContext;
    private boolean isCarConnected = false;
    private static CarIntegrationModule instance;

    public CarIntegrationModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
        instance = this; // Store static reference for service callbacks
        checkAndroidAutoConnection();
    }

    @NonNull
    @Override
    public String getName() {
        return MODULE_NAME;
    }

    @ReactMethod
    public void setTemplate(ReadableMap templateData, Promise promise) {
        try {
            if (!isCarConnected) {
                promise.reject("NO_ANDROID_AUTO", "Android Auto not connected");
                return;
            }
            
            // Implementation for setting Android Auto template
            // This would integrate with the Android Auto framework
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("TEMPLATE_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void pushTemplate(ReadableMap templateData, boolean animated, Promise promise) {
        try {
            if (!isCarConnected) {
                promise.reject("NO_ANDROID_AUTO", "Android Auto not connected");
                return;
            }
            
            // Implementation for pushing Android Auto template
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("TEMPLATE_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void popTemplate(boolean animated, Promise promise) {
        try {
            if (!isCarConnected) {
                promise.reject("NO_ANDROID_AUTO", "Android Auto not connected");
                return;
            }
            
            // Implementation for popping Android Auto template
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("TEMPLATE_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void updateNowPlayingInfo(String title, String artist, String artworkUrl, Promise promise) {
        try {
            // Implementation for updating now playing info in Android Auto
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("NOW_PLAYING_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void isCarConnected(Promise promise) {
        try {
            checkAndroidAutoConnection();
            promise.resolve(isCarConnected);
        } catch (Exception e) {
            promise.reject("CONNECTION_CHECK_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void getCarType(Promise promise) {
        android.util.Log.d("CarIntegration", "getCarType called, isCarConnected: " + isCarConnected);
        if (isCarConnected) {
            promise.resolve("androidauto");
        } else {
            promise.resolve("none");
        }
    }
    
    @ReactMethod
    public void checkConnection(Promise promise) {
        android.util.Log.d("CarIntegration", "checkConnection called");
        checkAndroidAutoConnection();
        promise.resolve(isCarConnected);
    }
    
    @ReactMethod
    public void forceCarConnection(boolean connected, Promise promise) {
        try {
            isCarConnected = connected;
            
            if (connected) {
                // Simulate Android Auto connection
                WritableMap params = Arguments.createMap();
                params.putString("type", "androidauto");
                sendEvent("CarConnect", "androidauto");
            } else {
                sendEvent("CarDisconnect", null);
            }
            
            promise.resolve(connected);
        } catch (Exception e) {
            promise.reject("FORCE_CONNECTION_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void updateNowPlaying(ReadableMap track, Promise promise) {
        try {
            if (!isCarConnected) {
                promise.reject("NO_CAR_CONNECTION", "No car connected");
                return;
            }

            // Extract track information
            String title = track.hasKey("title") ? track.getString("title") : "Unknown Title";
            String artist = track.hasKey("artist") ? track.getString("artist") : "Unknown Artist";
            
            Log.d("CarIntegrationModule", "Updating now playing: " + artist + " - " + title);
            
            // TODO: Update Android Auto now playing info
            // This would integrate with MediaSession to show current track in car display
            
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("NOW_PLAYING_ERROR", e.getMessage());
        }
    }

    private void checkAndroidAutoConnection() {
        try {
            android.util.Log.d("CarIntegration", "checkAndroidAutoConnection called");
            
            // Check if Android Auto is connected by looking for automotive features
            PackageManager packageManager = reactContext.getPackageManager();
            isCarConnected = packageManager.hasSystemFeature(PackageManager.FEATURE_AUTOMOTIVE);
            android.util.Log.d("CarIntegration", "FEATURE_AUTOMOTIVE: " + isCarConnected);
            
            // Alternative check - see if we're running in car mode
            if (!isCarConnected) {
                try {
                    android.app.UiModeManager uiModeManager = 
                        (android.app.UiModeManager) reactContext.getSystemService(android.content.Context.UI_MODE_SERVICE);
                    if (uiModeManager != null) {
                        int currentMode = uiModeManager.getCurrentModeType();
                        isCarConnected = (currentMode == android.content.res.Configuration.UI_MODE_TYPE_CAR);
                        android.util.Log.d("CarIntegration", "UI_MODE_TYPE_CAR: " + isCarConnected + ", mode: " + currentMode);
                    }
                } catch (Exception e) {
                    android.util.Log.e("CarIntegration", "Error checking UI mode", e);
                    isCarConnected = false;
                }
            }
            
            android.util.Log.d("CarIntegration", "Final isCarConnected: " + isCarConnected);
        } catch (Exception e) {
            android.util.Log.e("CarIntegration", "Error in checkAndroidAutoConnection", e);
            isCarConnected = false;
        }
    }

    private void sendEvent(String eventName, Object data) {
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
            .emit(eventName, data);
    }

    public void onCarConnected() {
        isCarConnected = true;
        sendEvent("CarConnect", "androidauto");
    }

    public void onCarDisconnected() {
        isCarConnected = false;
        sendEvent("CarDisconnect", null);
    }

    // Static methods for MediaBrowserService to call
    public static void onAndroidAutoConnect() {
        if (instance != null) {
            instance.onCarConnected();
        }
    }

    public static void onAndroidAutoDisconnect() {
        if (instance != null) {
            instance.onCarDisconnected();
        }
    }

    @ReactMethod
    public void addListener(String eventName) {
        // Required for NativeEventEmitter - no-op for now
    }

    @ReactMethod
    public void removeListeners(Integer count) {
        // Required for NativeEventEmitter - no-op for now
    }

    @ReactMethod
    public void testModule(Promise promise) {
        try {
            promise.resolve("CarIntegration native module is working!");
        } catch (Exception e) {
            promise.reject("TEST_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void testCarConnection(Promise promise) {
        try {
            // Simulate car connection for testing
            onCarConnected();
            promise.resolve("Android Auto connection test successful!");
        } catch (Exception e) {
            promise.reject("TEST_ERROR", e.getMessage());
        }
    }
}
