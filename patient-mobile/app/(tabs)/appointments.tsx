import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/auth/AuthContext';
import { getMyAppointments } from '../../src/api/appointments';
import { Appointment } from '../../src/types/appointment';
import { ErrorBanner } from '../../src/components/ErrorBanner';
import { Loading } from '../../src/components/Loading';
import { Button } from '../../src/components/Button';
import { AppError } from '../../src/types/api';
import { ehrTokens } from '../../src/theme/ehrTokens';

export default function AppointmentsScreen() {
  const { patientId } = useAuth();
  const router = useRouter();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const formatDateTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleString(undefined, {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const getStatus = (isoString: string): { label: 'Upcoming' | 'Past'; isUpcoming: boolean } => {
    try {
      const isUpcoming = new Date(isoString).getTime() > Date.now();
      return {
        label: isUpcoming ? 'Upcoming' : 'Past',
        isUpcoming,
      };
    } catch {
      return { label: 'Upcoming', isUpcoming: true };
    }
  };

  const loadAppointments = useCallback(async () => {
    setErrorMessage(null);
    if (!patientId) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const data = await getMyAppointments(patientId);
      // Sort: upcoming appointments first (ascending), then past appointments (descending)
      const now = Date.now();
      const sorted = [...data].sort((a, b) => {
        const timeA = new Date(a.appointmentTime).getTime();
        const timeB = new Date(b.appointmentTime).getTime();
        const aUpcoming = timeA > now;
        const bUpcoming = timeB > now;

        if (aUpcoming && !bUpcoming) return -1;
        if (!aUpcoming && bUpcoming) return 1;
        if (aUpcoming && bUpcoming) return timeA - timeB; // soonest upcoming first
        return timeB - timeA; // most recent past first
      });

      setAppointments(sorted);
    } catch (err: any) {
      if (err instanceof AppError) {
        if (err.kind === 'SERVICE_UNAVAILABLE') {
          setErrorMessage('Appointment service is temporarily unavailable. Circuit breaker active.');
        } else if (err.kind === 'NO_NETWORK') {
          setErrorMessage('Network connection lost. Please check your Wi-Fi.');
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage('Failed to load appointments. Please retry.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAppointments();
  };

  const renderItem = ({ item }: { item: Appointment }) => {
    const status = getStatus(item.appointmentTime);

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.statusBadge, status.isUpcoming ? styles.badgeUpcoming : styles.badgePast]}>
            <Text style={[styles.statusText, status.isUpcoming ? styles.textUpcoming : styles.textPast]}>
              {status.label}
            </Text>
          </View>
          <Text style={styles.appointmentId}>#{item.id}</Text>
        </View>

        <Text style={styles.timeText}>{formatDateTime(item.appointmentTime)}</Text>

        <View style={styles.doctorSection}>
          <Text style={styles.doctorName}>
            {item.doctor?.name || `Doctor #${item.doctorId}`}
          </Text>
          {item.doctor?.specialization ? (
            <Text style={styles.doctorSpecialization}>{item.doctor.specialization}</Text>
          ) : null}
        </View>

        {item.reason ? (
          <View style={styles.reasonSection}>
            <Text style={styles.reasonLabel}>Reason:</Text>
            <Text style={styles.reasonValue}>{item.reason}</Text>
          </View>
        ) : null}
      </View>
    );
  };

  if (loading && !refreshing) {
    return <Loading message="Loading your appointments..." />;
  }

  return (
    <View style={styles.container}>
      {errorMessage ? (
        <View style={styles.errorContainer}>
          <ErrorBanner message={errorMessage} onRetry={loadAppointments} type="error" />
        </View>
      ) : null}

      <FlatList
        data={appointments}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[ehrTokens.colors.primaryBlue]} />
        }
        ListEmptyComponent={
          !loading && !errorMessage ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>No Appointments Found</Text>
              <Text style={styles.emptySubtitle}>
                You do not have any scheduled appointments yet.
              </Text>
              <Button
                title="Book Your First Appointment"
                onPress={() => router.push('/book')}
                style={styles.emptyButton}
              />
            </View>
          ) : undefined
        }
      />

      {/* Floating Action Button to Book */}
      <View style={styles.bottomBar}>
        <Button
          title="+ Book New Appointment"
          onPress={() => router.push('/book')}
          style={styles.bookButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ehrTokens.colors.pageBg,
  },
  errorContainer: {
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  listContent: {
    padding: 14,
    paddingBottom: 88,
  },
  card: {
    backgroundColor: ehrTokens.colors.panelBg,
    borderRadius: ehrTokens.radii.panel,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: ehrTokens.colors.subtleBorder,
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: ehrTokens.radii.badge,
    borderWidth: 1,
  },
  badgeUpcoming: {
    backgroundColor: ehrTokens.colors.emeraldBg,
    borderColor: ehrTokens.colors.emeraldBorder,
  },
  badgePast: {
    backgroundColor: ehrTokens.colors.tableHeaderBg,
    borderColor: ehrTokens.colors.panelBorder,
  },
  statusText: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  textUpcoming: {
    color: ehrTokens.colors.emeraldText,
  },
  textPast: {
    color: ehrTokens.colors.textMuted,
  },
  appointmentId: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 11,
    color: ehrTokens.colors.textMuted,
    fontWeight: '600',
  },
  timeText: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 12,
    fontWeight: '700',
    color: ehrTokens.colors.textPrimary,
    marginBottom: 8,
  },
  doctorSection: {
    backgroundColor: ehrTokens.colors.tableHeaderBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.subtleBorder,
    padding: 10,
    borderRadius: ehrTokens.radii.panel,
    marginBottom: 8,
  },
  doctorName: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 14,
    fontWeight: '700',
    color: ehrTokens.colors.textPrimary,
  },
  doctorSpecialization: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.primaryBlue,
    fontWeight: '500',
    marginTop: 2,
  },
  reasonSection: {
    flexDirection: 'row',
    paddingTop: 2,
  },
  reasonLabel: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    color: ehrTokens.colors.textMuted,
    marginRight: 6,
  },
  reasonValue: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.textSecondary,
    flex: 1,
  },
  emptyContainer: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 32,
    backgroundColor: ehrTokens.colors.panelBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
    borderRadius: ehrTokens.radii.panel,
  },
  emptyTitle: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 15,
    fontWeight: '700',
    color: ehrTokens.colors.textPrimary,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  emptyButton: {
    minWidth: 200,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 12,
    backgroundColor: ehrTokens.colors.panelBg,
    borderTopWidth: 1,
    borderTopColor: ehrTokens.colors.panelBorder,
  },
  bookButton: {},
});
