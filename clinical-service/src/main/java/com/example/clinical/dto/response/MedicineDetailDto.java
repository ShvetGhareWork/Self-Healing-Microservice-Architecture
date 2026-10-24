package com.example.clinical.dto.response;

import java.math.BigDecimal;
import java.util.List;

public record MedicineDetailDto(
        Long medicineId,
        String name,
        BigDecimal price,
        Boolean isDiscontinued,
        String manufacturerName,
        String type,
        String packSizeLabel,
        String shortComposition1,
        String shortComposition2,
        List<String> substitutes,
        String sideEffects,
        List<String> uses,
        String chemicalClass,
        Boolean habitForming,
        String therapeuticClass,
        String actionClass
) {}
