package com.example.clinical.dto.request.consultation;

import jakarta.validation.constraints.NotBlank;

public record TreatmentPlanContentDto(
        @NotBlank(message = "plan must not be blank")
        String plan,
        String instructions
) {}
