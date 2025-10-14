package com.carintegration;

import android.app.Service;
import android.content.Intent;
import android.media.browse.MediaBrowser;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.os.Bundle;
import android.service.media.MediaBrowserService;
import android.util.Log;
import androidx.annotation.Nullable;
import java.util.List;
import java.util.ArrayList;

public class CarMediaBrowserService extends MediaBrowserService {
    private static final String TAG = "CarMediaBrowserService";
    private MediaSession mediaSession;
    
    @Override
    public void onCreate() {
        super.onCreate();
        Log.d(TAG, "==========================================");
        Log.d(TAG, "CarMediaBrowserService onCreate()");
        Log.d(TAG, "Service process ID: " + android.os.Process.myPid());
        Log.d(TAG, "==========================================");
        
        // Initialize MediaSession for Android Auto media integration
        mediaSession = new MediaSession(this, "CarMediaSession");
        setSessionToken(mediaSession.getSessionToken());
        
        // Set MediaSession as active - CRITICAL for Android Auto
        mediaSession.setActive(true);
        
        Log.d(TAG, "MediaSession created, token set, and activated");
        Log.d(TAG, "Session token: " + mediaSession.getSessionToken().toString());
        
        // Notify CarIntegrationModule that Android Auto service is starting
        Log.d(TAG, "Notifying CarIntegrationModule of Android Auto connection...");
        CarIntegrationModule.onAndroidAutoConnect();
        Log.d(TAG, "CarIntegrationModule notification sent");
        
        mediaSession.setCallback(new MediaSession.Callback() {
            @Override
            public void onPlay() {
                super.onPlay();
                Log.d(TAG, "MediaSession: onPlay()");
                // Handle play command
            }

            @Override
            public void onPause() {
                super.onPause();
                Log.d(TAG, "MediaSession: onPause()");
                // Handle pause command
            }

            @Override
            public void onSkipToNext() {
                super.onSkipToNext();
                Log.d(TAG, "MediaSession: onSkipToNext()");
                // Handle next command
            }

            @Override
            public void onSkipToPrevious() {
                super.onSkipToPrevious();
                // Handle previous command
            }
        });
    }

    @Nullable
    @Override
    public BrowserRoot onGetRoot(String clientPackageName, int clientUid, Bundle rootHints) {
        Log.d(TAG, "==========================================");
        Log.d(TAG, "onGetRoot called!");
        Log.d(TAG, "Client package: " + clientPackageName);
        Log.d(TAG, "Client UID: " + clientUid);
        Log.d(TAG, "Root hints: " + (rootHints != null ? rootHints.toString() : "null"));
        Log.d(TAG, "==========================================");
        
        // Check if this is an Android Auto connection
        if (clientPackageName != null && (
            clientPackageName.equals("com.google.android.projection.gearhead") ||
            clientPackageName.equals("com.google.android.gms") ||
            clientPackageName.contains("android.auto"))) {
            
            Log.d(TAG, "🚗🚗🚗 ANDROID AUTO CONNECTION DETECTED! 🚗🚗🚗");
            Log.d(TAG, "Package: " + clientPackageName);
            
            // Notify CarIntegrationModule about Android Auto connection
            CarIntegrationModule.onAndroidAutoConnect();
            Log.d(TAG, "✅ Notified CarIntegrationModule of Android Auto connection");
        } else {
            Log.d(TAG, "❌ Non-Android Auto connection from: " + clientPackageName);
        }
        
        // Allow Android Auto to browse our media
        Log.d(TAG, "📁 Returning BrowserRoot for browsing");
        return new BrowserRoot("root", null);
    }

    @Override
    public void onLoadChildren(String parentId, Result<List<MediaBrowser.MediaItem>> result) {
        List<MediaBrowser.MediaItem> mediaItems = new ArrayList<>();
        
        if ("root".equals(parentId)) {
            Log.d(TAG, "Loading root media items for Android Auto");
            
            // BMW iDrive requires specific media structure - add multiple browsable categories
            android.media.MediaMetadata.Builder metadataBuilder1 = new android.media.MediaMetadata.Builder()
                .putString(android.media.MediaMetadata.METADATA_KEY_MEDIA_ID, "library")
                .putString(android.media.MediaMetadata.METADATA_KEY_TITLE, "Music Library")
                .putString(android.media.MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE, "Browse your music")
                .putString(android.media.MediaMetadata.METADATA_KEY_ARTIST, "VK Music")
                .putLong(android.media.MediaMetadata.METADATA_KEY_DURATION, 0);
            
            MediaBrowser.MediaItem mediaItem1 = new MediaBrowser.MediaItem(
                metadataBuilder1.build().getDescription(),
                MediaBrowser.MediaItem.FLAG_BROWSABLE
            );
            mediaItems.add(mediaItem1);
            
            android.media.MediaMetadata.Builder metadataBuilder2 = new android.media.MediaMetadata.Builder()
                .putString(android.media.MediaMetadata.METADATA_KEY_MEDIA_ID, "sample_2")
                .putString(android.media.MediaMetadata.METADATA_KEY_TITLE, "Browse Music")
                .putString(android.media.MediaMetadata.METADATA_KEY_ARTIST, "VK Music App")
                .putLong(android.media.MediaMetadata.METADATA_KEY_DURATION, 200000);
            
            MediaBrowser.MediaItem mediaItem2 = new MediaBrowser.MediaItem(
                metadataBuilder2.build().getDescription(),
                MediaBrowser.MediaItem.FLAG_PLAYABLE
            );
            mediaItems.add(mediaItem2);
            
            Log.d(TAG, "Added " + mediaItems.size() + " media items");
        }
        
        result.sendResult(mediaItems);
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        Log.d(TAG, "CarMediaBrowserService onDestroy()");
        
        // Notify CarIntegrationModule about Android Auto disconnection
        CarIntegrationModule.onAndroidAutoDisconnect();
        Log.d(TAG, "Android Auto disconnected - notified CarIntegrationModule");
        
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
            Log.d(TAG, "MediaSession deactivated and released");
        }
    }
}
