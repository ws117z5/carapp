import React, { useEffect, useState } from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';
import CarIntegration from './CarIntegration';

const CarIntegrationExample: React.FC = () => {
  const [isCarConnected, setIsCarConnected] = useState(false);
  const [carType, setCarType] = useState<string>('none');

  useEffect(() => {
    // Check initial car connection status
    checkCarConnection();

    // Listen for car connection events
    const connectListener = CarIntegration.onCarConnect((type: string) => {
      console.log('Car connected:', type);
      setIsCarConnected(true);
      setCarType(type);
      setupInitialTemplate();
    });

    const disconnectListener = CarIntegration.onCarDisconnect(() => {
      console.log('Car disconnected');
      setIsCarConnected(false);
      setCarType('none');
    });

    // Listen for item selection
    // Note: Item selection events are not implemented yet in CarIntegration.ts
    // These would need to be added to the native module and TypeScript interface
    const itemSelectListener = { remove: () => {} };
    const androidItemSelectListener = { remove: () => {} };

    // Cleanup listeners
    return () => {
      connectListener.remove();
      disconnectListener.remove();
      itemSelectListener.remove();
      androidItemSelectListener.remove();
    };
  }, []);

  const checkCarConnection = async () => {
    try {
      const connected = await CarIntegration.isCarConnected();
      const type = await CarIntegration.getCarType();
      setIsCarConnected(connected);
      setCarType(type);
      
      if (connected) {
        setupInitialTemplate();
      }
    } catch (error) {
      console.error('Error checking car connection:', error);
    }
  };

  const setupInitialTemplate = async () => {
    try {
      const template = {
        type: 'list' as const,
        title: 'My Car App',
        sections: [
          {
            title: 'Music',
            items: [
              { id: 'play_music', title: 'Play Music', subtitle: 'Start playing your music' },
              { id: 'playlists', title: 'Playlists', subtitle: 'Browse your playlists' },
            ],
          },
          {
            title: 'Navigation',
            items: [
              { id: 'home', title: 'Go Home', subtitle: 'Navigate to home' },
              { id: 'work', title: 'Go to Work', subtitle: 'Navigate to work' },
            ],
          },
        ],
      };

      // Use the unified template method for both platforms
      await CarIntegration.setCarTemplate(template);
      console.log('Template set successfully');
    } catch (error) {
      console.error('Error setting template:', error);
    }
  };

  const handleItemSelection = async (itemId: string) => {
    switch (itemId) {
      case 'play_music':
        // Use the unified now playing method for both platforms
        await CarIntegration.updateNowPlaying({
          title: 'Sample Song',
          artist: 'Sample Artist',
          artwork: 'https://example.com/artwork.jpg'
        });
        break;
      case 'playlists':
        // Push a new template for playlists
        const playlistTemplate = {
          type: 'list' as const,
          title: 'Playlists',
          sections: [
            {
              title: 'Your Playlists',
              items: [
                { id: 'playlist_1', title: 'Favorites', subtitle: '25 songs' },
                { id: 'playlist_2', title: 'Road Trip', subtitle: '45 songs' },
              ],
            },
          ],
        };
        // Note: pushTemplate is not implemented yet, using setCarTemplate instead
        await CarIntegration.setCarTemplate(playlistTemplate);
        break;
      default:
        console.log('Unknown item selected:', itemId);
    }
  };

  const testNowPlaying = async () => {
    try {
      // Use the unified now playing method for both platforms
      await CarIntegration.updateNowPlaying({
        title: 'Test Song',
        artist: 'Test Artist',
        artwork: 'https://example.com/test-artwork.jpg'
      });
      console.log('Now playing updated');
    } catch (error) {
      console.error('Error updating now playing:', error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Car Integration Status</Text>
      <Text style={styles.status}>
        Car Connected: {isCarConnected ? 'Yes' : 'No'}
      </Text>
      <Text style={styles.status}>
        Car Type: {carType}
      </Text>
      
      <Button
        title="Check Car Connection"
        onPress={checkCarConnection}
      />
      
      <Button
        title="Setup Template"
        onPress={setupInitialTemplate}
        disabled={!isCarConnected}
      />
      
      <Button
        title="Test Now Playing"
        onPress={testNowPlaying}
        disabled={!isCarConnected}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  status: {
    fontSize: 16,
    marginBottom: 10,
  },
});

export default CarIntegrationExample;
