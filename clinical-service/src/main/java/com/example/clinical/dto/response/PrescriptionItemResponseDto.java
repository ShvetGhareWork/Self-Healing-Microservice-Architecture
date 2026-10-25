package com.example.clinical.dto.response;

import java.math.BigDecimal;
import java.util.UUID;

public record PrescriptionItemResponseDto(
        UUID prescriptionItemId,
        Integer itemNumber,
        String medicationDisplay,
        String catalogCode,
        BigDecimal doseValue,
        String doseUnit,
        String route,
        String frequency,
        String duration
) {}
