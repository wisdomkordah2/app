/**
 * Connection Status Components
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ConnectionStatus as ConnectionStatusType } from '../store/meterStore';

interface ConnectionStatusProps {
  bluetoothStatus: ConnectionStatusType;
  wifiStatus: ConnectionStatusType;
  mockMode: boolean;
  deviceName?: string | null;
}

export const ConnectionStatusBar: React.FC<ConnectionStatusProps> = ({
  bluetoothStatus,
  wifiStatus,
  mockMode,
  deviceName,
}) => {
  const getStatusInfo = (status: ConnectionStatusType) => {
    switch (status) {
      case 'connected':
        return { color: '#4CAF50', text: 'Connected' };
      case 'connecting':
        return { color: '#FF9800', text: 'Connecting...' };
      case 'error':
        return { color: '#F44336', text: 'Error' };
      default:
        return { color: '#9E9E9E', text: 'Disconnected' };
    }
  };
  
  const btInfo = getStatusInfo(bluetoothStatus);
  const wifiInfo = getStatusInfo(wifiStatus);
  
  return (
    <View style={styles.container}>
      {mockMode && (
        <View style={styles.mockBadge}>
          <Ionicons name="flask" size={14} color="#FF9800" />
          <Text style={styles.mockText}>MOCK MODE</Text>
        </View>
      )}
      
      <View style={styles.statusRow}>
        <View style={styles.statusItem}>
          <Ionicons name="bluetooth" size={18} color={btInfo.color} />
          <Text style={[styles.statusText, { color: btInfo.color }]}>
            {btInfo.text}
          </Text>
          {bluetoothStatus === 'connecting' && (
            <ActivityIndicator size="small" color="#FF9800" style={styles.spinner} />
          )}
        </View>
        
        <View style={styles.divider} />
        
        <View style={styles.statusItem}>
          <Ionicons name="wifi" size={18} color={wifiInfo.color} />
          <Text style={[styles.statusText, { color: wifiInfo.color }]}>
            {wifiInfo.text}
          </Text>
          {wifiStatus === 'connecting' && (
            <ActivityIndicator size="small" color="#FF9800" style={styles.spinner} />
          )}
        </View>
      </View>
      
      {deviceName && (
        <Text style={styles.deviceName}>
          <Ionicons name="hardware-chip-outline" size={12} color="#64B5F6" />
          {' '}{deviceName}
        </Text>
      )}
    </View>
  );
};

interface ConnectionButtonProps {
  type: 'bluetooth' | 'wifi';
  status: ConnectionStatusType;
  onPress: () => void;
  disabled?: boolean;
}

export const ConnectionButton: React.FC<ConnectionButtonProps> = ({
  type,
  status,
  onPress,
  disabled,
}) => {
  const isBluetooth = type === 'bluetooth';
  const icon = isBluetooth ? 'bluetooth' : 'wifi';
  const label = isBluetooth ? 'Bluetooth' : 'WiFi';
  
  const isConnected = status === 'connected';
  const isConnecting = status === 'connecting';
  
  const bgColor = isConnected ? '#1B5E20' : isConnecting ? '#E65100' : '#424242';
  const textColor = isConnected ? '#A5D6A7' : isConnecting ? '#FFB74D' : '#BDBDBD';
  
  return (
    <TouchableOpacity
      style={[styles.connectionButton, { backgroundColor: bgColor }, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled || isConnecting}
    >
      {isConnecting ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <Ionicons name={icon} size={24} color={textColor} />
      )}
      <Text style={[styles.connectionButtonText, { color: textColor }]}>
        {isConnected ? `Disconnect ${label}` : isConnecting ? 'Connecting...' : `Connect ${label}`}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E1E1E',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  mockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3E2723',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 8,
  },
  mockText: {
    color: '#FF9800',
    fontSize: 10,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  statusText: {
    fontSize: 14,
    marginLeft: 6,
    fontWeight: '500',
  },
  spinner: {
    marginLeft: 8,
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: '#424242',
    marginHorizontal: 16,
  },
  deviceName: {
    color: '#64B5F6',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
  connectionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    flex: 1,
    marginHorizontal: 4,
  },
  connectionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  disabled: {
    opacity: 0.5,
  },
});

export default {
  ConnectionStatusBar,
  ConnectionButton,
};
