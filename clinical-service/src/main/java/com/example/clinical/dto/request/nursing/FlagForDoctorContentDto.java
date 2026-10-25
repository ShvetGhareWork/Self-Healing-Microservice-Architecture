package com.example.clinical.dto.request.nursing;

import jakarta.validation.constraints.NotBlank;

import java.util.UUID;

public record FlagForDoctorContentDto(
        @NotBlank(message = "message must not be blank")
        String message,
        String priority,
        UUID referencedEntryId
) {}
