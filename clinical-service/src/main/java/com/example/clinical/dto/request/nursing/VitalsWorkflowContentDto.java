package com.example.clinical.dto.request.nursing;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record VitalsWorkflowContentDto(
        @NotEmpty(message = "measurements must not be empty")
        List<@Valid VitalsMeasurementDto> measurements
) {}
