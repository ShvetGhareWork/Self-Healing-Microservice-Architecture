package com.example.clinical.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ClinicalAlertEvent(
        UUID alertId,
        String alertType,
        String severity,
        UUID encounterId,
        UUID entryId,
        Long patientId,
        String title,
        String summary,
        String triggeredByStaffId,
        String triggeredByRole,
        List<String> targetRoles,
        Instant createdAt,
        boolean acknowledged
) {
    public ClinicalAlertEvent withAcknowledged(boolean ack) {
        return new ClinicalAlertEvent(
                alertId,
                alertType,
                severity,
                encounterId,
                entryId,
                patientId,
                title,
                summary,
                triggeredByStaffId,
                triggeredByRole,
                targetRoles,
                createdAt,
                ack
        );
    }
}
