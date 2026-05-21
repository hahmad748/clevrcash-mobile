import React from 'react';
import {Modal, View, Text, ActivityIndicator, StyleSheet} from 'react-native';
import {typography, spacing, androidTextProps} from '../../../theme/typography';

type AuthProcessingOverlayProps = {
  visible: boolean;
  message?: string;
};

export function AuthProcessingOverlay({
  visible,
  message = 'Please wait...',
}: AuthProcessingOverlayProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {}}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.message}>{message}</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  card: {
    minWidth: 220,
    maxWidth: 300,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    borderRadius: 16,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  message: {
    ...typography.body,
    color: '#FFFFFF',
    textAlign: 'center',
    fontWeight: '600',
    ...androidTextProps,
  },
});
