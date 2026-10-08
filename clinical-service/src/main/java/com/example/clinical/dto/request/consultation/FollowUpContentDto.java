package com.example.clinical.dto.request.consultation;

import jakarta.validation.constraints.NotBlank;

public record FollowUpContentDto(
        @NotBlank(message = "instructions must not be blank")
        String instructions,
        String followUpDate,
        String interval,
        String precautions
) {}
