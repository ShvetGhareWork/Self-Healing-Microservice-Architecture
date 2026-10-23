package com.example.clinical.service;

import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.dto.request.consultation.DoctorConsultationWorkflowRequest;
import com.example.clinical.dto.response.ClinicalEntryResponse;
import com.example.clinical.dto.response.DoctorConsultationWorkflowResponse;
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
public class DoctorConsultationWorkflowService {

    private final EncounterService encounterService;
    private final ClinicalEntryService clinicalEntryService;
    private final ClinicalEntryPayloadParser payloadParser;
    private final ClinicalResponseMapper responseMapper;
    private final ObjectMapper objectMapper;

    public DoctorConsultationWorkflowService(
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
    public DoctorConsultationWorkflowResponse executeWorkflow(UUID encounterId, DoctorConsultationWorkflowRequest request) {
        AuthorRole role = SecurityUtils.getAuthenticatedClinicalRole();
        if (role != AuthorRole.DOCTOR) {
            throw new UnauthorizedClinicalOperationException("Only DOCTOR role can execute consultation workflow");
        }

        if (request == null || request.isEmpty()) {
            throw new InvalidClinicalOperationException("Consultation workflow request must contain at least one clinical entry");
        }

        ClinicalEncounter encounter = encounterService.getEncounter(encounterId);
        List<ClinicalEntryResponse> recordedEntries = new ArrayList<>();

        // Controlled sequence:
        // CONSULTATION -> FINDINGS -> DIAGNOSIS -> DIFFERENTIAL -> TREATMENT_PLAN -> SOAP_NOTE -> FOLLOW_UP

        if (request.consultation() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.CONSULTATION, request.consultation()));
        }
        if (request.findings() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.FINDINGS, request.findings()));
        }
        if (request.diagnosis() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.DIAGNOSIS, request.diagnosis()));
        }
        if (request.differential() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.DIFFERENTIAL, request.differential()));
        }
        if (request.treatmentPlan() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.TREATMENT_PLAN, request.treatmentPlan()));
        }
        if (request.soapNote() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.SOAP_NOTE, request.soapNote()));
        }
        if (request.followUp() != null) {
            recordedEntries.add(recordEntry(encounterId, encounter.getPatientServiceId(), EntryType.FOLLOW_UP, request.followUp()));
        }

        return new DoctorConsultationWorkflowResponse(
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
