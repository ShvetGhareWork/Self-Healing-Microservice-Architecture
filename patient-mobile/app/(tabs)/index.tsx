import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/auth/AuthContext';
import { getMyProfile } from '../../src/api/patient';
import { getMyAppointments } from '../../src/api/appointments';
import { Patient } from '../../src/types/patient';
import { Appointment } from '../../src/types/appointment';
import { Card } from '../../src/components/Card';
import { ErrorBanner } from '../../src/components/ErrorBanner';
import { Loading } from '../../src/components/Loading';
import { AppError } from '../../src/types/api';
import { ehrTokens } from '../../src/theme/ehrTokens';

export default function HomeScreen() {
  const { user, patientId, refreshProfile } = useAuth();
  const router = useRouter();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [nextAppointment, setNextAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const formatBloodGroup = (bg?: string) => {
    if (!bg) return 'Not recorded';
    return bg.replace('_POSITIVE', ' +').replace('_NEGATIVE', ' -').replace('_', ' ');
  };

  const formatDateTime = (isoString?: string) => {
    if (!isoString) return 'N/A';
    try {
      const d = new Date(isoString);
      return d.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return isoString;
    }
  };

  const loadData = useCallback(async () => {
    setErrorMessage(null);
    try {
      // 1. Fetch own patient profile from patient-service
      const profileData = await getMyProfile();
      setPatient(profileData);

      // 2. Fetch appointments for this patient
      const pid = profileData.id || patientId;
      if (pid) {
        try {
          const appts = await getMyAppointments(pid);
          const now = new Date();

          // Filter for upcoming appointments (appointmentTime > now)
          const upcoming = appts
            .filter((a) => {
              try {
                return new Date(a.appointmentTime).getTime() > now.getTime();
              } catch {
                return false;
              }
            })
            .sort((a, b) => new Date(a.appointmentTime).getTime() - new Date(b.appointmentTime).getTime());

          setNextAppointment(upcoming.length > 0 ? upcoming[0] : null);
        } catch (apptErr: any) {
          // If appointment service is down, don't crash profile screen
          console.warn('Could not load appointments:', apptErr);
        }
      }
    } catch (err: any) {
      if (err instanceof AppError) {
        if (err.kind === 'SERVICE_UNAVAILABLE') {
          setErrorMessage('Patient service is temporarily degraded. Circuit breaker active.');
        } else if (err.kind === 'NO_NETWORK') {
          setErrorMessage('Network connection lost. Please check your connection.');
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage('Failed to load patient information.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshProfile();
    await loadData();
  };

  if (loading && !refreshing) {
    return <Loading message="Loading patient profile..." />;
  }

  const patientFullName =
    patient?.name ||
    [patient?.firstName, patient?.lastName].filter(Boolean).join(' ') ||
    user?.fullName ||
    'Patient';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[ehrTokens.colors.primaryBlue]} />
      }
    >
      {errorMessage ? (
        <ErrorBanner message={errorMessage} onRetry={loadData} type="error" />
      ) : null}

      <View style={styles.welcomeSection}>
        <Text style={styles.greeting}>Welcome back,</Text>
        <Text style={styles.userName}>{patientFullName}</Text>
        {patient?.id ? (
          <Text style={styles.patientIdBadge}>Patient ID: #{patient.id}</Text>
        ) : null}
      </View>

      {/* Next Upcoming Appointment Section */}
      <Card title="Next Upcoming Appointment" subtitle="Your earliest scheduled medical visit">
        {nextAppointment ? (
          <View style={styles.appointmentBox}>
            <View style={styles.appointmentHeader}>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>Upcoming</Text>
              </View>
              <Text style={styles.appointmentTime}>
                {formatDateTime(nextAppointment.appointmentTime)}
              </Text>
            </View>

            <View style={styles.appointmentDetails}>
              <Text style={styles.doctorName}>
                {nextAppointment.doctor?.name || `Doctor #${nextAppointment.doctorId}`}
              </Text>
              {nextAppointment.doctor?.specialization ? (
                <Text style={styles.specialization}>
                  {nextAppointment.doctor.specialization}
                </Text>
              ) : null}

              {nextAppointment.reason ? (
                <View style={styles.reasonRow}>
                  <Text style={styles.reasonLabel}>Reason:</Text>
                  <Text style={styles.reasonText}>{nextAppointment.reason}</Text>
                </View>
              ) : null}
            </View>

            <TouchableOpacity
              style={styles.viewAllLink}
              onPress={() => router.push('/(tabs)/appointments')}
              activeOpacity={0.7}
            >
              <Text style={styles.viewAllText}>View all appointments →</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No upcoming appointments scheduled.</Text>
            <TouchableOpacity
              style={styles.bookNowButton}
              onPress={() => router.push('/book')}
              activeOpacity={0.8}
            >
              <Text style={styles.bookNowText}>Book an Appointment</Text>
            </TouchableOpacity>
          </View>
        )}
      </Card>

      {/* Read-Only Patient Details (Demographics from patient-service) */}
      <Card title="Patient Details" subtitle="Demographic records from patient service">
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Full Name</Text>
          <Text style={styles.detailValue}>{patientFullName}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Email</Text>
          <Text style={styles.detailValue}>{patient?.email || user?.email || 'N/A'}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Date of Birth</Text>
          <Text style={styles.detailValue}>{patient?.birthDate || 'Not specified'}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Gender</Text>
          <Text style={styles.detailValue}>{patient?.gender || 'Not specified'}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Blood Group</Text>
          <View style={styles.bloodBadge}>
            <Text style={styles.bloodText}>{formatBloodGroup(patient?.bloodGroup)}</Text>
          </View>
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ehrTokens.colors.pageBg,
  },
  content: {
    padding: 14,
    paddingBottom: 28,
  },
  welcomeSection: {
    backgroundColor: ehrTokens.colors.panelBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
    borderRadius: ehrTokens.radii.panel,
    padding: 14,
    marginBottom: 8,
  },
  greeting: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 10,
    color: ehrTokens.colors.textMuted,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  userName: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 18,
    fontWeight: '700',
    color: ehrTokens.colors.textPrimary,
    marginTop: 2,
  },
  patientIdBadge: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 11,
    color: ehrTokens.colors.primaryBlue,
    fontWeight: '700',
    marginTop: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: ehrTokens.colors.subtleBorder,
  },
  detailLabel: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.textSecondary,
    fontWeight: '500',
  },
  detailValue: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.textPrimary,
    fontWeight: '600',
    maxWidth: '65%',
    textAlign: 'right',
  },
  bloodBadge: {
    backgroundColor: ehrTokens.colors.alertRedBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.alertRedBorder,
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: ehrTokens.radii.badge,
  },
  bloodText: {
    fontFamily: ehrTokens.fonts.mono,
    color: ehrTokens.colors.alertRed,
    fontWeight: '700',
    fontSize: 11,
  },
  appointmentBox: {
    paddingVertical: 2,
  },
  appointmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusBadge: {
    backgroundColor: ehrTokens.colors.emeraldBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.emeraldBorder,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: ehrTokens.radii.badge,
  },
  statusBadgeText: {
    fontFamily: ehrTokens.fonts.mono,
    color: ehrTokens.colors.emeraldText,
    fontWeight: '700',
    fontSize: 10,
    textTransform: 'uppercase',
  },
  appointmentTime: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 11,
    fontWeight: '600',
    color: ehrTokens.colors.textSecondary,
  },
  appointmentDetails: {
    backgroundColor: ehrTokens.colors.tableHeaderBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.subtleBorder,
    borderRadius: ehrTokens.radii.panel,
    padding: 10,
    marginTop: 2,
  },
  doctorName: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 14,
    fontWeight: '700',
    color: ehrTokens.colors.textPrimary,
  },
  specialization: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.primaryBlue,
    fontWeight: '500',
    marginTop: 2,
  },
  reasonRow: {
    flexDirection: 'row',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: ehrTokens.colors.subtleBorder,
  },
  reasonLabel: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.textMuted,
    fontWeight: '600',
    marginRight: 6,
  },
  reasonText: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.textSecondary,
    flex: 1,
  },
  viewAllLink: {
    marginTop: 10,
    alignItems: 'flex-end',
  },
  viewAllText: {
    fontFamily: ehrTokens.fonts.sans,
    color: ehrTokens.colors.primaryBlue,
    fontSize: 12,
    fontWeight: '600',
  },
  emptyBox: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: ehrTokens.fonts.sans,
    color: ehrTokens.colors.textMuted,
    fontSize: 12,
    marginBottom: 10,
  },
  bookNowButton: {
    backgroundColor: ehrTokens.colors.primaryBlue,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: ehrTokens.radii.control,
  },
  bookNowText: {
    fontFamily: ehrTokens.fonts.sans,
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12,
  },
});

