package com.car_app;

import android.util.Log;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.Promise;
import javax.annotation.Nonnull;

public class NativeLoggerModule extends ReactContextBaseJavaModule {
    private static final String MODULE_NAME = "NativeLogger";
    private static final String TAG = "ReactNative";

    public NativeLoggerModule(ReactApplicationContext reactContext) {
        super(reactContext);
    }

    @Nonnull
    @Override
    public String getName() {
        return MODULE_NAME;
    }

    @ReactMethod
    public void logDebug(String tag, String message) {
        Log.d(tag != null ? tag : TAG, message != null ? message : "");
    }

    @ReactMethod
    public void logInfo(String tag, String message) {
        Log.i(tag != null ? tag : TAG, message != null ? message : "");
    }

    @ReactMethod
    public void logWarn(String tag, String message) {
        Log.w(tag != null ? tag : TAG, message != null ? message : "");
    }

    @ReactMethod
    public void logError(String tag, String message) {
        Log.e(tag != null ? tag : TAG, message != null ? message : "");
    }

    @ReactMethod
    public void logVerbose(String tag, String message) {
        Log.v(tag != null ? tag : TAG, message != null ? message : "");
    }

    @ReactMethod
    public void logEvent(String eventName, String data, Promise promise) {
        try {
            String logMessage = String.format("[EVENT] %s: %s", 
                eventName != null ? eventName : "Unknown", 
                data != null ? data : "");
            Log.i(TAG + "_EVENT", logMessage);
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("LOGGING_ERROR", "Failed to log event", e);
        }
    }

    @ReactMethod
    public void logNavigation(String fromScreen, String toScreen) {
        String logMessage = String.format("[NAVIGATION] %s -> %s", 
            fromScreen != null ? fromScreen : "Unknown", 
            toScreen != null ? toScreen : "Unknown");
        Log.i(TAG + "_NAV", logMessage);
    }

    @ReactMethod
    public void logUserAction(String action, String component, String details) {
        String logMessage = String.format("[USER_ACTION] %s on %s: %s", 
            action != null ? action : "Unknown", 
            component != null ? component : "Unknown",
            details != null ? details : "");
        Log.i(TAG + "_USER", logMessage);
    }

    @ReactMethod
    public void logNetworkRequest(String method, String url, int statusCode, String duration) {
        String logMessage = String.format("[NETWORK] %s %s -> %d (%sms)", 
            method != null ? method : "Unknown", 
            url != null ? url : "Unknown",
            statusCode,
            duration != null ? duration : "?");
        Log.i(TAG + "_NET", logMessage);
    }
}