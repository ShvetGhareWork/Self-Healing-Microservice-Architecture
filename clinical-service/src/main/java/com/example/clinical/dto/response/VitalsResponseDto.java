package com.example.clinical.dto.response;

import java.util.List;

public record VitalsResponseDto(
        List<VitalMeasurementResponseDto> measurements
) {}
