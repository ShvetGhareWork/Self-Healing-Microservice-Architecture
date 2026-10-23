package com.example.clinical.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record MedicationAdministrationResponseDto(
        UUID prescriptionItemId,
        String medicationDisplay,
        BigDecimal doseValue,
        String doseUnit,
        String route,
        Instant administeredAt
) {}
