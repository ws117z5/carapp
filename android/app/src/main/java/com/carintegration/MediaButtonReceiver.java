package com.carintegration;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.view.KeyEvent;

public class MediaButtonReceiver extends BroadcastReceiver {
    
    @Override
    public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_MEDIA_BUTTON.equals(intent.getAction())) {
            KeyEvent event = (KeyEvent) intent.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
            if (event != null && event.getAction() == KeyEvent.ACTION_DOWN) {
                switch (event.getKeyCode()) {
                    case KeyEvent.KEYCODE_MEDIA_PLAY:
                        // Handle play
                        break;
                    case KeyEvent.KEYCODE_MEDIA_PAUSE:
                        // Handle pause
                        break;
                    case KeyEvent.KEYCODE_MEDIA_NEXT:
                        // Handle next
                        break;
                    case KeyEvent.KEYCODE_MEDIA_PREVIOUS:
                        // Handle previous
                        break;
                    case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
                        // Handle play/pause toggle
                        break;
                }
            }
        }
    }
}
