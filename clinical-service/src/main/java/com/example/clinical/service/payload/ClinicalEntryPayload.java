package com.example.clinical.service.payload;

import com.example.clinical.domain.enums.OrderKind;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public sealed interface ClinicalEntryPayload {

    record GenericContentPayload(String jsonContent) implements ClinicalEntryPayload {}

    record PrescriptionPayload(List<PrescriptionItemCommand> items) implements ClinicalEntryPayload {}

    record PrescriptionItemCommand(
            Integer itemNumber,
            String medicationDisplay,
            String catalogCode,
            BigDecimal doseValue,
            String doseUnit,
            String route,
            String frequency,
            String duration
    ) {}

    record ClinicalOrderPayload(
            OrderKind orderKind,
            String requestedItem,
            String catalogCode,
            String priority,
            String indication,
            String details
    ) implements ClinicalEntryPayload {}

    record VitalsPayload(List<VitalMeasurementCommand> measurements) implements ClinicalEntryPayload {}

    record VitalMeasurementCommand(
            String measurementType,
            BigDecimal numericValue,
            String unit,
            Instant observedAt
    ) {}

    record MedicationAdministrationPayload(
            UUID prescriptionItemId,
            String medicationDisplay,
            BigDecimal doseValue,
            String doseUnit,
            String route,
            Instant administeredAt
    ) implements ClinicalEntryPayload {}
}
