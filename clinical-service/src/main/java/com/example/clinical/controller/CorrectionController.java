package com.example.clinical.controller;

import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.dto.request.CreateCorrectionRequest;
import com.example.clinical.dto.response.ClinicalEntryResponse;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.ClinicalEntryPayloadParser;
import com.example.clinical.service.ClinicalEntryService;
import com.example.clinical.service.ClinicalResponseMapper;
import com.example.clinical.service.payload.ClinicalEntryPayload;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.UUID;

@RestController
@RequestMapping("/clinical/v1")
@Validated
public class CorrectionController {

    private final ClinicalEntryService clinicalEntryService;
    private final ClinicalEntryPayloadParser payloadParser;
    private final ClinicalResponseMapper responseMapper;

    public CorrectionController(ClinicalEntryService clinicalEntryService,
                                ClinicalEntryPayloadParser payloadParser,
                                ClinicalResponseMapper responseMapper) {
        this.clinicalEntryService = clinicalEntryService;
        this.payloadParser = payloadParser;
        this.responseMapper = responseMapper;
    }

    @PostMapping("/entries/{rootEntryId}/corrections")
    public ResponseEntity<ClinicalEntryResponse> appendCorrection(
            @PathVariable("rootEntryId") UUID rootEntryId,
            @Valid @RequestBody CreateCorrectionRequest request) {

        // Validate caller is a clinical role (DOCTOR or NURSE)
        SecurityUtils.getAuthenticatedClinicalRole();

        // 1. Resolve root entry to determine type and encounter
        ClinicalEntry rootEntry = clinicalEntryService.getEntry(rootEntryId);

        // 2. Parse replacement content according to the root entry's type
        ClinicalEntryPayload payload = payloadParser.parse(rootEntry.getEntryType(), request.getContent());

        // 3. Append correction
        ClinicalEntry correction = clinicalEntryService.appendCorrection(
                rootEntryId,
                request.getExpectedHeadEntryId(),
                request.getCorrectionReason(),
                payload
        );

        ClinicalEntryResponse response = responseMapper.toEntryResponse(correction, null);

        return ResponseEntity
                .created(URI.create("/clinical/v1/entries/" + correction.getEntryId()))
                .body(response);
    }
}
