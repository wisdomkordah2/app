/**
 * Bluetooth Low Energy Service for DDSY2565 Smart Meter
 * Uses react-native-ble-plx for native BLE communication
 */

import { Platform, PermissionsAndroid } from 'react-native';
import {
  buildReadAllDataCommand,
  buildReadStatusCommand,
  parseAddress,
  bytesToHex,
  validateFrame,
  extractResponseData,
  MeterData,
  parseReadAllDataResponse,
} from '../utils/protocol';

// BLE Manager instance
let bleManager: any = null;
let connectedDevice: any = null;

// UUIDs for DDSY2565 meter (these may need adjustment based on actual meter specs)
const SERVICE_UUID = '0000ffe0-0000-1000-8000-00805f9b34fb';
const CHARACTERISTIC_UUID_TX = '0000ffe1-0000-1000-8000-00805f9b34fb';
const CHARACTERISTIC_UUID_RX = '0000ffe1-0000-1000-8000-00805f9b34fb';

// Callback types
type DeviceCallback = (device: { id: string; name: string; rssi: number }) => void;
type DataCallback = (data: number[]) => void;
type ErrorCallback = (error: string) => void;

/**
 * Initialize BLE Manager
 */
export async function initializeBLE(): Promise<boolean> {
  if (Platform.OS === 'web') {
    console.log('BLE not available on web platform');
    return false;
  }

  try {
    const { BleManager } = await import('react-native-ble-plx');
    bleManager = new BleManager();
    
    // Check BLE state
    const state = await bleManager.state();
    console.log('BLE State:', state);
    
    if (state !== 'PoweredOn') {
      // Wait for BLE to be ready
      return new Promise((resolve) => {
        const subscription = bleManager.onStateChange((newState: string) => {
          if (newState === 'PoweredOn') {
            subscription.remove();
            resolve(true);
          }
        }, true);
        
        // Timeout after 10 seconds
        setTimeout(() => {
          subscription.remove();
          resolve(false);
        }, 10000);
      });
    }
    
    return true;
  } catch (error) {
    console.error('Failed to initialize BLE:', error);
    return false;
  }
}

/**
 * Request Bluetooth permissions (Android)
 */
export async function requestBLEPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true; // iOS handles permissions via Info.plist
  }

  try {
    const granted = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    ]);

    const allGranted = Object.values(granted).every(
      (permission) => permission === PermissionsAndroid.RESULTS.GRANTED
    );

    console.log('BLE Permissions:', allGranted ? 'Granted' : 'Denied');
    return allGranted;
  } catch (error) {
    console.error('Permission request error:', error);
    return false;
  }
}

/**
 * Scan for BLE devices
 */
export async function scanForDevices(
  onDeviceFound: DeviceCallback,
  timeoutMs: number = 10000
): Promise<void> {
  if (!bleManager) {
    throw new Error('BLE not initialized');
  }

  return new Promise((resolve, reject) => {
    const foundDevices = new Set<string>();

    const timeoutId = setTimeout(() => {
      bleManager.stopDeviceScan();
      resolve();
    }, timeoutMs);

    bleManager.startDeviceScan(
      null, // Scan for all services
      { allowDuplicates: false },
      (error: any, device: any) => {
        if (error) {
          clearTimeout(timeoutId);
          bleManager.stopDeviceScan();
          reject(error);
          return;
        }

        if (device && device.name && !foundDevices.has(device.id)) {
          foundDevices.add(device.id);
          onDeviceFound({
            id: device.id,
            name: device.name,
            rssi: device.rssi || -100,
          });
        }
      }
    );
  });
}

/**
 * Stop scanning
 */
export function stopScan(): void {
  if (bleManager) {
    bleManager.stopDeviceScan();
  }
}

/**
 * Connect to a device
 */
export async function connectToDevice(deviceId: string): Promise<boolean> {
  if (!bleManager) {
    throw new Error('BLE not initialized');
  }

  try {
    console.log('Connecting to device:', deviceId);
    
    // Connect to the device
    connectedDevice = await bleManager.connectToDevice(deviceId, {
      autoConnect: false,
      timeout: 10000,
    });

    // Discover services and characteristics
    await connectedDevice.discoverAllServicesAndCharacteristics();
    
    console.log('Connected and discovered services');
    
    // Setup disconnect listener
    connectedDevice.onDisconnected((error: any, device: any) => {
      console.log('Device disconnected:', error?.message || 'Unknown reason');
      connectedDevice = null;
    });

    return true;
  } catch (error) {
    console.error('Connection error:', error);
    connectedDevice = null;
    throw error;
  }
}

/**
 * Disconnect from device
 */
export async function disconnect(): Promise<void> {
  if (connectedDevice) {
    try {
      await connectedDevice.cancelConnection();
    } catch (error) {
      console.log('Disconnect error:', error);
    }
    connectedDevice = null;
  }
}

/**
 * Check if connected
 */
export function isConnected(): boolean {
  return connectedDevice !== null;
}

/**
 * Send data to meter and receive response
 */
export async function sendAndReceive(
  data: number[],
  timeoutMs: number = 5000
): Promise<number[]> {
  if (!connectedDevice) {
    throw new Error('Not connected to device');
  }

  return new Promise(async (resolve, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new Error('Response timeout'));
    }, timeoutMs);

    try {
      // Convert data to base64 for BLE transmission
      const base64Data = Buffer.from(data).toString('base64');

      // Setup notification listener for response
      const subscription = connectedDevice.monitorCharacteristicForService(
        SERVICE_UUID,
        CHARACTERISTIC_UUID_RX,
        (error: any, characteristic: any) => {
          if (error) {
            clearTimeout(timeoutId);
            subscription.remove();
            reject(error);
            return;
          }

          if (characteristic?.value) {
            clearTimeout(timeoutId);
            subscription.remove();
            
            // Decode base64 response to bytes
            const responseBuffer = Buffer.from(characteristic.value, 'base64');
            const responseBytes = Array.from(responseBuffer);
            resolve(responseBytes);
          }
        }
      );

      // Write command to device
      await connectedDevice.writeCharacteristicWithResponseForService(
        SERVICE_UUID,
        CHARACTERISTIC_UUID_TX,
        base64Data
      );

    } catch (error) {
      clearTimeout(timeoutId);
      reject(error);
    }
  });
}

/**
 * Read all data from meter
 */
export async function readAllData(meterAddress: string): Promise<{
  sent: string;
  received: string;
  data: MeterData | null;
  valid: boolean;
}> {
  const address = parseAddress(meterAddress);
  const command = buildReadAllDataCommand(address);
  const sentHex = bytesToHex(command);

  console.log('Sending:', sentHex);

  const response = await sendAndReceive(command);
  const receivedHex = bytesToHex(response);

  console.log('Received:', receivedHex);

  const valid = validateFrame(response);
  const data = valid ? parseReadAllDataResponse(response) : null;

  return {
    sent: sentHex,
    received: receivedHex,
    data,
    valid,
  };
}

/**
 * Get connected device info
 */
export function getConnectedDevice(): { id: string; name: string } | null {
  if (connectedDevice) {
    return {
      id: connectedDevice.id,
      name: connectedDevice.name || 'Unknown',
    };
  }
  return null;
}

export default {
  initializeBLE,
  requestBLEPermissions,
  scanForDevices,
  stopScan,
  connectToDevice,
  disconnect,
  isConnected,
  sendAndReceive,
  readAllData,
  getConnectedDevice,
};
