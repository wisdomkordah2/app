/**
 * Zustand store for meter state management
 */

import { create } from 'zustand';
import { MeterData } from '../utils/protocol';

export type ConnectionType = 'bluetooth' | 'wifi' | 'none';
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface WiFiConfig {
  ipAddress: string;
  port: number;
  mode: 'hotspot' | 'network';
}

export interface MeterSettings {
  meterAddress: string;
  mockModeEnabled: boolean;
  pollingInterval: number; // seconds
  wifiConfig: WiFiConfig;
  lastUsedAddress: string | null;
}

interface MeterState {
  // Connection state
  connectionType: ConnectionType;
  bluetoothStatus: ConnectionStatus;
  wifiStatus: ConnectionStatus;
  
  // Device info
  connectedDeviceId: string | null;
  connectedDeviceName: string | null;
  
  // Meter data
  meterData: MeterData | null;
  lastError: string | null;
  
  // Auto-read state
  isAutoReading: boolean;
  
  // Raw communication logs
  rawSent: string | null;
  rawReceived: string | null;
  
  // Settings
  settings: MeterSettings;
  
  // Actions
  setBluetoothStatus: (status: ConnectionStatus) => void;
  setWifiStatus: (status: ConnectionStatus) => void;
  setConnectionType: (type: ConnectionType) => void;
  setConnectedDevice: (id: string | null, name: string | null) => void;
  setMeterData: (data: MeterData | null) => void;
  setError: (error: string | null) => void;
  setIsAutoReading: (value: boolean) => void;
  setRawCommunication: (sent: string | null, received: string | null) => void;
  updateSettings: (settings: Partial<MeterSettings>) => void;
  resetState: () => void;
}

const defaultSettings: MeterSettings = {
  meterAddress: 'AA AA AA AA AA AA',
  mockModeEnabled: true, // Default to mock mode for testing
  pollingInterval: 3,
  wifiConfig: {
    ipAddress: '192.168.4.1',
    port: 8899,
    mode: 'hotspot',
  },
  lastUsedAddress: null,
};

export const useMeterStore = create<MeterState>((set) => ({
  // Initial state
  connectionType: 'none',
  bluetoothStatus: 'disconnected',
  wifiStatus: 'disconnected',
  connectedDeviceId: null,
  connectedDeviceName: null,
  meterData: null,
  lastError: null,
  isAutoReading: false,
  rawSent: null,
  rawReceived: null,
  settings: defaultSettings,
  
  // Actions
  setBluetoothStatus: (status) => set({ bluetoothStatus: status }),
  setWifiStatus: (status) => set({ wifiStatus: status }),
  setConnectionType: (type) => set({ connectionType: type }),
  setConnectedDevice: (id, name) => set({ connectedDeviceId: id, connectedDeviceName: name }),
  setMeterData: (data) => set({ meterData: data }),
  setError: (error) => set({ lastError: error }),
  setIsAutoReading: (value) => set({ isAutoReading: value }),
  setRawCommunication: (sent, received) => set({ rawSent: sent, rawReceived: received }),
  updateSettings: (newSettings) => set((state) => ({
    settings: { ...state.settings, ...newSettings },
  })),
  resetState: () => set({
    connectionType: 'none',
    bluetoothStatus: 'disconnected',
    wifiStatus: 'disconnected',
    connectedDeviceId: null,
    connectedDeviceName: null,
    meterData: null,
    lastError: null,
    isAutoReading: false,
    rawSent: null,
    rawReceived: null,
  }),
}));

export default useMeterStore;
