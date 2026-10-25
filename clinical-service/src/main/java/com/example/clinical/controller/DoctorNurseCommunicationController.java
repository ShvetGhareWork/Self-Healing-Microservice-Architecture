package com.example.clinical.controller;

import com.example.clinical.dto.request.communication.DoctorFlagResponseRequest;
import com.example.clinical.dto.response.ClinicalEntryResponse;
import com.example.clinical.service.DoctorNurseCommunicationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URI;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/clinical/v1/encounters/{encounterId}")
public class DoctorNurseCommunicationController {

    private final DoctorNurseCommunicationService communicationService;

    public DoctorNurseCommunicationController(DoctorNurseCommunicationService communicationService) {
        this.communicationService = communicationService;
    }

    @GetMapping(value = {"/flags", "/communication/flags", "/flags-for-doctor"})
    public ResponseEntity<List<ClinicalEntryResponse>> getFlagsForEncounter(
            @PathVariable("encounterId") UUID encounterId) {
        List<ClinicalEntryResponse> flags = communicationService.getFlagsForEncounter(encounterId);
        return ResponseEntity.ok(flags);
    }

    @GetMapping(value = {"/flags/{flagEntryId}", "/communication/flags/{flagEntryId}"})
    public ResponseEntity<ClinicalEntryResponse> getFlag(
            @PathVariable("encounterId") UUID encounterId,
            @PathVariable("flagEntryId") UUID flagEntryId) {
        ClinicalEntryResponse flag = communicationService.getFlag(encounterId, flagEntryId);
        return ResponseEntity.ok(flag);
    }

    @PostMapping(value = {
            "/flags/{flagEntryId}/response",
            "/flags/{flagEntryId}/responses",
            "/communication/flags/{flagEntryId}/response",
            "/communication/flags/{flagEntryId}/responses"
    })
    public ResponseEntity<ClinicalEntryResponse> respondToFlagWithPathVariable(
            @PathVariable("encounterId") UUID encounterId,
            @PathVariable("flagEntryId") UUID flagEntryId,
            @Valid @RequestBody DoctorFlagResponseRequest request) {
        ClinicalEntryResponse response = communicationService.respondToFlag(encounterId, flagEntryId, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .location(URI.create("/clinical/v1/entries/" + response.entryId()))
                .body(response);
    }

    @PostMapping(value = {
            "/doctor-response",
            "/communication/response",
            "/flags/response"
    })
    public ResponseEntity<ClinicalEntryResponse> respondToFlagWithBody(
            @PathVariable("encounterId") UUID encounterId,
            @Valid @RequestBody DoctorFlagResponseRequest request) {
        ClinicalEntryResponse response = communicationService.respondToFlag(encounterId, null, request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .location(URI.create("/clinical/v1/entries/" + response.entryId()))
                .body(response);
    }

    @GetMapping(value = {
            "/flags/{flagEntryId}/responses",
            "/communication/flags/{flagEntryId}/responses"
    })
    public ResponseEntity<List<ClinicalEntryResponse>> getResponsesForFlag(
            @PathVariable("encounterId") UUID encounterId,
            @PathVariable("flagEntryId") UUID flagEntryId) {
        List<ClinicalEntryResponse> responses = communicationService.getResponsesForFlag(encounterId, flagEntryId);
        return ResponseEntity.ok(responses);
    }
}
