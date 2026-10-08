package com.example.clinical.dto.request.nursing;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;

public record FluidIoContentDto(
        @NotBlank(message = "category must not be blank")
        String category,
        @NotNull(message = "amount must not be null")
        BigDecimal amount,
        @NotBlank(message = "unit must not be blank")
        String unit,
        Instant recordedAt,
        String notes
) {}
