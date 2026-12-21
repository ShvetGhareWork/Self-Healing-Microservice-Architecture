package com.example.clinical.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record PharmacyDispenseRequest(
        @NotNull UUID prescriptionItemId,
        Long medicineCatalogId,
        @Min(1) Integer quantityDispensed,
        String batchNumber,
        String dispensationNotes
) {
}
