import React, { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '../../src/auth/AuthContext';
import {
  getDiagnosticPdfUrl,
  getPatientPortalSummary,
  PatientPortalSummary,
} from '../../src/api/clinical';
import { Card } from '../../src/components/Card';
import { ErrorBanner } from '../../src/components/ErrorBanner';
import { Loading } from '../../src/components/Loading';
import { ehrTokens } from '../../src/theme/ehrTokens';

export default function HealthRecordsScreen() {
  const { patientId } = useAuth();
  const [summary, setSummary] = useState<PatientPortalSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'REPORTS' | 'RX' | 'VITALS'>('REPORTS');

  const loadSummary = useCallback(async () => {
    setErrorMessage(null);
    const targetId = patientId || 1;
    try {
      const data = await getPatientPortalSummary(targetId);
      setSummary(data);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to load your clinical records right now.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSummary();
  };

  if (loading && !refreshing) {
    return <Loading message="Loading verified health records..." />;
  }

  const reports = summary?.verifiedDiagnostics || [];
  const prescriptions = summary?.prescriptions || [];
  const careItems = summary?.diagnosesAndDischarge || [];
  const vitals = summary?.latestVitals;

  return (
    <View style={styles.container}>
      {/* Flat EHR Sub-Tabs */}
      <View style={styles.tabStrip}>
        {(
          [
            ['REPORTS', `Lab Reports (${reports.length})`],
            ['RX', `Prescriptions (${prescriptions.length})`],
            ['VITALS', 'Vitals & Care'],
          ] as const
        ).map(([key, label]) => {
          const active = activeSection === key;
          return (
            <TouchableOpacity
              key={key}
              onPress={() => setActiveSection(key)}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[ehrTokens.colors.primaryBlue]}
          />
        }
      >
        {errorMessage ? (
          <ErrorBanner message={errorMessage} onRetry={loadSummary} type="error" />
        ) : null}

        {/* SECTION 1: VERIFIED LAB & DIAGNOSTIC REPORTS */}
        {activeSection === 'REPORTS' ? (
          reports.length > 0 ? (
            reports.map((rep) => (
              <Card
                key={rep.orderEntryId}
                title={rep.requestedItem}
                subtitle={`${rep.orderKind} · Verified by ${rep.verifiedByStaffId || 'Pathologist'}`}
              >
                <View style={styles.badgeRow}>
                  <View style={styles.verifiedBadge}>
                    <Text style={styles.verifiedBadgeText}>VERIFIED</Text>
                  </View>
                  {rep.hasCriticalValue ? (
                    <View style={styles.criticalBadge}>
                      <Text style={styles.criticalBadgeText}>CRITICAL ALERT</Text>
                    </View>
                  ) : null}
                </View>

                {rep.clinicalSummary ? (
                  <View style={styles.summaryBox}>
                    <Text style={styles.boxLabel}>CONDITION SUMMARY</Text>
                    <Text style={styles.boxBody}>{rep.clinicalSummary}</Text>
                  </View>
                ) : null}

                {rep.impression ? (
                  <View style={styles.impressionBox}>
                    <Text style={styles.impressionLabel}>PATHOLOGIST IMPRESSION</Text>
                    <Text style={styles.boxBody}>{rep.impression}</Text>
                  </View>
                ) : null}

                {rep.results && rep.results.length > 0 ? (
                  <View style={styles.tableBox}>
                    {rep.results.map((r, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.analyteRow,
                          idx === rep.results.length - 1 && { borderBottomWidth: 0 },
                        ]}
                      >
                        <View style={styles.analyteTopRow}>
                          <Text style={styles.analyteParam}>{r.parameter}</Text>
                          <View
                            style={[
                              styles.flagBadge,
                              r.flag === 'CRITICAL'
                                ? styles.flagBadgeCritical
                                : r.flag === 'HIGH' || r.flag === 'LOW'
                                ? styles.flagBadgeWarn
                                : styles.flagBadgeNormal,
                            ]}
                          >
                            <Text
                              style={[
                                styles.flagText,
                                r.flag === 'CRITICAL'
                                  ? { color: ehrTokens.colors.alertRed }
                                  : r.flag === 'HIGH' || r.flag === 'LOW'
                                  ? { color: ehrTokens.colors.amberText }
                                  : { color: ehrTokens.colors.emeraldText },
                              ]}
                            >
                              {r.flag}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.analyteBottomRow}>
                          <Text style={styles.analyteVal}>
                            {r.value}
                            {r.unit && r.unit !== 'qualitative' ? ` ${r.unit}` : ''}
                          </Text>
                          <Text style={styles.analyteRef}>
                            Ref: {r.referenceRange || 'N/A'}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}

                {rep.documentId ? (
                  <TouchableOpacity
                    style={styles.pdfBtn}
                    onPress={() => Linking.openURL(getDiagnosticPdfUrl(rep.documentId!))}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.pdfBtnText}>
                      Open Report PDF ({rep.documentFileName || 'Soft Copy'})
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </Card>
            ))
          ) : (
            <Card title="Verified Lab & Diagnostic Reports">
              <Text style={styles.emptyText}>
                No pathologist-verified diagnostic reports are available yet.
              </Text>
            </Card>
          )
        ) : null}

        {/* SECTION 2: PRESCRIPTIONS */}
        {activeSection === 'RX' ? (
          prescriptions.length > 0 ? (
            prescriptions.map((rx, idx) => (
              <Card
                key={`${rx.entryId}-${idx}`}
                title={rx.medicationDisplay}
                subtitle={`Prescribed by ${rx.prescribedByStaffId || 'Doctor'} · ${new Date(rx.prescribedAt).toLocaleDateString()}`}
              >
                <View style={styles.rxRow}>
                  <Text style={styles.rxLabel}>DOSE &amp; ROUTE</Text>
                  <Text style={styles.rxMono}>
                    {String(rx.doseValue)} {rx.doseUnit} · {rx.route}
                  </Text>
                </View>
                <View style={styles.rxRow}>
                  <Text style={styles.rxLabel}>FREQUENCY</Text>
                  <Text style={styles.rxVal}>{rx.frequency || 'As directed'}</Text>
                </View>
                <View style={[styles.rxRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.rxLabel}>DURATION</Text>
                  <Text style={styles.rxVal}>{rx.duration || 'Ongoing'}</Text>
                </View>
              </Card>
            ))
          ) : (
            <Card title="Active Prescriptions">
              <Text style={styles.emptyText}>No prescriptions recorded yet.</Text>
            </Card>
          )
        ) : null}

        {/* SECTION 3: VITALS & CARE PLAN */}
        {activeSection === 'VITALS' ? (
          <>
            <Card
              title="Latest Recorded Vitals"
              subtitle={
                vitals?.recordedAt
                  ? `Recorded ${new Date(vitals.recordedAt).toLocaleString()}`
                  : 'No vitals recorded yet'
              }
            >
              {vitals?.vitals ? (
                Object.entries(vitals.vitals)
                  .filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object')
                  .map(([k, v], i, arr) => (
                    <View
                      key={k}
                      style={[
                        styles.rxRow,
                        i === arr.length - 1 && { borderBottomWidth: 0 },
                      ]}
                    >
                      <Text style={styles.rxLabel}>
                        {k.replace(/([A-Z])/g, ' $1').toUpperCase()}
                      </Text>
                      <Text style={styles.rxMono}>{String(v)}</Text>
                    </View>
                  ))
              ) : (
                <Text style={styles.emptyText}>No vital signs recorded for your visits yet.</Text>
              )}
            </Card>

            <Card
              title="Diagnoses, Treatment & Discharge"
              subtitle="Clinician-documented care plans and discharge instructions"
            >
              {careItems.length > 0 ? (
                careItems.map((item) => (
                  <View key={item.entryId} style={styles.careItem}>
                    <View style={styles.careHeader}>
                      <Text style={styles.careType}>{item.type.replace(/_/g, ' ')}</Text>
                      <Text style={styles.careMeta}>
                        {item.authorStaffId} · {new Date(item.recordedAt).toLocaleDateString()}
                      </Text>
                    </View>
                    {Object.entries(item.content).map(([k, v]) => (
                      <Text key={k} style={styles.careLine}>
                        <Text style={{ fontWeight: '700' }}>
                          {k.replace(/([A-Z])/g, ' $1')}:{' '}
                        </Text>
                        {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                      </Text>
                    ))}
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>
                  No diagnoses or discharge summaries documented yet.
                </Text>
              )}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ehrTokens.colors.pageBg,
  },
  tabStrip: {
    flexDirection: 'row',
    backgroundColor: ehrTokens.colors.panelBg,
    borderBottomWidth: 1,
    borderBottomColor: ehrTokens.colors.panelBorder,
    paddingHorizontal: 10,
  },
  tabBtn: {
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: ehrTokens.colors.primaryBlue,
  },
  tabText: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    color: ehrTokens.colors.textSecondary,
  },
  tabTextActive: {
    color: ehrTokens.colors.primaryBlue,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 14,
    paddingBottom: 28,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  verifiedBadge: {
    backgroundColor: ehrTokens.colors.emeraldBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.emeraldBorder,
    borderRadius: ehrTokens.radii.badge,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  verifiedBadgeText: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 10,
    fontWeight: '700',
    color: ehrTokens.colors.emeraldText,
  },
  criticalBadge: {
    backgroundColor: ehrTokens.colors.alertRedBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.alertRedBorder,
    borderRadius: ehrTokens.radii.badge,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  criticalBadgeText: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 10,
    fontWeight: '700',
    color: ehrTokens.colors.alertRed,
  },
  summaryBox: {
    backgroundColor: ehrTokens.colors.primaryBlueBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.primaryBlueBorder,
    borderRadius: ehrTokens.radii.panel,
    padding: 9,
    marginBottom: 8,
  },
  boxLabel: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 9,
    fontWeight: '700',
    color: ehrTokens.colors.primaryBlue,
    marginBottom: 2,
  },
  impressionBox: {
    backgroundColor: ehrTokens.colors.emeraldBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.emeraldBorder,
    borderRadius: ehrTokens.radii.panel,
    padding: 9,
    marginBottom: 8,
  },
  impressionLabel: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 9,
    fontWeight: '700',
    color: ehrTokens.colors.emeraldText,
    marginBottom: 2,
  },
  boxBody: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.textPrimary,
    lineHeight: 17,
  },
  tableBox: {
    borderWidth: 1,
    borderColor: ehrTokens.colors.panelBorder,
    borderRadius: ehrTokens.radii.panel,
    backgroundColor: ehrTokens.colors.tableHeaderBg,
    marginBottom: 8,
  },
  analyteRow: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: ehrTokens.colors.subtleBorder,
  },
  analyteTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  analyteBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  analyteParam: {
    flex: 1,
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    fontWeight: '700',
    color: ehrTokens.colors.textPrimary,
  },
  analyteRef: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 10,
    color: ehrTokens.colors.textMuted,
  },
  analyteVal: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 12,
    fontWeight: '700',
    color: ehrTokens.colors.primaryBlue,
    flexShrink: 1,
  },
  flagBadge: {
    borderWidth: 1,
    borderRadius: ehrTokens.radii.badge,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  flagBadgeNormal: {
    backgroundColor: ehrTokens.colors.emeraldBg,
    borderColor: ehrTokens.colors.emeraldBorder,
  },
  flagBadgeWarn: {
    backgroundColor: ehrTokens.colors.amberBg,
    borderColor: ehrTokens.colors.amberBorder,
  },
  flagBadgeCritical: {
    backgroundColor: ehrTokens.colors.alertRedBg,
    borderColor: ehrTokens.colors.alertRedBorder,
  },
  flagText: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 9,
    fontWeight: '700',
  },
  pdfBtn: {
    backgroundColor: ehrTokens.colors.primaryBlue,
    borderRadius: ehrTokens.radii.control,
    paddingVertical: 9,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  pdfBtnText: {
    fontFamily: ehrTokens.fonts.sans,
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  rxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: ehrTokens.colors.subtleBorder,
  },
  rxLabel: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 11,
    fontWeight: '700',
    color: ehrTokens.colors.textMuted,
  },
  rxMono: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 12,
    fontWeight: '700',
    color: ehrTokens.colors.textPrimary,
  },
  rxVal: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    fontWeight: '600',
    color: ehrTokens.colors.textPrimary,
  },
  careItem: {
    backgroundColor: ehrTokens.colors.tableHeaderBg,
    borderWidth: 1,
    borderColor: ehrTokens.colors.subtleBorder,
    borderRadius: ehrTokens.radii.panel,
    padding: 10,
    marginBottom: 8,
  },
  careHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  careType: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 10,
    fontWeight: '700',
    color: ehrTokens.colors.primaryBlue,
  },
  careMeta: {
    fontFamily: ehrTokens.fonts.mono,
    fontSize: 10,
    color: ehrTokens.colors.textMuted,
  },
  careLine: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.textPrimary,
    marginTop: 2,
  },
  emptyText: {
    fontFamily: ehrTokens.fonts.sans,
    fontSize: 12,
    color: ehrTokens.colors.textMuted,
    textAlign: 'center',
    paddingVertical: 10,
  },
});
