import React from 'react';
import { View, ActivityIndicator, Text, StyleSheet } from 'react-native';
import { ehrTokens } from '../theme/ehrTokens';

interface LoadingProps {
  message?: string;
}

export const Loading: React.FC<LoadingProps> = ({ message = 'Loading...' }) => {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={ehrTokens.colors.primaryBlue} />
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: ehrTokens.colors.pageBg,
  },
  message: {
    fontFamily: ehrTokens.fonts.sans,
    marginTop: 10,
    fontSize: 13,
    color: ehrTokens.colors.textSecondary,
  },
});
