package com.example.clinical.controller;

import com.example.clinical.dto.response.MedicineDetailDto;
import com.example.clinical.dto.response.MedicineSearchResultDto;
import com.example.clinical.service.MedicineCatalogService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/clinical/v1/medicines")
@Validated
public class MedicineCatalogController {

    private final MedicineCatalogService medicineCatalogService;

    public MedicineCatalogController(MedicineCatalogService medicineCatalogService) {
        this.medicineCatalogService = medicineCatalogService;
    }

    @GetMapping
    public ResponseEntity<List<MedicineSearchResultDto>> searchMedicines(
            @RequestParam(name = "q", defaultValue = "") String query,
            @RequestParam(name = "limit", defaultValue = "20") @Min(1) @Max(50) int limit) {

        List<MedicineSearchResultDto> results = medicineCatalogService.searchMedicines(query, limit);
        return ResponseEntity.ok(results);
    }

    @GetMapping("/{medicineId}")
    public ResponseEntity<MedicineDetailDto> getMedicineById(
            @PathVariable("medicineId") Long medicineId) {

        MedicineDetailDto medicine = medicineCatalogService.getMedicineById(medicineId);
        return ResponseEntity.ok(medicine);
    }
}
