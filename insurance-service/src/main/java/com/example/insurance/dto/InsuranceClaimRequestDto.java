package com.example.insurance.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record InsuranceClaimRequestDto(
        @NotNull Long patientId,
        @NotBlank String policyNumber,
        @NotBlank String provider,
        @NotBlank String claimType,
        @NotNull @DecimalMin("0.01") BigDecimal claimedAmount,
        String clinicalSummary
) {
}
