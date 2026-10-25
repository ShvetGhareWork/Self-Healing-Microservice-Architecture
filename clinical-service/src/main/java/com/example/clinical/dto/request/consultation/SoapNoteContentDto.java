package com.example.clinical.dto.request.consultation;

import jakarta.validation.constraints.NotBlank;

public record SoapNoteContentDto(
        @NotBlank(message = "subjective must not be blank")
        String subjective,
        String objective,
        String assessment,
        String plan
) {}
