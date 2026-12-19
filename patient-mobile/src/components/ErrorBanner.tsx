import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ehrTokens } from '../theme/ehrTokens';

interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
  type?: 'error' | 'warning' | 'info';
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({
  message,
  onRetry,
  type = 'error',
}) => {
  if (!message) return null;

  return (
    <View style={[styles.container, styles[type]]}>
      <View style={styles.textContainer}>
        <Text style={[styles.message, styles[`${type}Text` as keyof typeof styles]]}>
          {message}
        </Text>
      </View>
      {onRetry ? (
        <TouchableOpacity style={styles.retryButton} onPress={onRetry} activeOpacity={0.7}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 10,
    borderRadius: ehrTokens.radii.panel,
    marginVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  error: {
    backgroundColor: ehrTokens.colors.alertRedBg,
    borderColor: ehrTokens.colors.alertRedBorder,
  },
  warning: {
    backgroundColor: ehrTokens.colors.amberBg,
    borderColor: ehrTokens.colors.amberBorder,
  },
  info: {
    backgroundColor: ehrTokens.colors.primaryBlueBg,
    borderColor: ehrTokens.colors.primaryBlueBorder,
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
  message: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    lineHeight: 17,
  },
  errorText: {
    color: ehrTokens.colors.alertRed,
  },
  warningText: {
    color: ehrTokens.colors.amberText,
  },
  infoText: {
    color: ehrTokens.colors.primaryBlue,
  },
  retryButton: {
    backgroundColor: ehrTokens.colors.panelBg,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: ehrTokens.radii.control,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
  },
  retryText: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    color: ehrTokens.colors.textPrimary,
  },
});
