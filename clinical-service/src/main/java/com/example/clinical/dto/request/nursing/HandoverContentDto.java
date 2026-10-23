package com.example.clinical.dto.request.nursing;

import jakarta.validation.constraints.NotBlank;

public record HandoverContentDto(
        @NotBlank(message = "summary must not be blank")
        String summary,
        String concerns,
        String pendingActions
) {}
