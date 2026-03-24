/**
 * Smart Electricity Meter Reader - Main Dashboard
 * DDSY2565 Meter Communication App
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Platform,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMeterStore } from '../src/store/meterStore';
import {
  PrimaryDataCard,
  SecondaryDataCard,
  SignalStrength,
  RelayStatus,
} from '../src/components/DataDisplay';
import { ConnectionStatusBar, ConnectionButton } from '../src/components/ConnectionStatus';
import { readDataMock, startAutoReadMock, stopAutoRead } from '../src/services/connectionService';
import { MeterData, bytesToHex, parseAddress, buildReadAllDataCommand } from '../src/utils/protocol';

export default function DashboardScreen() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const autoReadRef = useRef<boolean>(false);
  
  const {
    meterData,
    setMeterData,
    bluetoothStatus,
    wifiStatus,
    isAutoReading,
    setIsAutoReading,
    settings,
    rawSent,
    rawReceived,
    setRawCommunication,
    setBluetoothStatus,
    setWifiStatus,
    setError,
  } = useMeterStore();

  // Handle auto-reading updates
  const handleDataUpdate = useCallback((data: MeterData) => {
    setMeterData(data);
    setLastUpdate(new Date());
  }, [setMeterData]);

  // Start auto reading
  const startAutoReading = useCallback(() => {
    if (settings.mockModeEnabled) {
      startAutoReadMock(handleDataUpdate);
      setIsAutoReading(true);
      autoReadRef.current = true;
    } else {
      Alert.alert(
        'Mock Mode Disabled',
        'Hardware connection required. Please enable mock mode in settings or connect to a meter.',
        [{ text: 'OK' }]
      );
    }
  }, [settings.mockModeEnabled, handleDataUpdate, setIsAutoReading]);

  // Stop auto reading
  const stopAutoReading = useCallback(() => {
    stopAutoRead();
    setIsAutoReading(false);
    autoReadRef.current = false;
  }, [setIsAutoReading]);

  // Manual read
  const handleManualRead = useCallback(() => {
    if (settings.mockModeEnabled) {
      const data = readDataMock();
      handleDataUpdate(data);
    } else {
      Alert.alert(
        'Mock Mode Disabled',
        'Hardware connection required. Please enable mock mode in settings or connect to a meter.',
        [{ text: 'OK' }]
      );
    }
  }, [settings.mockModeEnabled, handleDataUpdate]);

  // Pull to refresh
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    handleManualRead();
    setTimeout(() => setRefreshing(false), 500);
  }, [handleManualRead]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (autoReadRef.current) {
        stopAutoRead();
      }
    };
  }, []);

  // Mock Bluetooth connect/disconnect
  const handleBluetoothToggle = () => {
    if (settings.mockModeEnabled) {
      if (bluetoothStatus === 'connected') {
        setBluetoothStatus('disconnected');
        stopAutoReading();
      } else {
        setBluetoothStatus('connecting');
        setTimeout(() => {
          setBluetoothStatus('connected');
        }, 1500);
      }
    } else {
      Alert.alert(
        'Hardware Required',
        'Bluetooth connection requires native module. Please enable mock mode or use a development build.',
        [{ text: 'OK' }]
      );
    }
  };

  // Mock WiFi connect/disconnect
  const handleWifiToggle = () => {
    if (settings.mockModeEnabled) {
      if (wifiStatus === 'connected') {
        setWifiStatus('disconnected');
        stopAutoReading();
      } else {
        setWifiStatus('connecting');
        setTimeout(() => {
          setWifiStatus('connected');
        }, 1500);
      }
    } else {
      Alert.alert(
        'Hardware Required',
        'TCP socket connection requires native module. Please enable mock mode or use a development build.',
        [{ text: 'OK' }]
      );
    }
  };

  // Format timestamp
  const formatTime = (date: Date | null) => {
    if (!date) return 'Never';
    return date.toLocaleTimeString();
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#121212" />
      
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="flash" size={28} color="#4CAF50" />
          <Text style={styles.headerTitle}>Meter Reader</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.debugButton}
            onPress={() => router.push('/debug')}
          >
            <Ionicons name="terminal" size={22} color="#FF9800" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => router.push('/settings')}
          >
            <Ionicons name="settings-outline" size={24} color="#BDBDBD" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#4CAF50"
            colors={['#4CAF50']}
          />
        }
      >
        {/* Connection Status */}
        <ConnectionStatusBar
          bluetoothStatus={bluetoothStatus}
          wifiStatus={wifiStatus}
          mockMode={settings.mockModeEnabled}
          deviceName={settings.mockModeEnabled ? 'DDSY2565 (Simulated)' : null}
        />

        {/* Connection Buttons */}
        <View style={styles.connectionButtons}>
          <ConnectionButton
            type="bluetooth"
            status={bluetoothStatus}
            onPress={handleBluetoothToggle}
          />
          <ConnectionButton
            type="wifi"
            status={wifiStatus}
            onPress={handleWifiToggle}
          />
        </View>

        {/* Primary Data Cards */}
        {meterData ? (
          <>
            <PrimaryDataCard
              label="Remaining Energy"
              value={meterData.remainingEnergy.toFixed(1)}
              unit="kWh"
              icon="battery-charging"
              color="#4CAF50"
            />
            
            <PrimaryDataCard
              label="Active Power"
              value={meterData.activePower.toFixed(1)}
              unit="W"
              icon="flash"
              color="#FF9800"
            />

            {/* Secondary Data Row */}
            <View style={styles.secondaryRow}>
              <SecondaryDataCard
                label="Voltage"
                value={meterData.voltage.toFixed(1)}
                unit="V"
                icon="pulse"
              />
              <SecondaryDataCard
                label="Current"
                value={meterData.current.toFixed(2)}
                unit="A"
                icon="water"
              />
            </View>

            {/* Additional Info Row */}
            <View style={styles.additionalRow}>
              <View style={styles.additionalItem}>
                <Text style={styles.additionalLabel}>Total Energy</Text>
                <Text style={styles.additionalValue}>
                  {meterData.totalEnergy.toFixed(1)} <Text style={styles.additionalUnit}>kWh</Text>
                </Text>
              </View>
              <View style={styles.additionalItem}>
                <Text style={styles.additionalLabel}>Power Factor</Text>
                <Text style={styles.additionalValue}>
                  {meterData.powerFactor.toFixed(2)}
                </Text>
              </View>
            </View>

            {/* Status Row */}
            <View style={styles.statusRow}>
              <SignalStrength level={meterData.signalStrength} />
              <RelayStatus status={meterData.relayStatus} />
            </View>

            {/* Last Update */}
            <Text style={styles.lastUpdate}>
              Last update: {formatTime(lastUpdate)}
            </Text>
          </>
        ) : (
          <View style={styles.noDataContainer}>
            <Ionicons name="analytics-outline" size={64} color="#424242" />
            <Text style={styles.noDataText}>No data available</Text>
            <Text style={styles.noDataSubtext}>
              Press "Read Data" or start auto-reading to fetch meter data
            </Text>
          </View>
        )}

        {/* Control Buttons */}
        <View style={styles.controlSection}>
          <Text style={styles.sectionTitle}>Data Reading</Text>
          
          <TouchableOpacity
            style={[styles.controlButton, styles.readButton]}
            onPress={handleManualRead}
          >
            <Ionicons name="download-outline" size={22} color="#FFFFFF" />
            <Text style={styles.controlButtonText}>Read Data</Text>
          </TouchableOpacity>

          <View style={styles.autoReadRow}>
            <TouchableOpacity
              style={[
                styles.controlButton,
                styles.autoButton,
                isAutoReading && styles.autoButtonActive,
              ]}
              onPress={startAutoReading}
              disabled={isAutoReading}
            >
              <Ionicons
                name="play"
                size={20}
                color={isAutoReading ? '#9E9E9E' : '#4CAF50'}
              />
              <Text
                style={[
                  styles.controlButtonText,
                  { color: isAutoReading ? '#9E9E9E' : '#4CAF50' },
                ]}
              >
                Start Auto ({settings.pollingInterval}s)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.controlButton,
                styles.stopButton,
                !isAutoReading && styles.stopButtonInactive,
              ]}
              onPress={stopAutoReading}
              disabled={!isAutoReading}
            >
              <Ionicons
                name="stop"
                size={20}
                color={isAutoReading ? '#F44336' : '#9E9E9E'}
              />
              <Text
                style={[
                  styles.controlButtonText,
                  { color: isAutoReading ? '#F44336' : '#9E9E9E' },
                ]}
              >
                Stop
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Debug Console Button */}
        <TouchableOpacity
          style={styles.debugConsoleButton}
          onPress={() => router.push('/debug')}
        >
          <Ionicons name="terminal" size={20} color="#FF9800" />
          <Text style={styles.debugConsoleText}>Open Debug Console</Text>
          <Ionicons name="chevron-forward" size={20} color="#757575" />
        </TouchableOpacity>

        {/* Raw Data Section (for debugging) */}
        {(rawSent || rawReceived) && (
          <View style={styles.rawDataSection}>
            <Text style={styles.sectionTitle}>Raw Communication</Text>
            
            {rawSent && (
              <View style={styles.rawDataBox}>
                <Text style={styles.rawDataLabel}>TX (Sent):</Text>
                <Text style={styles.rawDataHex}>{rawSent}</Text>
              </View>
            )}
            
            {rawReceived && (
              <View style={styles.rawDataBox}>
                <Text style={styles.rawDataLabel}>RX (Received):</Text>
                <Text style={styles.rawDataHex}>{rawReceived}</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  debugButton: {
    padding: 8,
    marginRight: 8,
  },
  settingsButton: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  connectionButtons: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  secondaryRow: {
    flexDirection: 'row',
    marginVertical: 8,
  },
  additionalRow: {
    flexDirection: 'row',
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
  },
  additionalItem: {
    flex: 1,
    alignItems: 'center',
  },
  additionalLabel: {
    color: '#BDBDBD',
    fontSize: 12,
  },
  additionalValue: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 4,
  },
  additionalUnit: {
    color: '#9E9E9E',
    fontSize: 14,
    fontWeight: 'normal',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 12,
  },
  lastUpdate: {
    color: '#757575',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
  noDataContainer: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  noDataText: {
    color: '#757575',
    fontSize: 18,
    marginTop: 16,
  },
  noDataSubtext: {
    color: '#616161',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 32,
  },
  controlSection: {
    marginTop: 24,
  },
  sectionTitle: {
    color: '#BDBDBD',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  controlButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
  },
  readButton: {
    backgroundColor: '#1976D2',
    marginBottom: 12,
  },
  controlButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  autoReadRow: {
    flexDirection: 'row',
  },
  autoButton: {
    flex: 2,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: '#4CAF50',
    marginRight: 8,
  },
  autoButtonActive: {
    borderColor: '#424242',
  },
  stopButton: {
    flex: 1,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: '#F44336',
  },
  stopButtonInactive: {
    borderColor: '#424242',
  },
  debugConsoleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  debugConsoleText: {
    flex: 1,
    color: '#FF9800',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 10,
  },
  rawDataSection: {
    marginTop: 24,
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 16,
  },
  rawDataBox: {
    marginBottom: 12,
  },
  rawDataLabel: {
    color: '#64B5F6',
    fontSize: 12,
    marginBottom: 4,
  },
  rawDataHex: {
    color: '#81C784',
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    backgroundColor: '#252525',
    padding: 8,
    borderRadius: 6,
  },
});
