package com.example.clinical.dto.request.consultation;

import jakarta.validation.constraints.NotBlank;

public record FindingsContentDto(
        @NotBlank(message = "clinicalFindings must not be blank")
        String clinicalFindings,
        String examinationNotes
) {}
