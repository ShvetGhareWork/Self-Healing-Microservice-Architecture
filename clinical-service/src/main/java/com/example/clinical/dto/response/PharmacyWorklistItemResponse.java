package com.example.clinical.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record PharmacyWorklistItemResponse(
        UUID prescriptionItemId,
        UUID prescriptionEntryId,
        UUID encounterId,
        Long patientId,
        String prescribedByStaffId,
        Instant prescribedAt,
        String medicationDisplay,
        String catalogCode,
        BigDecimal doseValue,
        String doseUnit,
        String route,
        String frequency,
        String duration,
        Long matchedCatalogMedicineId,
        String matchedCatalogName,
        BigDecimal unitPrice,
        String packSizeLabel,
        boolean discontinued,
        String dispensationStatus,
        UUID dispensationId,
        Integer quantityDispensed,
        String batchNumber,
        String dispensedByStaffId,
        Instant dispensedAt,
        String dispensationNotes,
        int nurseAdministrationCount,
        Instant lastAdministeredAt
) {
}
