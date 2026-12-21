package com.example.clinical.controller;

import com.example.clinical.dto.request.PharmacyDispenseRequest;
import com.example.clinical.dto.response.PharmacyWorklistItemResponse;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.PharmacyService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/clinical/v1/pharmacy")
public class PharmacyController {

    private final PharmacyService pharmacyService;

    public PharmacyController(PharmacyService pharmacyService) {
        this.pharmacyService = pharmacyService;
    }

    @GetMapping("/worklist")
    public ResponseEntity<List<PharmacyWorklistItemResponse>> getWorklist(
            @RequestParam(name = "status", required = false) String status) {
        SecurityUtils.getValidatedClinicalRole();
        return ResponseEntity.ok(pharmacyService.getPharmacyWorklist(status));
    }

    @PostMapping("/dispense")
    public ResponseEntity<PharmacyWorklistItemResponse> dispense(
            @Valid @RequestBody PharmacyDispenseRequest request) {
        SecurityUtils.getValidatedClinicalRole();
        Long userId = SecurityUtils.getAuthenticatedUserId();
        String staffId = SecurityUtils.getAuthenticatedStaffId();
        return ResponseEntity.ok(pharmacyService.dispensePrescriptionItem(request, userId, staffId));
    }
}
