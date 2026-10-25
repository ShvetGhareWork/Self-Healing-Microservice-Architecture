package com.example.clinical.dto.response;

import java.time.Instant;
import java.util.List;

public record ErrorResponse(
        String code,
        String message,
        List<FieldErrorDto> fieldErrors,
        String traceId,
        Instant timestamp
) {}
