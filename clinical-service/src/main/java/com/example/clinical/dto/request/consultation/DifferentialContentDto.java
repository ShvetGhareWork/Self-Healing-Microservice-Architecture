package com.example.clinical.dto.request.consultation;

import java.util.List;

public record DifferentialContentDto(
        List<String> diagnoses,
        String reasoning
) {}
