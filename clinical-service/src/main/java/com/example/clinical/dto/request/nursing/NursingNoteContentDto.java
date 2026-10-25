package com.example.clinical.dto.request.nursing;

import jakarta.validation.constraints.NotBlank;

public record NursingNoteContentDto(
        @NotBlank(message = "note must not be blank")
        String note
) {}
