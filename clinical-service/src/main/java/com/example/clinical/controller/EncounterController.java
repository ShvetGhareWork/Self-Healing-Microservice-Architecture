package com.example.clinical.controller;

import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.dto.request.CreateEncounterRequest;
import com.example.clinical.dto.response.EncounterResponse;
import com.example.clinical.dto.response.PageResponse;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.ClinicalResponseMapper;
import com.example.clinical.service.EncounterService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.UUID;

@RestController
@RequestMapping("/clinical/v1")
@Validated
public class EncounterController {

    private final EncounterService encounterService;
    private final ClinicalResponseMapper responseMapper;

    public EncounterController(EncounterService encounterService,
                               ClinicalResponseMapper responseMapper) {
        this.encounterService = encounterService;
        this.responseMapper = responseMapper;
    }

    @PostMapping("/patients/{patientId}/encounters")
    public ResponseEntity<EncounterResponse> createEncounter(
            @PathVariable("patientId") @Min(value = 1, message = "patientId must be positive") Long patientId,
            @Valid @RequestBody(required = false) CreateEncounterRequest request) {

        // Validate caller is a clinical role (DOCTOR or NURSE)
        SecurityUtils.getAuthenticatedClinicalRole();

        String extRefs = null;
        if (request != null && request.getExternalReferences() != null && !request.getExternalReferences().isNull()) {
            extRefs = request.getExternalReferences().toString();
        }

        ClinicalEncounter created = encounterService.createEncounter(patientId, extRefs);
        EncounterResponse response = responseMapper.toEncounterResponse(created);

        return ResponseEntity
                .created(URI.create("/clinical/v1/encounters/" + created.getEncounterId()))
                .body(response);
    }

    @GetMapping("/patients/{patientId}/encounters")
    public ResponseEntity<PageResponse<EncounterResponse>> listEncounters(
            @PathVariable("patientId") @Min(value = 1, message = "patientId must be positive") Long patientId,
            @RequestParam(name = "page", defaultValue = "0") @Min(value = 0, message = "page must be greater than or equal to 0") int page,
            @RequestParam(name = "size", defaultValue = "20") @Min(value = 1, message = "size must be at least 1") @Max(value = 100, message = "size must not exceed 100") int size) {

        // Validate caller is a clinical role (DOCTOR or NURSE)
        SecurityUtils.getAuthenticatedClinicalRole();

        Page<ClinicalEncounter> pageResult = encounterService.listEncountersForPatient(patientId, PageRequest.of(page, size));
        return ResponseEntity.ok(responseMapper.toEncounterPageResponse(pageResult));
    }

    @GetMapping("/encounters/{encounterId}")
    public ResponseEntity<EncounterResponse> getEncounter(@PathVariable("encounterId") UUID encounterId) {
        // Validate caller is a clinical role (DOCTOR or NURSE)
        SecurityUtils.getAuthenticatedClinicalRole();

        ClinicalEncounter encounter = encounterService.getEncounter(encounterId);
        return ResponseEntity.ok(responseMapper.toEncounterResponse(encounter));
    }
}
