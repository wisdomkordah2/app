/**
 * Debug Console Screen
 * For raw HEX communication testing with the smart meter
 * 
 * Protocol: DL/T645-2007
 * Frame: 68 + ADDRESS(6 bytes) + 68 + CONTROL + LEN + DATA + CS + 16
 * Encoding: Data bytes are encoded with +0x33 before sending
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
  StatusBar,
  Platform,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMeterStore } from '../src/store/meterStore';
import {
  buildFrame,
  parseAddress,
  bytesToHex,
  hexToBytes,
  validateFrame,
  extractResponseData,
  encodeData,
  CONTROL_CODES,
} from '../src/utils/protocol';
import { generateMockAllDataResponse, generateMockStatusResponse } from '../src/utils/mockMeter';

interface LogEntry {
  id: string;
  timestamp: string;
  type: 'TX' | 'RX' | 'INFO' | 'ERROR' | 'SUCCESS';
  message: string;
  hex?: string;
}

// Predefined commands for quick access (raw data bytes before +0x33 encoding)
const QUICK_COMMANDS = [
  { 
    name: 'Read All Data', 
    code: '00 02 91 00', 
    description: 'Query all meter data',
    encoded: '33 35 C4 33'  // After +0x33
  },
  { 
    name: 'Read Status', 
    code: '00 02 92 00', 
    description: 'Query device status',
    encoded: '33 35 C5 33'  // After +0x33
  },
  { 
    name: 'Read Status Alt', 
    code: '00 02 93 00', 
    description: 'Alternative status query',
    encoded: '33 35 C6 33'  // After +0x33
  },
];

export default function DebugScreen() {
  const router = useRouter();
  const scrollViewRef = useRef<ScrollView>(null);
  const { settings } = useMeterStore();
  
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [customHex, setCustomHex] = useState('');
  const [meterAddress, setMeterAddress] = useState(settings.meterAddress);
  const [isConnected, setIsConnected] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);

  // Format timestamp as HH:MM:SS.mmm
  const getTimestamp = (): string => {
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const mins = now.getMinutes().toString().padStart(2, '0');
    const secs = now.getSeconds().toString().padStart(2, '0');
    const ms = now.getMilliseconds().toString().padStart(3, '0');
    return `${hours}:${mins}:${secs}.${ms}`;
  };

  // Add log entry
  const addLog = (type: LogEntry['type'], message: string, hex?: string) => {
    const entry: LogEntry = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      timestamp: getTimestamp(),
      type,
      message,
      hex,
    };
    setLogs(prev => [...prev, entry]);
  };

  // Clear logs
  const clearLogs = () => {
    setLogs([]);
    addLog('INFO', 'Console cleared');
  };

  // Auto-scroll to bottom when new logs added
  useEffect(() => {
    if (autoScroll && scrollViewRef.current) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [logs, autoScroll]);

  // Initialize on mount
  useEffect(() => {
    addLog('INFO', 'Debug Console initialized');
    addLog('INFO', `Meter Address: ${settings.meterAddress}`);
    addLog('INFO', `Mock Mode: ${settings.mockModeEnabled ? 'ENABLED' : 'DISABLED'}`);
    addLog('INFO', 'Protocol: DL/T645-2007');
    addLog('INFO', 'Frame: 68+ADDR(6)+68+CTRL+LEN+DATA+CS+16');
  }, []);

  // Simulate Bluetooth connection
  const handleConnect = () => {
    if (isConnected) {
      setIsConnected(false);
      addLog('INFO', 'Disconnected from meter');
    } else {
      addLog('INFO', 'Connecting to meter...');
      
      if (settings.mockModeEnabled) {
        setTimeout(() => {
          setIsConnected(true);
          addLog('SUCCESS', 'Connected to DDSY2565 (Simulated)');
          addLog('INFO', 'Ready to send commands');
        }, 1000);
      } else {
        addLog('ERROR', 'Hardware connection not available in web preview');
        addLog('INFO', 'Enable Mock Mode in Settings for testing');
      }
    }
  };

  // Build and send a command
  const sendCommand = (dataBytes: number[]) => {
    if (!isConnected) {
      addLog('ERROR', 'Not connected. Please connect first.');
      return;
    }

    try {
      // Parse meter address
      const address = parseAddress(meterAddress);
      
      // Log the original data bytes
      const originalHex = bytesToHex(dataBytes);
      addLog('INFO', `Command data (original): ${originalHex}`);
      
      // Show encoding process
      const encodedBytes = encodeData(dataBytes);
      const encodedHex = bytesToHex(encodedBytes);
      addLog('INFO', `Command data (after +0x33): ${encodedHex}`);
      
      // Build the full frame
      const frame = buildFrame(address, CONTROL_CODES.DATA_OPERATIONS, dataBytes);
      const frameHex = bytesToHex(frame);
      
      // Log sent data with clear formatting
      addLog('TX', 'SENT:', frameHex);
      
      if (settings.mockModeEnabled) {
        // Simulate response delay
        setTimeout(() => {
          let response: number[];
          
          // Generate appropriate mock response based on command
          if (dataBytes[2] === 0x91) {
            response = generateMockAllDataResponse(address);
          } else if (dataBytes[2] === 0x92 || dataBytes[2] === 0x93) {
            response = generateMockStatusResponse(address);
          } else {
            response = generateMockAllDataResponse(address);
          }
          
          const responseHex = bytesToHex(response);
          addLog('RX', 'RECEIVED:', responseHex);
          
          // Validate and decode
          if (validateFrame(response)) {
            addLog('SUCCESS', 'Checksum: VALID');
            
            const decodedData = extractResponseData(response);
            const decodedHex = bytesToHex(decodedData);
            addLog('INFO', `Decoded (after -0x33): ${decodedHex}`);
          } else {
            addLog('ERROR', 'Checksum: INVALID');
          }
        }, 300);
      }
    } catch (error) {
      addLog('ERROR', `Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // Send quick command
  const sendQuickCommand = (hexCode: string) => {
    const bytes = hexToBytes(hexCode);
    sendCommand(bytes);
  };

  // Send custom HEX command
  const sendCustomCommand = () => {
    if (!customHex.trim()) {
      Alert.alert('Error', 'Please enter HEX data bytes');
      return;
    }
    
    // Clean the input - remove any non-hex characters
    const cleanedHex = customHex.replace(/[^0-9A-Fa-f\s]/g, '').trim();
    
    try {
      const bytes = hexToBytes(cleanedHex);
      if (bytes.length === 0) {
        throw new Error('Invalid HEX input');
      }
      sendCommand(bytes);
      setCustomHex('');
    } catch (error) {
      addLog('ERROR', 'Invalid HEX format. Use: 00 02 91 00');
    }
  };

  // Get log color based on type
  const getLogColor = (type: LogEntry['type']) => {
    switch (type) {
      case 'TX': return '#FF9800';
      case 'RX': return '#4CAF50';
      case 'ERROR': return '#F44336';
      case 'SUCCESS': return '#00BCD4';
      default: return '#9E9E9E';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0D0D0D" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Debug Console</Text>
        <TouchableOpacity style={styles.clearButton} onPress={clearLogs}>
          <Ionicons name="trash-outline" size={20} color="#F44336" />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        {/* Connection Status Bar */}
        <View style={styles.statusBar}>
          <View style={styles.statusLeft}>
            <View style={[styles.statusDot, isConnected ? styles.statusConnected : styles.statusDisconnected]} />
            <Text style={styles.statusText}>
              {isConnected ? 'Connected' : 'Disconnected'}
            </Text>
            {settings.mockModeEnabled && (
              <View style={styles.mockBadge}>
                <Text style={styles.mockBadgeText}>MOCK</Text>
              </View>
            )}
          </View>
          <TouchableOpacity
            style={[styles.connectButton, isConnected && styles.disconnectButton]}
            onPress={handleConnect}
          >
            <Ionicons 
              name={isConnected ? "bluetooth" : "bluetooth-outline"} 
              size={16} 
              color="#FFFFFF" 
            />
            <Text style={styles.connectButtonText}>
              {isConnected ? 'Disconnect' : 'Connect'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Meter Address Input */}
        <View style={styles.addressSection}>
          <Text style={styles.sectionLabel}>Meter Address:</Text>
          <TextInput
            style={styles.addressInput}
            value={meterAddress}
            onChangeText={(text) => setMeterAddress(text.toUpperCase())}
            placeholder="AA AA AA AA AA AA"
            placeholderTextColor="#757575"
            autoCapitalize="characters"
            maxLength={17}
          />
        </View>

        {/* Quick Commands */}
        <View style={styles.quickCommands}>
          <Text style={styles.sectionLabel}>Quick Commands (data before +0x33):</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {QUICK_COMMANDS.map((cmd, index) => (
              <TouchableOpacity
                key={index}
                style={styles.quickCommandButton}
                onPress={() => sendQuickCommand(cmd.code)}
              >
                <Text style={styles.quickCommandName}>{cmd.name}</Text>
                <Text style={styles.quickCommandCode}>{cmd.code}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Console Log */}
        <View style={styles.consoleContainer}>
          <View style={styles.consoleHeader}>
            <Text style={styles.consoleTitle}>Console Output</Text>
            <TouchableOpacity onPress={() => setAutoScroll(!autoScroll)}>
              <Ionicons 
                name={autoScroll ? "arrow-down-circle" : "arrow-down-circle-outline"} 
                size={20} 
                color={autoScroll ? "#4CAF50" : "#757575"} 
              />
            </TouchableOpacity>
          </View>
          
          <ScrollView 
            ref={scrollViewRef}
            style={styles.console}
            contentContainerStyle={styles.consoleContent}
          >
            {logs.map((log) => (
              <View key={log.id} style={styles.logEntry}>
                <View style={styles.logHeader}>
                  <Text style={styles.logTimestamp}>[{log.timestamp}]</Text>
                  <View style={[styles.logTypeBadge, { backgroundColor: getLogColor(log.type) + '30' }]}>
                    <Text style={[styles.logTypeText, { color: getLogColor(log.type) }]}>
                      {log.type}
                    </Text>
                  </View>
                </View>
                <Text style={styles.logMessage}>{log.message}</Text>
                {log.hex && (
                  <View style={styles.hexContainer}>
                    <Text style={[styles.hexText, { color: getLogColor(log.type) }]}>
                      {log.hex}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Custom Command Input */}
        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>Custom Data (HEX bytes before +0x33):</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.hexInput}
              value={customHex}
              onChangeText={(text) => setCustomHex(text.toUpperCase())}
              placeholder="00 02 91 00"
              placeholderTextColor="#757575"
              autoCapitalize="characters"
            />
            <TouchableOpacity
              style={styles.sendButton}
              onPress={sendCustomCommand}
            >
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <Text style={styles.inputHint}>
            Frame built: 68 + ADDR + 68 + A0 + LEN + DATA(+0x33) + CS + 16
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2D2D2D',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  clearButton: {
    padding: 8,
  },
  keyboardView: {
    flex: 1,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2D2D2D',
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  statusConnected: {
    backgroundColor: '#4CAF50',
  },
  statusDisconnected: {
    backgroundColor: '#F44336',
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  mockBadge: {
    backgroundColor: '#FF9800',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  mockBadgeText: {
    color: '#000000',
    fontSize: 10,
    fontWeight: 'bold',
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1976D2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  disconnectButton: {
    backgroundColor: '#F44336',
  },
  connectButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  addressSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#1A1A1A',
  },
  sectionLabel: {
    color: '#9E9E9E',
    fontSize: 12,
    marginRight: 8,
  },
  addressInput: {
    flex: 1,
    backgroundColor: '#252525',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: '#4CAF50',
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  quickCommands: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#1A1A1A',
    borderBottomWidth: 1,
    borderBottomColor: '#2D2D2D',
  },
  quickCommandButton: {
    backgroundColor: '#252525',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#3D3D3D',
  },
  quickCommandName: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  quickCommandCode: {
    color: '#FF9800',
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginTop: 4,
  },
  consoleContainer: {
    flex: 1,
    margin: 8,
    backgroundColor: '#0A0A0A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2D2D2D',
  },
  consoleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2D2D2D',
  },
  consoleTitle: {
    color: '#9E9E9E',
    fontSize: 12,
    fontWeight: '600',
  },
  console: {
    flex: 1,
  },
  consoleContent: {
    padding: 8,
  },
  logEntry: {
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  logHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  logTimestamp: {
    color: '#616161',
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginRight: 8,
  },
  logTypeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  logTypeText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  logMessage: {
    color: '#BDBDBD',
    fontSize: 12,
    marginBottom: 4,
  },
  hexContainer: {
    backgroundColor: '#1A1A1A',
    padding: 8,
    borderRadius: 4,
    marginTop: 4,
  },
  hexText: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    lineHeight: 18,
  },
  inputSection: {
    padding: 12,
    backgroundColor: '#1A1A1A',
    borderTopWidth: 1,
    borderTopColor: '#2D2D2D',
  },
  inputLabel: {
    color: '#9E9E9E',
    fontSize: 12,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  hexInput: {
    flex: 1,
    backgroundColor: '#252525',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FF9800',
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#3D3D3D',
  },
  sendButton: {
    backgroundColor: '#4CAF50',
    padding: 12,
    borderRadius: 8,
  },
  inputHint: {
    color: '#616161',
    fontSize: 10,
    marginTop: 6,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
});
