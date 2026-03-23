/**
 * Mock Meter Simulator
 * Simulates realistic responses from a DDSY2565 smart meter
 * for testing without physical hardware
 */

import {
  encodeByte,
  calculateChecksum,
  bytesToHex,
  hexToBytes,
  MeterData,
} from './protocol';

// Mock meter state
let mockState = {
  remainingEnergy: 125.5,  // kWh
  totalEnergy: 1580.3,     // kWh
  voltage: 220.5,          // V
  current: 2.45,           // A
  activePower: 539.0,      // W
  powerFactor: 0.98,
  signalStrength: 25,
  relayStatus: 1,          // 1 = ON, 0 = OFF
};

// Simulate realistic fluctuations
function fluctuate(value: number, range: number): number {
  const change = (Math.random() - 0.5) * 2 * range;
  return Math.round((value + change) * 100) / 100;
}

/**
 * Update mock state with realistic variations
 */
export function updateMockState(): void {
  // Voltage fluctuates slightly (218-222V typical)
  mockState.voltage = fluctuate(mockState.voltage, 1);
  mockState.voltage = Math.max(210, Math.min(240, mockState.voltage));
  
  // Current varies based on load
  mockState.current = fluctuate(mockState.current, 0.3);
  mockState.current = Math.max(0, Math.min(32, mockState.current));
  
  // Power is roughly V * I * PF
  mockState.activePower = mockState.voltage * mockState.current * mockState.powerFactor;
  mockState.activePower = Math.round(mockState.activePower * 10) / 10;
  
  // Power factor stays relatively stable
  mockState.powerFactor = fluctuate(mockState.powerFactor, 0.02);
  mockState.powerFactor = Math.max(0.7, Math.min(1.0, mockState.powerFactor));
  
  // Energy consumption (very slow increase)
  const energyUsed = (mockState.activePower / 1000) * (2 / 3600); // kWh per 2 seconds
  mockState.totalEnergy += energyUsed;
  mockState.remainingEnergy = Math.max(0, mockState.remainingEnergy - energyUsed);
  
  // Signal strength varies slightly
  mockState.signalStrength = Math.min(31, Math.max(0, mockState.signalStrength + Math.floor(Math.random() * 3) - 1));
}

/**
 * Convert decimal value to BCD bytes
 */
function decimalToBCD(value: number, byteCount: number): number[] {
  const str = Math.round(value).toString().padStart(byteCount * 2, '0');
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i += 2) {
    const high = parseInt(str[i], 10);
    const low = parseInt(str[i + 1], 10);
    bytes.push((high << 4) | low);
  }
  return bytes;
}

/**
 * Generate mock response for "Read All Data" command
 */
export function generateMockAllDataResponse(address: number[]): number[] {
  updateMockState();
  
  // Build response data (before +0x33 encoding)
  // Echo back the data identifier
  const dataIdentifier = [0x00, 0x02, 0x91, 0x00];
  
  // Energy values (4 bytes each, BCD, reversed will be done during encoding)
  const remainingEnergyBCD = decimalToBCD(mockState.remainingEnergy * 10, 4).reverse();
  const totalEnergyBCD = decimalToBCD(mockState.totalEnergy * 10, 4).reverse();
  
  // Voltage (2 bytes, BCD, 0.1V units)
  const voltageBCD = decimalToBCD(mockState.voltage * 10, 2).reverse();
  
  // Current (3 bytes, BCD, 0.001A units)
  const currentBCD = decimalToBCD(mockState.current * 1000, 3).reverse();
  
  // Power (4 bytes, BCD, 0.0001kW units)
  const powerBCD = decimalToBCD(mockState.activePower / 1000 * 10000, 4).reverse();
  
  // Power factor (2 bytes, BCD, 0.001 units)
  const pfBCD = decimalToBCD(mockState.powerFactor * 1000, 2).reverse();
  
  // Signal strength and relay status
  const signalStrength = mockState.signalStrength;
  const relayStatus = mockState.relayStatus;
  
  // Combine all data
  const rawData = [
    ...dataIdentifier,
    ...remainingEnergyBCD,
    ...totalEnergyBCD,
    ...voltageBCD,
    ...currentBCD,
    ...powerBCD,
    ...pfBCD,
    signalStrength,
    relayStatus,
  ];
  
  // Encode data with +0x33
  const encodedData = rawData.map(encodeByte);
  
  // Build response frame
  // 68 + ADDRESS + 68 + CONTROL(0x91) + LEN + ENCODED_DATA + CS + 16
  const frame: number[] = [
    0x68,
    ...address,
    0x68,
    0x91, // Response control code (0xA0 | 0x80 + some flag)
    encodedData.length,
    ...encodedData,
  ];
  
  const checksum = calculateChecksum(frame);
  frame.push(checksum, 0x16);
  
  return frame;
}

/**
 * Generate mock response for "Read Status" command
 */
export function generateMockStatusResponse(address: number[]): number[] {
  const dataIdentifier = [0x00, 0x02, 0x92, 0x00];
  
  const statusData = [
    mockState.relayStatus, // Relay status
    0x00, // Error flags (none)
    mockState.signalStrength, // Signal
  ];
  
  const rawData = [...dataIdentifier, ...statusData];
  const encodedData = rawData.map(encodeByte);
  
  const frame: number[] = [
    0x68,
    ...address,
    0x68,
    0x91,
    encodedData.length,
    ...encodedData,
  ];
  
  const checksum = calculateChecksum(frame);
  frame.push(checksum, 0x16);
  
  return frame;
}

/**
 * Get current mock meter data directly (for UI display in mock mode)
 */
export function getMockMeterData(): MeterData {
  updateMockState();
  
  return {
    remainingEnergy: Math.round(mockState.remainingEnergy * 10) / 10,
    totalEnergy: Math.round(mockState.totalEnergy * 10) / 10,
    voltage: Math.round(mockState.voltage * 10) / 10,
    current: Math.round(mockState.current * 100) / 100,
    activePower: Math.round(mockState.activePower * 10) / 10,
    powerFactor: Math.round(mockState.powerFactor * 100) / 100,
    signalStrength: mockState.signalStrength,
    relayStatus: mockState.relayStatus === 1 ? 'ON' : 'OFF',
    timestamp: new Date(),
  };
}

/**
 * Set mock meter values (for testing different scenarios)
 */
export function setMockState(newState: Partial<typeof mockState>): void {
  mockState = { ...mockState, ...newState };
}

/**
 * Reset mock state to defaults
 */
export function resetMockState(): void {
  mockState = {
    remainingEnergy: 125.5,
    totalEnergy: 1580.3,
    voltage: 220.5,
    current: 2.45,
    activePower: 539.0,
    powerFactor: 0.98,
    signalStrength: 25,
    relayStatus: 1,
  };
}

/**
 * Toggle mock relay status
 */
export function toggleMockRelay(): boolean {
  mockState.relayStatus = mockState.relayStatus === 1 ? 0 : 1;
  return mockState.relayStatus === 1;
}

export default {
  generateMockAllDataResponse,
  generateMockStatusResponse,
  getMockMeterData,
  setMockState,
  resetMockState,
  toggleMockRelay,
  updateMockState,
};
