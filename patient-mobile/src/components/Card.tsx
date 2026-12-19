import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { ehrTokens } from '../theme/ehrTokens';

interface CardProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  style?: ViewStyle;
}

export const Card: React.FC<CardProps> = ({ title, subtitle, children, style }) => {
  return (
    <View style={[styles.card, style]}>
      {title ? (
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      ) : null}
      <View style={styles.content}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: ehrTokens.colors.panelBg,
    borderRadius: ehrTokens.radii.panel,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
    overflow: 'hidden',
  },
  header: {
    backgroundColor: ehrTokens.colors.tableHeaderBg,
    borderBottomWidth: 1,
    borderBottomColor: ehrTokens.colors.subtleBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  title: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 13,
    fontWeight: '700',
    color: ehrTokens.colors.textPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  subtitle: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 11,
    color: ehrTokens.colors.textMuted,
    marginTop: 2,
  },
  content: {
    padding: 14,
  },
});
