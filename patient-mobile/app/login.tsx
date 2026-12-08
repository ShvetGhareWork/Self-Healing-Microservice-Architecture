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
          <View style={styles.header}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>MediCore Mobile</Text>
            </View>
            <Text style={styles.title}>Patient Portal</Text>
            <Text style={styles.subtitle}>Sign in to view your medical details and book appointments</Text>
          </View>

          <View style={styles.formCard}>
            {errorMessage ? (
              <ErrorBanner message={errorMessage} type="error" />
            ) : null}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Patient Code, Username, or Email</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. PT-2026-0001 or patient1@medicore.org"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                autoCorrect={false}
                value={username}
                onChangeText={setUsername}
                editable={!loading}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                placeholderTextColor="#94a3b8"
                secureTextEntry
                autoCapitalize="none"
                value={password}
                onChangeText={setPassword}
                editable={!loading}
              />
            </View>

            <Button
              title="Sign In"
              onPress={handleLogin}
              loading={loading}
              disabled={loading}
              style={styles.loginButton}
            />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerLabel}>Connecting to API Gateway:</Text>
            <Text style={styles.footerUrl}>{apiBaseUrl}</Text>
            <Text style={styles.footerHelp}>
              Configure EXPO_PUBLIC_API_BASE_URL in .env to point to your laptop's Wi-Fi IP.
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
    backgroundColor: '#f8fafc',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  badge: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    marginBottom: 10,
  },
  badgeText: {
    color: '#0284c7',
    fontWeight: '700',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 280,
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0f172a',
  },
  loginButton: {
    marginTop: 8,
  },
  footer: {
    marginTop: 32,
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  footerLabel: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
  },
  footerUrl: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '700',
    marginTop: 2,
  },
  footerHelp: {
    fontSize: 11,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
  },
});

