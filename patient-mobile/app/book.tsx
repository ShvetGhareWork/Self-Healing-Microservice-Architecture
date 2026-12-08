import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { getDepartments } from '../src/api/departments';
import { getDoctors } from '../src/api/doctors';
import { createAppointment } from '../src/api/appointments';
import { Department } from '../src/types/department';
import { Doctor } from '../src/types/doctor';
import { Button } from '../src/components/Button';
import { ErrorBanner } from '../src/components/ErrorBanner';
import { Loading } from '../src/components/Loading';
import { AppError } from '../src/types/api';

export default function BookAppointmentScreen() {
  const { patientId } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [allDoctors, setAllDoctors] = useState<Doctor[]>([]);
  const [filteredDoctors, setFilteredDoctors] = useState<Doctor[]>([]);

  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string>('10:00');
  const [reason, setReason] = useState<string>('');

  const [initialLoading, setInitialLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ambiguousWarning, setAmbiguousWarning] = useState<string | null>(null);

  // Generate the next 5 available booking days
  const getUpcomingDays = () => {
    const days = [];
    for (let i = 1; i <= 6; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const isoDate = d.toISOString().split('T')[0];
      const display = d.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      days.push({ isoDate, display });
    }
    return days;
  };

  const timeSlots = [
    '09:00',
    '10:00',
    '11:00',
    '12:00',
    '14:00',
    '15:00',
    '16:00',
    '17:00',
  ];

  useEffect(() => {
    async function init() {
      setErrorMessage(null);
      try {
        const [depts, docs] = await Promise.all([getDepartments(), getDoctors()]);
        setDepartments(depts);
        setAllDoctors(docs);

        // Pre-select first upcoming day
        const days = getUpcomingDays();
        if (days.length > 0) {
          setSelectedDate(days[0].isoDate);
        }
      } catch (err: any) {
        setErrorMessage('Failed to load departments or doctors. Please retry.');
      } finally {
        setInitialLoading(false);
      }
    }
    init();
  }, []);

  // When department changes, filter available doctors
  const handleSelectDepartment = (dept: Department) => {
    setSelectedDepartment(dept);
    setSelectedDoctor(null);

    if (dept.doctorIds && dept.doctorIds.length > 0) {
      const doctorIdSet = new Set(dept.doctorIds);
      const matched = allDoctors.filter((doc) => doctorIdSet.has(doc.id));
      setFilteredDoctors(matched.length > 0 ? matched : allDoctors);
    } else {
      setFilteredDoctors(allDoctors);
    }

    setStep(2);
  };

  const handleSelectDoctor = (doc: Doctor) => {
    setSelectedDoctor(doc);
    setStep(3);
  };

  const handleConfirmDateTime = () => {
    if (!selectedDate || !selectedTime) {
      setErrorMessage('Please pick both an appointment date and a time.');
      return;
    }
    setErrorMessage(null);
    setStep(4);
  };

  const handleBookAppointment = async () => {
    if (!patientId || !selectedDoctor) {
      setErrorMessage('Patient ID or Doctor not selected.');
      return;
    }

    // Combine date and time: e.g. "2026-11-15T10:00:00"
    const appointmentTime = `${selectedDate}T${selectedTime}:00`;

    // Disable confirm immediately to avoid double booking
    setSubmitting(true);
    setErrorMessage(null);
    setAmbiguousWarning(null);

    try {
      await createAppointment({
        patientId,
        doctorId: selectedDoctor.id,
        appointmentTime,
        reason: reason.trim() || 'General Consultation',
      });

      // On success, redirect to appointments list
      Alert.alert(
        'Appointment Booked!',
        `Your appointment with ${selectedDoctor.name} on ${selectedDate} at ${selectedTime} has been confirmed.`,
        [
          {
            text: 'View Appointments',
            onPress: () => router.replace('/(tabs)/appointments'),
          },
        ]
      );
    } catch (err: any) {
      if (err instanceof AppError && (err.kind === 'TIMEOUT' || err.statusCode === 503 || (err.statusCode && err.statusCode >= 500))) {
        // Resilience requirement:
        // If booking fails with an unclear result (timeout or 5xx), do not assume it failed.
        // Reload the appointment list and let the user check before trying again.
        setAmbiguousWarning(
          'Network or service disruption occurred during booking. ' +
          'Your appointment might have been registered on the server. ' +
          'Please verify your appointments list before attempting to book again.'
        );
      } else {
        setErrorMessage(err?.message || 'Failed to book appointment. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (initialLoading) {
    return <Loading message="Loading hospital departments..." />;
  }

  const upcomingDays = getUpcomingDays();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Step Indicator Header */}
      <View style={styles.stepsHeader}>
        <View style={[styles.stepDot, step >= 1 && styles.stepDotActive]}>
          <Text style={[styles.stepDotText, step >= 1 && styles.stepDotTextActive]}>1</Text>
        </View>
        <View style={[styles.stepLine, step >= 2 && styles.stepLineActive]} />
        <View style={[styles.stepDot, step >= 2 && styles.stepDotActive]}>
          <Text style={[styles.stepDotText, step >= 2 && styles.stepDotTextActive]}>2</Text>
        </View>
        <View style={[styles.stepLine, step >= 3 && styles.stepLineActive]} />
        <View style={[styles.stepDot, step >= 3 && styles.stepDotActive]}>
          <Text style={[styles.stepDotText, step >= 3 && styles.stepDotTextActive]}>3</Text>
        </View>
        <View style={[styles.stepLine, step >= 4 && styles.stepLineActive]} />
        <View style={[styles.stepDot, step >= 4 && styles.stepDotActive]}>
          <Text style={[styles.stepDotText, step >= 4 && styles.stepDotTextActive]}>4</Text>
        </View>
      </View>

      {errorMessage ? <ErrorBanner message={errorMessage} type="error" /> : null}

      {ambiguousWarning ? (
        <View style={styles.ambiguousContainer}>
          <ErrorBanner message={ambiguousWarning} type="warning" />
          <Button
            title="Check Appointments List"
            variant="outline"
            onPress={() => router.replace('/(tabs)/appointments')}
            style={styles.checkApptButton}
          />
        </View>
      ) : null}

      {/* STEP 1: Select Department */}
      {step === 1 ? (
        <View style={styles.stepSection}>
          <Text style={styles.stepTitle}>Step 1: Select Department</Text>
          <Text style={styles.stepSubtitle}>Choose a medical division for your consultation</Text>

          {departments.map((dept) => (
            <TouchableOpacity
              key={dept.id}
              style={[
                styles.itemCard,
                selectedDepartment?.id === dept.id && styles.itemCardSelected,
              ]}
              onPress={() => handleSelectDepartment(dept)}
              activeOpacity={0.7}
            >
              <View>
                <Text style={styles.itemTitle}>{dept.name}</Text>
                <Text style={styles.itemSubtitle}>
                  {dept.doctorIds?.length || 0} doctors affiliated
                </Text>
              </View>
              <Text style={styles.arrowText}>→</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {/* STEP 2: Select Doctor */}
      {step === 2 ? (
        <View style={styles.stepSection}>
          <View style={styles.headerWithBack}>
            <TouchableOpacity onPress={() => setStep(1)} style={styles.backButton}>
              <Text style={styles.backButtonText}>← Change Dept</Text>
            </TouchableOpacity>
            <Text style={styles.badgeDept}>{selectedDepartment?.name}</Text>
          </View>

          <Text style={styles.stepTitle}>Step 2: Choose Doctor</Text>
          <Text style={styles.stepSubtitle}>Select a specialist for your consultation</Text>

          {filteredDoctors.length === 0 ? (
            <View style={styles.emptyDoctorBox}>
              <Text style={styles.emptyDoctorText}>No doctors currently listed in this department.</Text>
              <Button
                title="Select from all doctors"
                variant="outline"
                onPress={() => setFilteredDoctors(allDoctors)}
                style={{ marginTop: 12 }}
              />
            </View>
          ) : (
            filteredDoctors.map((doc) => (
              <TouchableOpacity
                key={doc.id}
                style={[
                  styles.itemCard,
                  selectedDoctor?.id === doc.id && styles.itemCardSelected,
                ]}
                onPress={() => handleSelectDoctor(doc)}
                activeOpacity={0.7}
              >
                <View>
                  <Text style={styles.itemTitle}>{doc.name}</Text>
                  <Text style={styles.doctorSpecializationBadge}>
                    {doc.specialization}
                  </Text>
                  {doc.email ? <Text style={styles.itemSubtitle}>{doc.email}</Text> : null}
                </View>
                <Text style={styles.arrowText}>→</Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      ) : null}

      {/* STEP 3: Select Date & Time */}
      {step === 3 ? (
        <View style={styles.stepSection}>
          <View style={styles.headerWithBack}>
            <TouchableOpacity onPress={() => setStep(2)} style={styles.backButton}>
              <Text style={styles.backButtonText}>← Change Doctor</Text>
            </TouchableOpacity>
            <Text style={styles.badgeDept}>{selectedDoctor?.name}</Text>
          </View>

          <Text style={styles.stepTitle}>Step 3: Date & Time</Text>
          <Text style={styles.stepSubtitle}>Times shown in local device time</Text>

          {/* Date Selector */}
          <Text style={styles.fieldSectionLabel}>Select Date</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
            {upcomingDays.map((d) => (
              <TouchableOpacity
                key={d.isoDate}
                style={[styles.dateChip, selectedDate === d.isoDate && styles.dateChipSelected]}
                onPress={() => setSelectedDate(d.isoDate)}
              >
                <Text style={[styles.dateChipText, selectedDate === d.isoDate && styles.dateChipTextSelected]}>
                  {d.display}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Time Selector */}
          <Text style={styles.fieldSectionLabel}>Select Time Slot</Text>
          <View style={styles.timeGrid}>
            {timeSlots.map((slot) => (
              <TouchableOpacity
                key={slot}
                style={[styles.timeChip, selectedTime === slot && styles.timeChipSelected]}
                onPress={() => setSelectedTime(slot)}
              >
                <Text style={[styles.timeChipText, selectedTime === slot && styles.timeChipTextSelected]}>
                  {slot}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Reason Input */}
          <Text style={styles.fieldSectionLabel}>Reason for Visit (Optional)</Text>
          <TextInput
            style={styles.reasonInput}
            placeholder="e.g. Chest pain, routine checkup, follow-up"
            placeholderTextColor="#94a3b8"
            value={reason}
            onChangeText={setReason}
            multiline
            numberOfLines={2}
          />

          <Button
            title="Continue to Review"
            onPress={handleConfirmDateTime}
            style={{ marginTop: 24 }}
          />
        </View>
      ) : null}

      {/* STEP 4: Review and Confirm Booking */}
      {step === 4 ? (
        <View style={styles.stepSection}>
          <View style={styles.headerWithBack}>
            <TouchableOpacity onPress={() => setStep(3)} style={styles.backButton}>
              <Text style={styles.backButtonText}>← Change Date/Time</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.stepTitle}>Step 4: Confirm Booking</Text>
          <Text style={styles.stepSubtitle}>Review your appointment information before scheduling</Text>

          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Department</Text>
              <Text style={styles.summaryValue}>{selectedDepartment?.name}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Specialist</Text>
              <Text style={styles.summaryValue}>{selectedDoctor?.name}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Specialization</Text>
              <Text style={styles.summaryValue}>{selectedDoctor?.specialization}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Date</Text>
              <Text style={styles.summaryValue}>{selectedDate}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Time Slot</Text>
              <Text style={styles.summaryValue}>{selectedTime}</Text>
            </View>

            {reason.trim() ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Reason</Text>
                <Text style={styles.summaryValue}>{reason.trim()}</Text>
              </View>
            ) : null}
          </View>

          <Button
            title={submitting ? 'Confirming with Hospital...' : 'Confirm Appointment'}
            onPress={handleBookAppointment}
            loading={submitting}
            disabled={submitting}
            style={{ marginTop: 20 }}
          />

          <Text style={styles.safetyNote}>
            Double-booking protection is enabled: button is locked while the request processes.
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  stepsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: {
    backgroundColor: '#0284c7',
  },
  stepDotText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  stepDotTextActive: {
    color: '#ffffff',
  },
  stepLine: {
    width: 32,
    height: 2,
    backgroundColor: '#e2e8f0',
  },
  stepLineActive: {
    backgroundColor: '#0284c7',
  },
  stepSection: {
    marginTop: 8,
  },
  headerWithBack: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  backButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  backButtonText: {
    color: '#0284c7',
    fontSize: 13,
    fontWeight: '600',
  },
  badgeDept: {
    backgroundColor: '#e0f2fe',
    color: '#0369a1',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
    fontSize: 12,
    fontWeight: '600',
  },
  stepTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
  },
  stepSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
    marginBottom: 16,
  },
  itemCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemCardSelected: {
    borderColor: '#0284c7',
    backgroundColor: '#f0f9ff',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  itemSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  doctorSpecializationBadge: {
    fontSize: 13,
    color: '#0284c7',
    fontWeight: '600',
    marginTop: 2,
  },
  arrowText: {
    fontSize: 18,
    color: '#94a3b8',
    fontWeight: '700',
  },
  emptyDoctorBox: {
    padding: 24,
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
  },
  emptyDoctorText: {
    color: '#64748b',
    fontSize: 14,
  },
  fieldSectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginTop: 16,
    marginBottom: 8,
  },
  chipsScroll: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  dateChip: {
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  dateChipSelected: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  dateChipText: {
    color: '#334155',
    fontWeight: '600',
    fontSize: 13,
  },
  dateChipTextSelected: {
    color: '#ffffff',
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeChip: {
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    minWidth: '22%',
    alignItems: 'center',
  },
  timeChipSelected: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  timeChipText: {
    color: '#334155',
    fontWeight: '600',
    fontSize: 14,
  },
  timeChipTextSelected: {
    color: '#ffffff',
  },
  reasonInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: '#0f172a',
    textAlignVertical: 'top',
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '700',
    maxWidth: '65%',
    textAlign: 'right',
  },
  safetyNote: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 12,
  },
  ambiguousContainer: {
    marginBottom: 16,
  },
  checkApptButton: {
    marginTop: 8,
  },
});

