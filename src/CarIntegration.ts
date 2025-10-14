import { NativeModules, NativeEventEmitter, Platform } from "react-native";

const LINKING_ERROR =
  `The CarIntegration native module doesn't seem to be linked. Make sure: \n\n` +
  Platform.select({ ios: "- You have run 'pod install'\n", default: "" }) +
  "- You rebuilt the app after adding the native files\n" +
  "- The native module is properly registered\n";

const CarIntegrationNative = NativeModules.CarIntegration;

if (!CarIntegrationNative) {
  throw new Error(LINKING_ERROR);
}

// Simple wrapper to test basic functionality
class CarIntegrationModule {
  private eventEmitter: NativeEventEmitter | null = null;

  constructor() {
    try {
      this.eventEmitter = new NativeEventEmitter(CarIntegrationNative);
    } catch (error) {
      console.error('Failed to create NativeEventEmitter:', error);
    }
  }

  // Car connection methods
  async isCarConnected(): Promise<boolean> {
    return CarIntegrationNative.isCarConnected();
  }

  async getCarType(): Promise<"carplay" | "androidauto" | "none"> {
    return CarIntegrationNative.getCarType();
  }

  // Manual connection testing
  async checkConnection(): Promise<boolean> {
    return CarIntegrationNative.checkConnection();
  }
  
  async forceCarConnection(connected: boolean): Promise<boolean> {
    return CarIntegrationNative.forceCarConnection(connected);
  }

  // Template management for Android Auto/CarPlay
  async setCarTemplate(template: any): Promise<boolean> {
    return CarIntegrationNative.setTemplate(template);
  }

  async updateNowPlaying(track: any): Promise<boolean> {
    return CarIntegrationNative.updateNowPlaying(track);
  }

  // Event listeners
  onCarConnect(callback: (carType: "carplay" | "androidauto") => void) {
    console.log('onCarConnect called');
    if (!this.eventEmitter) {
      console.error('EventEmitter not available');
      return { remove: () => {} };
    }
    return this.eventEmitter.addListener("CarConnect", callback);
  }

  onCarDisconnect(callback: () => void) {
    console.log('onCarDisconnect called');
    if (!this.eventEmitter) {
      console.error('EventEmitter not available');
      return { remove: () => {} };
    }
    return this.eventEmitter.addListener("CarDisconnect", callback);
  }
}

const carIntegrationInstance = new CarIntegrationModule();

export default carIntegrationInstance;
