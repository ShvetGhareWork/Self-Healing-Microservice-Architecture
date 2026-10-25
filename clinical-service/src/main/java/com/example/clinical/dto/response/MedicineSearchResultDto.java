package com.example.clinical.dto.response;

import java.math.BigDecimal;

public record MedicineSearchResultDto(
        Long medicineId,
        String name,
        BigDecimal price,
        Boolean isDiscontinued,
        String manufacturerName,
        String type,
        String packSizeLabel,
        String shortComposition1,
        String shortComposition2,
        String therapeuticClass,
        String actionClass,
        Boolean habitForming
) {}
