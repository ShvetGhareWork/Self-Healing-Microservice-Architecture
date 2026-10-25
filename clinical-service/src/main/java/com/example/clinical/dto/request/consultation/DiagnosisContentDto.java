package com.example.clinical.dto.request.consultation;

import jakarta.validation.constraints.NotBlank;

public record DiagnosisContentDto(
        @NotBlank(message = "diagnosis must not be blank")
        String diagnosis,
        String clinicalReasoning
) {}
