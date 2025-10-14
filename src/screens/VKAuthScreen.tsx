import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, Modal, BackHandler } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import VKOAuthScreen from '../VKOAuthScreen';
import MaterialSVGIcon from '../icons/MaterialSVGIcon';
import { VKIcon } from '../icons';

//change vkauth to source auth and make abstarct methods
interface VKAuthScreenProps {
  onBack: () => void;
  onAuthSuccess: (sessionData: string) => void;
  vkToken: string | null;
}

const VKAuthScreen: React.FC<VKAuthScreenProps> = ({ onBack, onAuthSuccess, vkToken }) => {
  console.log('VKAuthScreen mounted, vkToken:', vkToken);
  const [oauthVisible, setOauthVisible] = useState(false);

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

  const handleConnect = () => {
    console.log('VKAuthScreen: Opening OAuth modal');
    setOauthVisible(true);
  };

  const handleOAuthSuccess = (sessionData: string) => {
    setOauthVisible(false);
    onAuthSuccess(sessionData);
    Alert.alert('Success', 'VK login successful!');
  };

  const handleOAuthCancel = () => {
    setOauthVisible(false);
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout from VK?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Logout', 
          style: 'destructive',
          onPress: () => onAuthSuccess('') // Pass empty string to clear token
        }
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Modal 
        visible={oauthVisible} 
        animationType="slide"
        presentationStyle="fullScreen"
      >
        <SafeAreaProvider>
          <VKOAuthScreen onSuccess={handleOAuthSuccess} onCancel={handleOAuthCancel} />
        </SafeAreaProvider>
      </Modal>

      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <MaterialSVGIcon name="arrow-back" size={20} color="#FFFFFF" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <VKIcon size={24} color="#FFFFFF" />
          <Text style={styles.headerTitle}>VK Music</Text>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.statusContainer}>
          <View style={[
            styles.statusCard,
            vkToken ? styles.statusAuthenticated : styles.statusNotAuthenticated
          ]}>
            {vkToken ? (
              <View style={styles.statusIconContainer}>
                <VKIcon size={32} color="#0077FF" />
              </View>
            ) : (
              <MaterialSVGIcon
                name="lock"
                size={32}
                color="#F44336"
                style={styles.statusIconContainer}
              />
            )}
            <View style={styles.statusInfo}>
              <Text style={styles.statusTitle}>
                {vkToken ? 'VK Music Connected' : 'Not Connected'}
              </Text>
              <Text style={styles.statusSubtitle}>
                {vkToken 
                  ? 'You can now access your VK music library'
                  : 'Connect to VK to access your music library'
                }
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.actionsContainer}>
          {!vkToken ? (
            <TouchableOpacity style={styles.connectButton} onPress={handleConnect}>
              <VKIcon size={20} color="#FFFFFF" />
              <Text style={styles.connectButtonText}>Connect to VK</Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity style={styles.refreshButton} onPress={handleConnect}>
                <MaterialSVGIcon name="refresh" size={20} color="#FFFFFF" />
                <Text style={styles.refreshButtonText}>Refresh Token</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                <MaterialSVGIcon name="close" size={20} color="#FFFFFF" />
                <Text style={styles.logoutButtonText}>Logout</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.infoContainer}>
          <Text style={styles.infoTitle}>About VK Music Integration</Text>
          <Text style={styles.infoText}>
            This feature allows you to connect your VK account and access your music library. 
            Your music will be fetched through a secure proxy to ensure privacy and bypass CORS restrictions.
          </Text>
          
          <View style={styles.featuresList}>
            <Text style={styles.featureItem}>• Access your VK music library</Text>
            <Text style={styles.featureItem}>• Search for songs</Text>
            <Text style={styles.featureItem}>• Secure proxy-based access</Text>
            <Text style={styles.featureItem}>• No direct API calls from device</Text>
          </View>
        </View>
      </View>
    </View>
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
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '400',
    color: '#ffffff', // Material 3 on primary
    fontFamily: 'System',
    letterSpacing: 0.25,
    marginLeft: 8,
  },
  content: {
    flex: 1,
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
  statusAuthenticated: {
    borderLeftColor: '#4f8a0a', // Material 3 success green
  },
  statusNotAuthenticated: {
    borderLeftColor: '#ba1a1a', // Material 3 error
  },
  statusIcon: {
    fontSize: 36,
    marginRight: 20,
  },
  statusIconContainer: {
    marginRight: 20,
  },
  statusInfo: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#1d1b20', // Material 3 on surface
    marginBottom: 4,
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  statusSubtitle: {
    fontSize: 14,
    color: '#49454f', // Material 3 on surface variant
    fontFamily: 'System',
    letterSpacing: 0.25,
    lineHeight: 20,
  },
  actionsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  connectButton: {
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
  connectButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
    marginLeft: 8,
  },
  refreshButton: {
    backgroundColor: '#6750a4', // Material 3 primary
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
  refreshButtonText: {
    color: '#ffffff', // Material 3 on primary
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
    marginLeft: 8,
  },
  logoutButton: {
    backgroundColor: '#ba1a1a', // Material 3 error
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
  logoutButtonText: {
    color: '#ffffff', // Material 3 on error
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
    marginLeft: 8,
  },
  infoContainer: {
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
  infoTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#1d1b20', // Material 3 on surface
    marginBottom: 16,
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  infoText: {
    fontSize: 14,
    color: '#49454f', // Material 3 on surface variant
    lineHeight: 20,
    marginBottom: 16,
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  featuresList: {
    marginTop: 8,
  },
  featureItem: {
    fontSize: 14,
    color: '#49454f', // Material 3 on surface variant
    marginBottom: 6,
    lineHeight: 20,
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
});

export default VKAuthScreen;
