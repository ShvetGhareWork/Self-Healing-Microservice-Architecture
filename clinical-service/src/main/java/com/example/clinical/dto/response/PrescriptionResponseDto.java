package com.example.clinical.dto.response;

import java.util.List;

public record PrescriptionResponseDto(
        List<PrescriptionItemResponseDto> items
) {}
