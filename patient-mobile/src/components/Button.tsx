import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { ehrTokens } from '../theme/ehrTokens';

interface ButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  style,
  textStyle,
}) => {
  const isActionDisabled = disabled || loading;

  return (
    <TouchableOpacity
      style={[
        styles.base,
        styles[variant],
        isActionDisabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={isActionDisabled}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' || variant === 'secondary' ? ehrTokens.colors.primaryBlue : '#FFFFFF'}
        />
      ) : (
        <Text
          style={[
            styles.textBase,
            styles[`${variant}Text` as keyof typeof styles],
            textStyle,
          ]}
        >
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: ehrTokens.radii.control,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  primary: {
    backgroundColor: ehrTokens.colors.primaryBlue,
  },
  secondary: {
    backgroundColor: ehrTokens.colors.tableHeaderBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
  },
  danger: {
    backgroundColor: ehrTokens.colors.alertRed,
  },
  outline: {
    backgroundColor: ehrTokens.colors.panelBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
  },
  disabled: {
    opacity: 0.5,
  },
  textBase: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 13,
    fontWeight: '600',
  },
  primaryText: {
    color: '#FFFFFF',
  },
  secondaryText: {
    color: ehrTokens.colors.textPrimary,
  },
  dangerText: {
    color: '#FFFFFF',
  },
  outlineText: {
    color: ehrTokens.colors.primaryBlue,
  },
});
