package com.example.clinical.dto.request.nursing;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record MedicationAdministrationWorkflowContentDto(
        @NotBlank(message = "medicationDisplay must not be blank")
        String medicationDisplay,
        @NotNull(message = "doseValue must not be null")
        BigDecimal doseValue,
        @NotBlank(message = "doseUnit must not be blank")
        String doseUnit,
        @NotBlank(message = "route must not be blank")
        String route,
        Instant administeredAt,
        UUID prescriptionItemId
) {}
