/**
 * DL/T645-2007 Protocol Implementation for DDSY2565 Smart Meter
 * 
 * Frame Format: 68 + ADDRESS(6 bytes) + 68 + CONTROL + LEN + DATA + CS + 16
 * 
 * Encoding Rules:
 * - Data must be encoded with +0x33 before sending
 * - Received data must be decoded with -0x33
 * - Checksum = sum of all bytes before CS % 256
 */

// Control codes
export const CONTROL_CODES = {
  DATA_OPERATIONS: 0xA0,
  RESET: 0xA1,
  RELAY_CONTROL: 0xA2,
  EVENTS: 0xAA,
};

// Command identifiers (data field before +0x33 encoding)
export const COMMANDS = {
  QUERY_ALL_DATA: [0x00, 0x02, 0x91, 0x00],
  QUERY_DEVICE_STATUS: [0x00, 0x02, 0x92, 0x00],
  QUERY_DEVICE_STATUS_ALT: [0x00, 0x02, 0x93, 0x00],
  REPORT_EVENT: [0x18, 0x16, 0x02, 0x16],
  RESTART_DEVICE: [0x18, 0x16, 0x02, 0x17],
};

/**
 * Encode a single byte by adding 0x33
 */
export function encodeByte(byte: number): number {
  return (byte + 0x33) & 0xFF;
}

/**
 * Decode a single byte by subtracting 0x33
 */
export function decodeByte(byte: number): number {
  return (byte - 0x33 + 256) & 0xFF;
}

/**
 * Encode an array of bytes (add 0x33 to each)
 */
export function encodeData(data: number[]): number[] {
  return data.map(encodeByte);
}

/**
 * Decode an array of bytes (subtract 0x33 from each)
 */
export function decodeData(data: number[]): number[] {
  return data.map(decodeByte);
}

/**
 * Calculate checksum: sum of all bytes % 256
 */
export function calculateChecksum(bytes: number[]): number {
  let sum = 0;
  for (const byte of bytes) {
    sum += byte;
  }
  return sum & 0xFF;
}

/**
 * Parse meter address string (e.g., "AA AA AA AA AA AA") to byte array
 */
export function parseAddress(addressStr: string): number[] {
  const cleaned = addressStr.replace(/\s/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < 12; i += 2) {
    bytes.push(parseInt(cleaned.substring(i, i + 2), 16));
  }
  return bytes;
}

/**
 * Format byte array to hex string
 */
export function bytesToHex(bytes: number[]): string {
  return bytes.map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

/**
 * Parse hex string to byte array
 */
export function hexToBytes(hexStr: string): number[] {
  const cleaned = hexStr.replace(/\s/g, '');
  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i += 2) {
    bytes.push(parseInt(cleaned.substring(i, i + 2), 16));
  }
  return bytes;
}

/**
 * Build a complete DL/T645 frame
 * @param address - 6-byte meter address
 * @param control - Control byte
 * @param data - Data payload (will be encoded with +0x33)
 */
export function buildFrame(
  address: number[],
  control: number,
  data: number[]
): number[] {
  const encodedData = encodeData(data);
  
  // Build frame: 68 + ADDRESS + 68 + CONTROL + LEN + ENCODED_DATA
  const frame: number[] = [
    0x68,
    ...address,
    0x68,
    control,
    encodedData.length,
    ...encodedData,
  ];
  
  // Calculate checksum of all bytes so far
  const checksum = calculateChecksum(frame);
  
  // Append checksum and end marker
  frame.push(checksum, 0x16);
  
  return frame;
}

/**
 * Build "Read All Data" command frame
 */
export function buildReadAllDataCommand(address: number[]): number[] {
  return buildFrame(address, CONTROL_CODES.DATA_OPERATIONS, COMMANDS.QUERY_ALL_DATA);
}

/**
 * Build "Read Device Status" command frame
 */
export function buildReadStatusCommand(address: number[]): number[] {
  return buildFrame(address, CONTROL_CODES.DATA_OPERATIONS, COMMANDS.QUERY_DEVICE_STATUS);
}

/**
 * Validate a received frame
 * Returns true if frame is valid (checksum matches)
 */
export function validateFrame(frame: number[]): boolean {
  if (frame.length < 12) return false;
  if (frame[0] !== 0x68) return false;
  if (frame[frame.length - 1] !== 0x16) return false;
  
  // Checksum is second to last byte
  const receivedChecksum = frame[frame.length - 2];
  const calculatedChecksum = calculateChecksum(frame.slice(0, -2));
  
  return receivedChecksum === calculatedChecksum;
}

/**
 * Extract and decode data from a valid response frame
 */
export function extractResponseData(frame: number[]): number[] {
  if (frame.length < 12) return [];
  
  // Frame structure: 68 + ADDR(6) + 68 + CTRL + LEN + DATA + CS + 16
  // Data starts at index 10, length is at index 9
  const dataLength = frame[9];
  const encodedData = frame.slice(10, 10 + dataLength);
  
  // Decode the data (subtract 0x33)
  return decodeData(encodedData);
}

/**
 * Reverse bytes (for energy values that are stored in reversed order)
 */
export function reverseBytes(bytes: number[]): number[] {
  return [...bytes].reverse();
}

/**
 * Convert BCD bytes to decimal value
 * BCD format: each nibble represents a digit (0-9)
 */
export function bcdToDecimal(bytes: number[]): number {
  let result = '';
  for (const byte of bytes) {
    const high = (byte >> 4) & 0x0F;
    const low = byte & 0x0F;
    result += high.toString() + low.toString();
  }
  return parseInt(result, 10) || 0;
}

/**
 * Convert reversed BCD bytes to decimal with specified decimal places
 * Energy format: reversed data, three integer digits, one decimal place
 */
export function parseEnergyValue(bytes: number[]): number {
  const reversed = reverseBytes(bytes);
  const rawValue = bcdToDecimal(reversed);
  // One decimal place
  return rawValue / 10;
}

/**
 * Parse raw voltage value (usually in 0.1V units)
 */
export function parseVoltage(bytes: number[]): number {
  const reversed = reverseBytes(bytes);
  const rawValue = bcdToDecimal(reversed);
  return rawValue / 10; // Convert to volts
}

/**
 * Parse raw current value (usually in 0.001A units)
 */
export function parseCurrent(bytes: number[]): number {
  const reversed = reverseBytes(bytes);
  const rawValue = bcdToDecimal(reversed);
  return rawValue / 1000; // Convert to amps
}

/**
 * Parse raw power value (usually in 0.0001kW units)
 */
export function parsePower(bytes: number[]): number {
  const reversed = reverseBytes(bytes);
  const rawValue = bcdToDecimal(reversed);
  return rawValue / 10000; // Convert to kW
}

/**
 * Parse power factor (0-1000 representing 0.000 to 1.000)
 */
export function parsePowerFactor(bytes: number[]): number {
  const reversed = reverseBytes(bytes);
  const rawValue = bcdToDecimal(reversed);
  return rawValue / 1000;
}

/**
 * Parse signal strength (0-31, 99 = unknown)
 * Returns dBm value based on standard mapping
 */
export function parseSignalStrength(value: number): { level: number; dBm: string } {
  if (value === 99) {
    return { level: value, dBm: 'Unknown' };
  }
  if (value === 0) {
    return { level: value, dBm: '<= -113 dBm' };
  }
  if (value === 1) {
    return { level: value, dBm: '-111 dBm' };
  }
  if (value >= 2 && value <= 30) {
    const dBm = -109 + (value - 2) * 2;
    return { level: value, dBm: `${dBm} dBm` };
  }
  if (value === 31) {
    return { level: value, dBm: '>= -51 dBm' };
  }
  return { level: value, dBm: 'Invalid' };
}

/**
 * Parsed meter data structure
 */
export interface MeterData {
  remainingEnergy: number;  // kWh
  totalEnergy: number;      // kWh
  voltage: number;          // V
  current: number;          // A
  activePower: number;      // W
  powerFactor: number;      // 0-1
  signalStrength: number;   // 0-31, 99=unknown
  relayStatus: 'ON' | 'OFF' | 'UNKNOWN';
  rawHex?: string;
  timestamp: Date;
}

/**
 * Parse a complete response from "Read All Data" command
 * This is a generic parser - actual byte positions may need adjustment
 * based on the specific meter's response format
 */
export function parseReadAllDataResponse(frame: number[]): MeterData | null {
  if (!validateFrame(frame)) {
    console.error('Invalid frame - checksum mismatch');
    return null;
  }
  
  const decodedData = extractResponseData(frame);
  
  if (decodedData.length < 20) {
    console.error('Response data too short');
    return null;
  }
  
  // Note: These byte positions are estimated based on typical DL/T645 responses
  // May need adjustment based on actual meter response format
  try {
    // Typical response structure (positions may vary):
    // Bytes 0-3: Data identifier echo
    // Bytes 4-7: Remaining energy (4 bytes, BCD, reversed)
    // Bytes 8-11: Total energy (4 bytes, BCD, reversed)
    // Bytes 12-13: Voltage (2 bytes)
    // Bytes 14-16: Current (3 bytes)
    // Bytes 17-20: Active power (4 bytes)
    // Byte 21-22: Power factor (2 bytes)
    // Byte 23: Signal strength
    // Byte 24: Relay status
    
    const data: MeterData = {
      remainingEnergy: parseEnergyValue(decodedData.slice(4, 8)),
      totalEnergy: parseEnergyValue(decodedData.slice(8, 12)),
      voltage: parseVoltage(decodedData.slice(12, 14)),
      current: parseCurrent(decodedData.slice(14, 17)),
      activePower: parsePower(decodedData.slice(17, 21)) * 1000, // Convert kW to W
      powerFactor: parsePowerFactor(decodedData.slice(21, 23)),
      signalStrength: decodedData[23] || 0,
      relayStatus: decodedData[24] === 1 ? 'ON' : decodedData[24] === 0 ? 'OFF' : 'UNKNOWN',
      rawHex: bytesToHex(frame),
      timestamp: new Date(),
    };
    
    return data;
  } catch (error) {
    console.error('Error parsing meter data:', error);
    return null;
  }
}

export default {
  encodeByte,
  decodeByte,
  encodeData,
  decodeData,
  calculateChecksum,
  parseAddress,
  bytesToHex,
  hexToBytes,
  buildFrame,
  buildReadAllDataCommand,
  buildReadStatusCommand,
  validateFrame,
  extractResponseData,
  parseReadAllDataResponse,
  parseSignalStrength,
  CONTROL_CODES,
  COMMANDS,
};
