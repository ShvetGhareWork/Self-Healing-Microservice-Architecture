package com.example.clinical.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record PatientPortalSummaryResponse(
        Long patientId,
        List<EncounterSummary> encounters,
        List<VerifiedDiagnosticSummary> verifiedDiagnostics,
        List<PrescriptionSummary> prescriptions,
        VitalSnapshot latestVitals,
        List<CareSummaryItem> diagnosesAndDischarge
) {
    public record EncounterSummary(
            UUID encounterId,
            Instant createdAt,
            String reason
    ) {
    }

    public record VerifiedDiagnosticSummary(
            UUID orderEntryId,
            UUID encounterId,
            String requestedItem,
            String orderKind,
            String priority,
            Instant orderedAt,
            Instant verifiedAt,
            String verifiedByStaffId,
            String clinicalSummary,
            String impression,
            boolean hasCriticalValue,
            List<Map<String, Object>> results,
            UUID documentId,
            String documentFileName
    ) {
    }

    public record PrescriptionSummary(
            UUID entryId,
            Instant prescribedAt,
            String prescribedByStaffId,
            String medicationDisplay,
            Object doseValue,
            String doseUnit,
            String route,
            String frequency,
            String duration
    ) {
    }

    public record VitalSnapshot(
            Instant recordedAt,
            String recordedByStaffId,
            Map<String, Object> vitals
    ) {
    }

    public record CareSummaryItem(
            UUID entryId,
            String type,
            Instant recordedAt,
            String authorStaffId,
            Map<String, Object> content
    ) {
    }
}
