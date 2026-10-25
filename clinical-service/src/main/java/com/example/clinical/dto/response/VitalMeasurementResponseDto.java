package com.example.clinical.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record VitalMeasurementResponseDto(
        UUID measurementId,
        String measurementType,
        BigDecimal numericValue,
        String unit,
        Instant observedAt
) {}
