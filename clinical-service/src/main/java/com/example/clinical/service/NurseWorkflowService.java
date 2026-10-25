package com.example.clinical.service;

import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.dto.request.nursing.NurseWorkflowRequest;
import com.example.clinical.dto.response.ClinicalEntryResponse;
import com.example.clinical.dto.response.NurseWorkflowResponse;
import com.example.clinical.exception.InvalidClinicalOperationException;
import com.example.clinical.exception.UnauthorizedClinicalOperationException;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.payload.ClinicalEntryPayload;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class NurseWorkflowService {

    private final EncounterService encounterService;
    private final ClinicalEntryService clinicalEntryService;
    private final ClinicalEntryPayloadParser payloadParser;
    private final ClinicalResponseMapper responseMapper;
    private final ObjectMapper objectMapper;

    public NurseWorkflowService(
            EncounterService encounterService,
            ClinicalEntryService clinicalEntryService,
            ClinicalEntryPayloadParser payloadParser,
            ClinicalResponseMapper responseMapper,
            ObjectMapper objectMapper) {
        this.encounterService = encounterService;
        this.clinicalEntryService = clinicalEntryService;
        this.payloadParser = payloadParser;
        this.responseMapper = responseMapper;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public NurseWorkflowResponse executeWorkflow(UUID encounterId, NurseWorkflowRequest request) {
        AuthorRole role = SecurityUtils.getAuthenticatedClinicalRole();
        if (role != AuthorRole.NURSE && role != AuthorRole.DOCTOR) {
            throw new UnauthorizedClinicalOperationException("Only clinical staff can execute bedside workflow");
        }

        if (request == null || request.isEmpty()) {
            throw new InvalidClinicalOperationException("Nursing workflow request must contain at least one clinical entry");
        }

        ClinicalEncounter encounter = encounterService.getEncounter(encounterId);
        List<ClinicalEntryResponse> recordedEntries = new ArrayList<>();

        if (request.vitals() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.VITALS, request.vitals()));
        }
        if (request.medicationAdministration() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.MEDICATION_ADMINISTRATION, request.medicationAdministration()));
        }
        if (request.nursingNote() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.NURSING_NOTE, request.nursingNote()));
        }
        if (request.fluidIo() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.FLUID_IO, request.fluidIo()));
        }
        if (request.incident() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.INCIDENT, request.incident()));
        }
        if (request.handover() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.HANDOVER, request.handover()));
        }
        if (request.flagForDoctor() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.FLAG_FOR_DOCTOR, request.flagForDoctor()));
        }

        return new NurseWorkflowResponse(
                encounterId,
                encounter.getPatientServiceId(),
                recordedEntries,
                Instant.now()
        );
    }

    private ClinicalEntryResponse recordEntry(UUID encounterId, Long patientId, EntryType type, Object contentDto) {
        var jsonNode = objectMapper.valueToTree(contentDto);
        ClinicalEntryPayload payload = payloadParser.parse(type, jsonNode);
        ClinicalEntry created = clinicalEntryService.createEntry(encounterId, type, payload);
        return responseMapper.toEntryResponse(created, patientId);
    }
}
