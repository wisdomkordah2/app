/**
 * Data Display Components for Meter Readings
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface PrimaryDataCardProps {
  label: string;
  value: string | number;
  unit: string;
  icon: keyof typeof Ionicons.glyphMap;
  color?: string;
}

export const PrimaryDataCard: React.FC<PrimaryDataCardProps> = ({
  label,
  value,
  unit,
  icon,
  color = '#4CAF50',
}) => (
  <View style={[styles.primaryCard, { borderLeftColor: color }]}>
    <View style={styles.primaryHeader}>
      <Ionicons name={icon} size={24} color={color} />
      <Text style={styles.primaryLabel}>{label}</Text>
    </View>
    <View style={styles.primaryValueContainer}>
      <Text style={[styles.primaryValue, { color }]}>{value}</Text>
      <Text style={styles.primaryUnit}>{unit}</Text>
    </View>
  </View>
);

interface SecondaryDataCardProps {
  label: string;
  value: string | number;
  unit: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export const SecondaryDataCard: React.FC<SecondaryDataCardProps> = ({
  label,
  value,
  unit,
  icon,
}) => (
  <View style={styles.secondaryCard}>
    <Ionicons name={icon} size={20} color="#64B5F6" />
    <Text style={styles.secondaryLabel}>{label}</Text>
    <View style={styles.secondaryValueRow}>
      <Text style={styles.secondaryValue}>{value}</Text>
      <Text style={styles.secondaryUnit}>{unit}</Text>
    </View>
  </View>
);

interface StatusIndicatorProps {
  label: string;
  value: string;
  status: 'good' | 'warning' | 'error' | 'neutral';
  icon: keyof typeof Ionicons.glyphMap;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  label,
  value,
  status,
  icon,
}) => {
  const statusColors = {
    good: '#4CAF50',
    warning: '#FF9800',
    error: '#F44336',
    neutral: '#9E9E9E',
  };
  const color = statusColors[status];
  
  return (
    <View style={styles.statusContainer}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={styles.statusLabel}>{label}</Text>
      <Text style={[styles.statusValue, { color }]}>{value}</Text>
    </View>
  );
};

interface SignalStrengthProps {
  level: number;
}

export const SignalStrength: React.FC<SignalStrengthProps> = ({ level }) => {
  const bars = 4;
  const activeBarCount = Math.ceil((level / 31) * bars);
  
  return (
    <View style={styles.signalContainer}>
      <Text style={styles.signalLabel}>Signal</Text>
      <View style={styles.signalBars}>
        {Array.from({ length: bars }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.signalBar,
              { height: 8 + i * 4 },
              i < activeBarCount ? styles.signalBarActive : styles.signalBarInactive,
            ]}
          />
        ))}
      </View>
      <Text style={styles.signalValue}>{level}/31</Text>
    </View>
  );
};

interface RelayStatusProps {
  status: 'ON' | 'OFF' | 'UNKNOWN';
}

export const RelayStatus: React.FC<RelayStatusProps> = ({ status }) => {
  const getStatusInfo = () => {
    switch (status) {
      case 'ON':
        return { color: '#4CAF50', icon: 'power' as const, text: 'Relay ON' };
      case 'OFF':
        return { color: '#F44336', icon: 'power-outline' as const, text: 'Relay OFF' };
      default:
        return { color: '#9E9E9E', icon: 'help-circle-outline' as const, text: 'Unknown' };
    }
  };
  
  const info = getStatusInfo();
  
  return (
    <View style={[styles.relayContainer, { borderColor: info.color }]}>
      <Ionicons name={info.icon} size={20} color={info.color} />
      <Text style={[styles.relayText, { color: info.color }]}>{info.text}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  // Primary card styles
  primaryCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 20,
    marginVertical: 8,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  primaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryLabel: {
    color: '#BDBDBD',
    fontSize: 14,
    marginLeft: 8,
    fontWeight: '500',
  },
  primaryValueContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  primaryValue: {
    fontSize: 48,
    fontWeight: 'bold',
  },
  primaryUnit: {
    color: '#BDBDBD',
    fontSize: 20,
    marginLeft: 8,
  },
  
  // Secondary card styles
  secondaryCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 16,
    flex: 1,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  secondaryLabel: {
    color: '#BDBDBD',
    fontSize: 12,
    marginTop: 8,
  },
  secondaryValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 4,
  },
  secondaryValue: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: 'bold',
  },
  secondaryUnit: {
    color: '#9E9E9E',
    fontSize: 12,
    marginLeft: 4,
  },
  
  // Status indicator styles
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252525',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  statusLabel: {
    color: '#BDBDBD',
    fontSize: 12,
    marginLeft: 6,
  },
  statusValue: {
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  
  // Signal strength styles
  signalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252525',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  signalLabel: {
    color: '#BDBDBD',
    fontSize: 12,
    marginRight: 8,
  },
  signalBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 20,
  },
  signalBar: {
    width: 4,
    marginHorizontal: 1,
    borderRadius: 2,
  },
  signalBarActive: {
    backgroundColor: '#4CAF50',
  },
  signalBarInactive: {
    backgroundColor: '#424242',
  },
  signalValue: {
    color: '#9E9E9E',
    fontSize: 10,
    marginLeft: 8,
  },
  
  // Relay status styles
  relayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252525',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  relayText: {
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 6,
  },
});

export default {
  PrimaryDataCard,
  SecondaryDataCard,
  StatusIndicator,
  SignalStrength,
  RelayStatus,
};
