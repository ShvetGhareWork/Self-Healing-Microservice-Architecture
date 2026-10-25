package com.example.clinical.dto.request.nursing;

import jakarta.validation.constraints.NotBlank;

import java.time.Instant;

public record IncidentContentDto(
        @NotBlank(message = "incidentType must not be blank")
        String incidentType,
        @NotBlank(message = "description must not be blank")
        String description,
        Instant occurredAt,
        String severity
) {}
