package com.example.clinical.dto.request.consultation;

import jakarta.validation.constraints.NotBlank;

public record ConsultationContentDto(
        @NotBlank(message = "chiefComplaint must not be blank")
        String chiefComplaint,
        String historyOfPresentIllness,
        String relevantHistory
) {}
