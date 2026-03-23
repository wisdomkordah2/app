/**
 * Settings Screen
 * Configure meter address, WiFi settings, mock mode, etc.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  SafeAreaView,
  StatusBar,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMeterStore, WiFiConfig } from '../src/store/meterStore';

const STORAGE_KEYS = {
  METER_ADDRESS: '@meter_address',
  MOCK_MODE: '@mock_mode',
  POLLING_INTERVAL: '@polling_interval',
  WIFI_CONFIG: '@wifi_config',
};

export default function SettingsScreen() {
  const router = useRouter();
  const { settings, updateSettings } = useMeterStore();
  
  // Local state for form inputs
  const [meterAddress, setMeterAddress] = useState(settings.meterAddress);
  const [mockModeEnabled, setMockModeEnabled] = useState(settings.mockModeEnabled);
  const [pollingInterval, setPollingInterval] = useState(settings.pollingInterval.toString());
  const [ipAddress, setIpAddress] = useState(settings.wifiConfig.ipAddress);
  const [port, setPort] = useState(settings.wifiConfig.port.toString());
  const [wifiMode, setWifiMode] = useState<'hotspot' | 'network'>(settings.wifiConfig.mode);

  // Load saved settings on mount
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const savedAddress = await AsyncStorage.getItem(STORAGE_KEYS.METER_ADDRESS);
      const savedMockMode = await AsyncStorage.getItem(STORAGE_KEYS.MOCK_MODE);
      const savedInterval = await AsyncStorage.getItem(STORAGE_KEYS.POLLING_INTERVAL);
      const savedWifiConfig = await AsyncStorage.getItem(STORAGE_KEYS.WIFI_CONFIG);

      if (savedAddress) setMeterAddress(savedAddress);
      if (savedMockMode !== null) setMockModeEnabled(savedMockMode === 'true');
      if (savedInterval) setPollingInterval(savedInterval);
      if (savedWifiConfig) {
        const config = JSON.parse(savedWifiConfig);
        setIpAddress(config.ipAddress);
        setPort(config.port.toString());
        setWifiMode(config.mode);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  const saveSettings = async () => {
    try {
      // Validate inputs
      const addressPattern = /^([0-9A-Fa-f]{2}\s){5}[0-9A-Fa-f]{2}$/;
      if (!addressPattern.test(meterAddress.trim())) {
        Alert.alert('Invalid Address', 'Please enter a valid 6-byte hex address (e.g., AA AA AA AA AA AA)');
        return;
      }

      const interval = parseInt(pollingInterval, 10);
      if (isNaN(interval) || interval < 1 || interval > 60) {
        Alert.alert('Invalid Interval', 'Polling interval must be between 1 and 60 seconds');
        return;
      }

      const portNum = parseInt(port, 10);
      if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
        Alert.alert('Invalid Port', 'Port must be between 1 and 65535');
        return;
      }

      // Save to AsyncStorage
      await AsyncStorage.setItem(STORAGE_KEYS.METER_ADDRESS, meterAddress.toUpperCase());
      await AsyncStorage.setItem(STORAGE_KEYS.MOCK_MODE, mockModeEnabled.toString());
      await AsyncStorage.setItem(STORAGE_KEYS.POLLING_INTERVAL, interval.toString());
      await AsyncStorage.setItem(STORAGE_KEYS.WIFI_CONFIG, JSON.stringify({
        ipAddress,
        port: portNum,
        mode: wifiMode,
      }));

      // Update store
      updateSettings({
        meterAddress: meterAddress.toUpperCase(),
        mockModeEnabled,
        pollingInterval: interval,
        wifiConfig: {
          ipAddress,
          port: portNum,
          mode: wifiMode,
        },
        lastUsedAddress: meterAddress.toUpperCase(),
      });

      Alert.alert('Success', 'Settings saved successfully', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      console.error('Error saving settings:', error);
      Alert.alert('Error', 'Failed to save settings');
    }
  };

  const resetToDefaults = () => {
    Alert.alert(
      'Reset Settings',
      'Are you sure you want to reset all settings to defaults?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            setMeterAddress('AA AA AA AA AA AA');
            setMockModeEnabled(true);
            setPollingInterval('3');
            setIpAddress('192.168.4.1');
            setPort('8899');
            setWifiMode('hotspot');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#121212" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <TouchableOpacity
          style={styles.saveButton}
          onPress={saveSettings}
        >
          <Text style={styles.saveButtonText}>Save</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Mock Mode Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="flask" size={20} color="#FF9800" />
              <Text style={styles.sectionTitle}>Simulation Mode</Text>
            </View>
            
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Enable Mock Mode</Text>
                <Text style={styles.settingDescription}>
                  Simulate meter data without hardware connection
                </Text>
              </View>
              <Switch
                value={mockModeEnabled}
                onValueChange={setMockModeEnabled}
                trackColor={{ false: '#424242', true: '#81C784' }}
                thumbColor={mockModeEnabled ? '#4CAF50' : '#9E9E9E'}
              />
            </View>

            {mockModeEnabled && (
              <View style={styles.infoBox}>
                <Ionicons name="information-circle" size={16} color="#64B5F6" />
                <Text style={styles.infoText}>
                  Mock mode generates realistic meter data for testing.
                  Disable this when connecting to real hardware.
                </Text>
              </View>
            )}
          </View>

          {/* Meter Configuration Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="hardware-chip" size={20} color="#4CAF50" />
              <Text style={styles.sectionTitle}>Meter Configuration</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Meter Address (6 bytes HEX)</Text>
              <TextInput
                style={styles.textInput}
                value={meterAddress}
                onChangeText={(text) => setMeterAddress(text.toUpperCase())}
                placeholder="AA AA AA AA AA AA"
                placeholderTextColor="#757575"
                autoCapitalize="characters"
                maxLength={17}
              />
              <Text style={styles.inputHint}>
                Enter the meter's 6-byte address in hex format
              </Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Polling Interval (seconds)</Text>
              <TextInput
                style={styles.textInput}
                value={pollingInterval}
                onChangeText={setPollingInterval}
                placeholder="3"
                placeholderTextColor="#757575"
                keyboardType="number-pad"
                maxLength={2}
              />
              <Text style={styles.inputHint}>
                How often to read data in auto-read mode (1-60 seconds)
              </Text>
            </View>
          </View>

          {/* WiFi Configuration Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="wifi" size={20} color="#2196F3" />
              <Text style={styles.sectionTitle}>WiFi Configuration</Text>
            </View>

            {/* WiFi Mode Selection */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Connection Mode</Text>
              <View style={styles.modeSelector}>
                <TouchableOpacity
                  style={[
                    styles.modeOption,
                    wifiMode === 'hotspot' && styles.modeOptionActive,
                  ]}
                  onPress={() => setWifiMode('hotspot')}
                >
                  <Ionicons
                    name="radio"
                    size={18}
                    color={wifiMode === 'hotspot' ? '#4CAF50' : '#757575'}
                  />
                  <Text
                    style={[
                      styles.modeOptionText,
                      wifiMode === 'hotspot' && styles.modeOptionTextActive,
                    ]}
                  >
                    Meter as Hotspot
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[
                    styles.modeOption,
                    wifiMode === 'network' && styles.modeOptionActive,
                  ]}
                  onPress={() => setWifiMode('network')}
                >
                  <Ionicons
                    name="globe"
                    size={18}
                    color={wifiMode === 'network' ? '#4CAF50' : '#757575'}
                  />
                  <Text
                    style={[
                      styles.modeOptionText,
                      wifiMode === 'network' && styles.modeOptionTextActive,
                    ]}
                  >
                    Same Network
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>IP Address</Text>
              <TextInput
                style={styles.textInput}
                value={ipAddress}
                onChangeText={setIpAddress}
                placeholder="192.168.4.1"
                placeholderTextColor="#757575"
                keyboardType="decimal-pad"
              />
              <Text style={styles.inputHint}>
                {wifiMode === 'hotspot'
                  ? 'Default meter hotspot IP (usually 192.168.4.1)'
                  : 'Meter IP address on your network'}
              </Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Port</Text>
              <TextInput
                style={styles.textInput}
                value={port}
                onChangeText={setPort}
                placeholder="8899"
                placeholderTextColor="#757575"
                keyboardType="number-pad"
                maxLength={5}
              />
              <Text style={styles.inputHint}>
                TCP port for communication (default: 8899)
              </Text>
            </View>
          </View>

          {/* Protocol Information */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="code" size={20} color="#9C27B0" />
              <Text style={styles.sectionTitle}>Protocol Information</Text>
            </View>

            <View style={styles.protocolInfo}>
              <Text style={styles.protocolText}>Protocol: DL/T645-2007 (Custom)</Text>
              <Text style={styles.protocolText}>Device: DDSY2565 Smart Meter</Text>
              <Text style={styles.protocolText}>Encoding: +0x33 offset</Text>
              <Text style={styles.protocolText}>Frame: 68+ADDR+68+CTRL+LEN+DATA+CS+16</Text>
            </View>
          </View>

          {/* Reset Button */}
          <TouchableOpacity
            style={styles.resetButton}
            onPress={resetToDefaults}
          >
            <Ionicons name="refresh" size={20} color="#F44336" />
            <Text style={styles.resetButtonText}>Reset to Defaults</Text>
          </TouchableOpacity>

          {/* App Info */}
          <View style={styles.appInfo}>
            <Text style={styles.appInfoText}>Smart Meter Reader v1.0.0</Text>
            <Text style={styles.appInfoSubtext}>Phase 1 - Connectivity & Data Reading</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  backButton: {
    padding: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 48,
  },
  section: {
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  settingDescription: {
    color: '#9E9E9E',
    fontSize: 12,
    marginTop: 4,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#1A237E',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  infoText: {
    color: '#90CAF9',
    fontSize: 12,
    marginLeft: 8,
    flex: 1,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    color: '#BDBDBD',
    fontSize: 12,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#2D2D2D',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#424242',
  },
  inputHint: {
    color: '#757575',
    fontSize: 11,
    marginTop: 4,
  },
  modeSelector: {
    flexDirection: 'row',
  },
  modeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2D2D2D',
    paddingVertical: 12,
    borderRadius: 8,
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#424242',
  },
  modeOptionActive: {
    borderColor: '#4CAF50',
    backgroundColor: '#1B5E20',
  },
  modeOptionText: {
    color: '#9E9E9E',
    fontSize: 13,
    marginLeft: 6,
  },
  modeOptionTextActive: {
    color: '#A5D6A7',
  },
  protocolInfo: {
    backgroundColor: '#252525',
    borderRadius: 8,
    padding: 12,
  },
  protocolText: {
    color: '#81C784',
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginVertical: 2,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2D2D2D',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F44336',
    marginBottom: 24,
  },
  resetButtonText: {
    color: '#F44336',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  appInfo: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  appInfoText: {
    color: '#757575',
    fontSize: 14,
  },
  appInfoSubtext: {
    color: '#616161',
    fontSize: 12,
    marginTop: 4,
  },
});
