import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ScrollView, BackHandler } from 'react-native';
import CarIntegration from '../CarIntegration';
import MaterialSVGIcon from '../icons/MaterialSVGIcon';

interface CarScreenProps {
  onBack: () => void;
  isCarConnected: boolean;
  carType: string;
  onConnectionChange: (connected: boolean, type: string) => void;
}

const CarScreen: React.FC<CarScreenProps> = ({ 
  onBack, 
  isCarConnected, 
  carType, 
  onConnectionChange 
}) => {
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

  const getCarIconName = (connected: boolean, type: string): 'directions-car' => {
    return 'directions-car';
  };

  const getCarIconColor = (connected: boolean, type: string) => {
    return connected ? '#4CAF50' : '#F44336';
  };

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

  const testCarConnection = async () => {
    try {
      // Replace with an existing method or remove if not needed
      const connected = await CarIntegration.isCarConnected();
      const type = await CarIntegration.getCarType();
      Alert.alert('Car Connection Test', `Connected: ${connected}\nType: ${type}`);
    } catch (error) {
      Alert.alert('Error', `Test failed: ${error}`);
    }
  };

  const refreshConnection = async () => {
    try {
      const connected = await CarIntegration.isCarConnected();
      const type = await CarIntegration.getCarType();
      onConnectionChange(connected, type);
    } catch (error) {
      console.error('Error refreshing car connection:', error);
      Alert.alert('Error', 'Failed to refresh connection status');
    }
  };

  const forceConnection = async (connected: boolean) => {
    try {
      await CarIntegration.forceCarConnection(connected);
      Alert.alert('Success', `Car connection ${connected ? 'forced ON' : 'forced OFF'} for testing`);
      // Refresh the connection status
      await refreshConnection();
    } catch (error) {
      console.error('Error forcing car connection:', error);
      Alert.alert('Error', 'Failed to force connection status');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <MaterialSVGIcon name="arrow-back" size={20} color="#FFFFFF" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Car Connection</Text>
      </View>

      <View style={styles.statusContainer}>
        <View style={[
          styles.statusCard,
          isCarConnected ? styles.statusConnected : styles.statusDisconnected
        ]}>
          <MaterialSVGIcon
            name={getCarIconName(isCarConnected, carType)}
            size={32}
            color={getCarIconColor(isCarConnected, carType)}
            style={styles.statusIconContainer}
          />
          <View style={styles.statusInfo}>
            <Text style={styles.statusTitle}>
              {getCarStatusText(isCarConnected, carType)}
            </Text>
            <View style={[
              styles.statusDot,
              isCarConnected ? styles.dotConnected : styles.dotDisconnected
            ]} />
          </View>
        </View>
      </View>

      <View style={styles.actionsContainer}>
        <TouchableOpacity style={styles.actionButton} onPress={refreshConnection}>
          <MaterialSVGIcon name="refresh" size={20} color="#6750A4" />
          <Text style={styles.actionButtonText}>Refresh Status</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.actionButton, styles.testButton]} onPress={testCarConnection}>
          <MaterialSVGIcon name="bug-report" size={20} color="#6750A4" />
          <Text style={styles.actionButtonText}>Test Connection</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={[styles.actionButton, styles.forceButton]} onPress={() => forceConnection(true)}>
          <MaterialSVGIcon name="check-circle" size={20} color="#4CAF50" />
          <Text style={styles.actionButtonText}>Force Connect</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={[styles.actionButton, styles.forceButton]} onPress={() => forceConnection(false)}>
          <MaterialSVGIcon name="cancel" size={20} color="#F44336" />
          <Text style={styles.actionButtonText}>Force Disconnect</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.infoContainer}>
        <Text style={styles.infoTitle}>Connection Info</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Status:</Text>
          <Text style={styles.infoValue}>{isCarConnected ? 'Connected' : 'Disconnected'}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Type:</Text>
          <Text style={styles.infoValue}>{carType || 'Unknown'}</Text>
        </View>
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
  headerTitle: {
    fontSize: 22,
    fontWeight: '400',
    color: '#ffffff', // Material 3 on primary
    fontFamily: 'System',
    letterSpacing: 0.25,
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
  },
  statusConnected: {
    borderLeftWidth: 4,
    borderLeftColor: '#4f8a0a', // Material 3 success green
  },
  statusDisconnected: {
    borderLeftWidth: 4,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: '#1d1b20', // Material 3 on surface
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  dotConnected: {
    backgroundColor: '#4f8a0a', // Material 3 success green
  },
  dotDisconnected: {
    backgroundColor: '#ba1a1a', // Material 3 error
  },
  actionsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  actionButton: {
    backgroundColor: '#6750a4', // Material 3 primary
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  testButton: {
    backgroundColor: '#4f8a0a', // Material 3 success green
  },
  forceButton: {
    backgroundColor: '#ff9800', // Material 3 warning orange
  },
  actionButtonText: {
    color: '#ffffff', // Material 3 on primary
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
    marginBottom: 20,
    fontFamily: 'System',
    letterSpacing: 0.15,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#cac4d0', // Material 3 outline variant
  },
  infoLabel: {
    fontSize: 14,
    color: '#49454f', // Material 3 on surface variant
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
  infoValue: {
    fontSize: 14,
    color: '#1d1b20', // Material 3 on surface
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: 0.25,
  },
});

export default CarScreen;
