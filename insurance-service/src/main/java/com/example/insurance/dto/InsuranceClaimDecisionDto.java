package com.example.insurance.dto;

import java.math.BigDecimal;

public record InsuranceClaimDecisionDto(
        BigDecimal amount,
        String reviewerStaffId,
        String reviewerNotes
) {
}
