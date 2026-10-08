package com.example.clinical.controller;

import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.dto.request.CreateClinicalEntryRequest;
import com.example.clinical.dto.response.ClinicalEntryResponse;
import com.example.clinical.dto.response.PageResponse;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.ClinicalEntryPayloadParser;
import com.example.clinical.service.ClinicalEntryService;
import com.example.clinical.service.ClinicalResponseMapper;
import com.example.clinical.service.EncounterService;
import com.example.clinical.service.payload.ClinicalEntryPayload;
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
public class ClinicalEntryController {

    private final ClinicalEntryService clinicalEntryService;
    private final EncounterService encounterService;
    private final ClinicalEntryPayloadParser payloadParser;
    private final ClinicalResponseMapper responseMapper;

    public ClinicalEntryController(ClinicalEntryService clinicalEntryService,
                                   EncounterService encounterService,
                                   ClinicalEntryPayloadParser payloadParser,
                                   ClinicalResponseMapper responseMapper) {
        this.clinicalEntryService = clinicalEntryService;
        this.encounterService = encounterService;
        this.payloadParser = payloadParser;
        this.responseMapper = responseMapper;
    }

    @PostMapping("/encounters/{encounterId}/entries")
    public ResponseEntity<ClinicalEntryResponse> createEntry(
            @PathVariable("encounterId") UUID encounterId,
            @Valid @RequestBody CreateClinicalEntryRequest request) {

        // Validate caller is a clinical role (DOCTOR or NURSE)
        SecurityUtils.getAuthenticatedClinicalRole();

        ClinicalEntryPayload payload = payloadParser.parse(request.getType(), request.getContent());
        ClinicalEntry created = clinicalEntryService.createEntry(encounterId, request.getType(), payload);
        ClinicalEntryResponse response = responseMapper.toEntryResponse(created, null);

        return ResponseEntity
                .created(URI.create("/clinical/v1/entries/" + created.getEntryId()))
                .body(response);
    }

    @GetMapping("/entries/{entryId}")
    public ResponseEntity<ClinicalEntryResponse> getEntry(@PathVariable("entryId") UUID entryId) {
        // Validate caller is a clinical role (DOCTOR or NURSE)
        SecurityUtils.getAuthenticatedClinicalRole();

        ClinicalEntry entry = clinicalEntryService.getEntry(entryId);
        return ResponseEntity.ok(responseMapper.toEntryResponse(entry, null));
    }

    @GetMapping("/encounters/{encounterId}/entries")
    public ResponseEntity<PageResponse<ClinicalEntryResponse>> getTimelineForEncounter(
            @PathVariable("encounterId") UUID encounterId,
            @RequestParam(name = "page", defaultValue = "0") @Min(value = 0, message = "page must be greater than or equal to 0") int page,
            @RequestParam(name = "size", defaultValue = "50") @Min(value = 1, message = "size must be at least 1") @Max(value = 100, message = "size must not exceed 100") int size) {

        // Validate caller is a clinical role (DOCTOR or NURSE)
        SecurityUtils.getAuthenticatedClinicalRole();

        // Verify encounter exists and retrieve patientServiceId
        ClinicalEncounter encounter = encounterService.getEncounter(encounterId);

        Page<ClinicalEntry> timeline = clinicalEntryService.getTimelineForEncounter(encounterId, PageRequest.of(page, size));
        return ResponseEntity.ok(responseMapper.toEntryPageResponse(timeline, encounter.getPatientServiceId()));
    }
}
