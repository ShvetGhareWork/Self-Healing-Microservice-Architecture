package com.example.clinical.dto.request.nursing;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;

public record VitalsMeasurementDto(
        @NotBlank(message = "measurementType must not be blank")
        String measurementType,
        @NotNull(message = "numericValue must not be null")
        BigDecimal numericValue,
        @NotBlank(message = "unit must not be blank")
        String unit,
        Instant observedAt
) {}
