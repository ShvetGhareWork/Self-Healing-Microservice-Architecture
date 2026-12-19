import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { useAuth } from '../src/auth/AuthContext';
import { Button } from '../src/components/Button';
import { ErrorBanner } from '../src/components/ErrorBanner';
import { getApiBaseUrl } from '../src/api/client';
import { AppError } from '../src/types/api';
import { ehrTokens } from '../src/theme/ehrTokens';

export default function LoginScreen() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLogin = async () => {
    setErrorMessage(null);

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMessage('Please enter both username and password.');
      return;
    }

    setLoading(true);
    try {
      await login({ username: trimmedUser, password });
      // Navigation is handled automatically by AuthGuard in _layout.tsx
    } catch (err: any) {
      if (err instanceof AppError) {
        if (err.kind === 'WRONG_CREDENTIALS') {
          setErrorMessage('Invalid username or password. Please try again.');
        } else if (err.kind === 'ACCOUNT_LOCKED') {
          setErrorMessage('Account locked for 30 minutes due to consecutive failed attempts.');
        } else if (err.kind === 'MFA_NOT_SUPPORTED') {
          setErrorMessage(err.message);
        } else if (err.kind === 'SERVICE_UNAVAILABLE') {
          setErrorMessage('Hospital service is temporarily unavailable. Circuit breaker active. Please retry shortly.');
        } else if (err.kind === 'NO_NETWORK') {
          setErrorMessage('Unable to reach server. Please ensure your phone is connected to the same Wi-Fi and check your laptop IP.');
        } else {
          setErrorMessage(err.message || 'Login failed.');
        }
      } else {
        setErrorMessage('An unexpected error occurred. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const apiBaseUrl = getApiBaseUrl();

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {/* Top EHR Header Strip */}
          <View style={styles.topStrip}>
            <Text style={styles.topStripBrand}>MEDICORE EHR | PATIENT PORTAL</Text>
            <View style={styles.hipaaBadge}>
              <Text style={styles.hipaaBadgeText}>HIPAA COMPLIANT</Text>
            </View>
          </View>

          <View style={styles.formCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardHeaderTitle}>PATIENT PORTAL AUTHENTICATION</Text>
              <Text style={styles.cardHeaderSub}>
                Sign in with your Patient Code, username, or email to access records and appointments.
              </Text>
            </View>

            <View style={styles.cardBody}>
              {errorMessage ? (
                <ErrorBanner message={errorMessage} type="error" />
              ) : null}

              <View style={styles.inputGroup}>
                <Text style={styles.label}>PATIENT CODE / USERNAME / EMAIL</Text>
                <TextInput
                  style={[styles.input, styles.monoInput]}
                  placeholder="e.g. PT-2026-0001 or patient@medicore.org"
                  placeholderTextColor={ehrTokens.colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={username}
                  onChangeText={setUsername}
                  editable={!loading}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>PASSWORD</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your password"
                  placeholderTextColor={ehrTokens.colors.textMuted}
                  secureTextEntry
                  autoCapitalize="none"
                  value={password}
                  onChangeText={setPassword}
                  editable={!loading}
                />
              </View>

              <Button
                title="Sign In to Patient Portal"
                onPress={handleLogin}
                loading={loading}
                disabled={loading}
                style={styles.loginButton}
              />
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerLabel}>API GATEWAY ENDPOINT</Text>
            <Text style={styles.footerUrl}>{apiBaseUrl}</Text>
            <Text style={styles.footerHelp}>
              Configure EXPO_PUBLIC_API_BASE_URL in .env to point to your laptop&apos;s Wi-Fi IP.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ehrTokens.colors.pageBg,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 18,
  },
  topStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ehrTokens.colors.panelBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
    borderRadius: ehrTokens.radii.panel,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  topStripBrand: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    color: ehrTokens.colors.textPrimary,
    letterSpacing: -0.2,
  },
  hipaaBadge: {
    backgroundColor: ehrTokens.colors.emeraldBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.emeraldBorder,
    borderRadius: ehrTokens.radii.badge,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  hipaaBadgeText: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 9,
    fontWeight: '700',
    color: ehrTokens.colors.emeraldText,
  },
  formCard: {
    backgroundColor: ehrTokens.colors.panelBg,
    borderRadius: ehrTokens.radii.panel,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
    overflow: 'hidden',
  },
  cardHeader: {
    backgroundColor: ehrTokens.colors.tableHeaderBg,
    borderBottomWidth: 1,
    borderBottomColor: ehrTokens.colors.subtleBorder,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  cardHeaderTitle: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 13,
    fontWeight: '700',
    color: ehrTokens.colors.textPrimary,
    letterSpacing: 0.2,
  },
  cardHeaderSub: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.textSecondary,
    marginTop: 3,
    lineHeight: 17,
  },
  cardBody: {
    padding: 16,
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 10,
    fontWeight: '700',
    color: ehrTokens.colors.textSecondary,
    letterSpacing: 0.6,
    marginBottom: 5,
  },
  input: {
    fontFamily: ehrTokens.fonts.sans,
    backgroundColor: ehrTokens.colors.tableHeaderBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
    borderRadius: ehrTokens.radii.control,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: ehrTokens.colors.textPrimary,
  },
  monoInput: {
    fontFamily: ehrTokens.fonts.mono,
  },
  loginButton: {
    marginTop: 6,
  },
  footer: {
    marginTop: 22,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  footerLabel: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 10,
    fontWeight: '700',
    color: ehrTokens.colors.textMuted,
  },
  footerUrl: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 12,
    color: ehrTokens.colors.textSecondary,
    fontWeight: '600',
    marginTop: 2,
  },
  footerHelp: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 11,
    color: ehrTokens.colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
});

