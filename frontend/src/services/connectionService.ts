/**
 * Unified Connection Service
 * Handles both Bluetooth and WiFi connections to the smart meter
 * Falls back to mock mode when hardware is not available
 */

import { Platform } from 'react-native';
import {
  buildReadAllDataCommand,
  parseAddress,
  bytesToHex,
  hexToBytes,
  validateFrame,
  extractResponseData,
  decodeData,
  MeterData,
} from '../utils/protocol';
import { getMockMeterData, generateMockAllDataResponse } from '../utils/mockMeter';
import { useMeterStore } from '../store/meterStore';

// Polling interval reference
let pollingInterval: ReturnType<typeof setInterval> | null = null;

// BLE and TCP modules (will be null in web/mock mode)
let BleManager: any = null;
let TcpSocket: any = null;
let tcpClient: any = null;

// Track if native modules are available
let bleAvailable = false;
let tcpAvailable = false;

/**
 * Initialize connection services
 * Attempts to load native modules if available
 */
export async function initializeServices(): Promise<{ ble: boolean; tcp: boolean }> {
  // Only try to load native modules on native platforms
  if (Platform.OS !== 'web') {
    try {
      // Try to load BLE module
      const bleModule = await import('react-native-ble-plx').catch(() => null);
      if (bleModule) {
        BleManager = new bleModule.BleManager();
        bleAvailable = true;
        console.log('BLE module loaded successfully');
      }
    } catch (e) {
      console.log('BLE module not available:', e);
    }
    
    try {
      // Try to load TCP module
      const tcpModule = await import('react-native-tcp-socket').catch(() => null);
      if (tcpModule) {
        TcpSocket = tcpModule.default;
        tcpAvailable = true;
        console.log('TCP module loaded successfully');
      }
    } catch (e) {
      console.log('TCP module not available:', e);
    }
  }
  
  return { ble: bleAvailable, tcp: tcpAvailable };
}

/**
 * Read data from meter (mock mode)
 */
export function readDataMock(): MeterData {
  const store = useMeterStore.getState();
  const address = parseAddress(store.settings.meterAddress);
  
  // Generate command that would be sent
  const command = buildReadAllDataCommand(address);
  const commandHex = bytesToHex(command);
  
  // Generate mock response
  const response = generateMockAllDataResponse(address);
  const responseHex = bytesToHex(response);
  
  // Update raw communication logs
  store.setRawCommunication(commandHex, responseHex);
  
  // Return mock data
  return getMockMeterData();
}

/**
 * Start auto-reading in mock mode
 */
export function startAutoReadMock(callback: (data: MeterData) => void): void {
  const store = useMeterStore.getState();
  const interval = store.settings.pollingInterval * 1000;
  
  // Clear any existing interval
  stopAutoRead();
  
  // Start new interval
  pollingInterval = setInterval(() => {
    const data = readDataMock();
    callback(data);
  }, interval);
  
  // Also read immediately
  const data = readDataMock();
  callback(data);
}

/**
 * Stop auto-reading
 */
export function stopAutoRead(): void {
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }
}

/**
 * Check if BLE is available
 */
export function isBleAvailable(): boolean {
  return bleAvailable;
}

/**
 * Check if TCP is available
 */
export function isTcpAvailable(): boolean {
  return tcpAvailable;
}

/**
 * Scan for Bluetooth devices (placeholder for native implementation)
 */
export async function scanBluetoothDevices(
  onDeviceFound: (device: { id: string; name: string }) => void,
  timeout: number = 10000
): Promise<void> {
  if (!bleAvailable || !BleManager) {
    throw new Error('Bluetooth not available. Enable mock mode or use a development build.');
  }
  
  // Implementation would use BleManager.startDeviceScan()
  // This is a placeholder for when native modules are available
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      BleManager.stopDeviceScan();
      resolve();
    }, timeout);
    
    BleManager.startDeviceScan(null, null, (error: any, device: any) => {
      if (error) {
        clearTimeout(timeoutId);
        reject(error);
        return;
      }
      
      if (device && device.name) {
        onDeviceFound({ id: device.id, name: device.name });
      }
    });
  });
}

/**
 * Connect to Bluetooth device (placeholder for native implementation)
 */
export async function connectBluetooth(deviceId: string): Promise<boolean> {
  if (!bleAvailable || !BleManager) {
    throw new Error('Bluetooth not available. Enable mock mode or use a development build.');
  }
  
  try {
    const device = await BleManager.connectToDevice(deviceId);
    await device.discoverAllServicesAndCharacteristics();
    return true;
  } catch (error) {
    console.error('Bluetooth connection error:', error);
    throw error;
  }
}

/**
 * Disconnect Bluetooth
 */
export async function disconnectBluetooth(): Promise<void> {
  const store = useMeterStore.getState();
  const deviceId = store.connectedDeviceId;
  
  if (bleAvailable && BleManager && deviceId) {
    try {
      await BleManager.cancelDeviceConnection(deviceId);
    } catch (e) {
      console.log('Error disconnecting:', e);
    }
  }
  
  store.setBluetoothStatus('disconnected');
  store.setConnectedDevice(null, null);
  store.setConnectionType('none');
}

/**
 * Connect to WiFi/TCP (placeholder for native implementation)
 */
export async function connectWifi(
  ipAddress: string,
  port: number
): Promise<boolean> {
  if (!tcpAvailable || !TcpSocket) {
    throw new Error('TCP socket not available. Enable mock mode or use a development build.');
  }
  
  return new Promise((resolve, reject) => {
    tcpClient = TcpSocket.createConnection(
      { port, host: ipAddress },
      () => {
        console.log('TCP connected');
        resolve(true);
      }
    );
    
    tcpClient.on('error', (error: any) => {
      console.error('TCP error:', error);
      reject(error);
    });
    
    tcpClient.on('close', () => {
      console.log('TCP connection closed');
      const store = useMeterStore.getState();
      store.setWifiStatus('disconnected');
      store.setConnectionType('none');
    });
  });
}

/**
 * Disconnect WiFi/TCP
 */
export function disconnectWifi(): void {
  if (tcpClient) {
    tcpClient.destroy();
    tcpClient = null;
  }
  
  const store = useMeterStore.getState();
  store.setWifiStatus('disconnected');
  if (store.connectionType === 'wifi') {
    store.setConnectionType('none');
  }
}

/**
 * Send command via TCP and receive response (placeholder)
 */
export async function sendTcpCommand(command: number[]): Promise<number[]> {
  if (!tcpClient) {
    throw new Error('TCP not connected');
  }
  
  return new Promise((resolve, reject) => {
    const buffer = Buffer.from(command);
    
    tcpClient.write(buffer);
    
    tcpClient.once('data', (data: Buffer) => {
      const response = Array.from(data);
      resolve(response);
    });
    
    setTimeout(() => {
      reject(new Error('TCP response timeout'));
    }, 5000);
  });
}

export default {
  initializeServices,
  readDataMock,
  startAutoReadMock,
  stopAutoRead,
  isBleAvailable,
  isTcpAvailable,
  scanBluetoothDevices,
  connectBluetooth,
  disconnectBluetooth,
  connectWifi,
  disconnectWifi,
  sendTcpCommand,
};
