package com.example.clinical.service;

import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.dto.request.communication.DoctorFlagResponseRequest;
import com.example.clinical.dto.response.ClinicalEntryResponse;
import com.example.clinical.exception.InvalidClinicalOperationException;
import com.example.clinical.exception.UnauthorizedClinicalOperationException;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.payload.ClinicalEntryPayload;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class DoctorNurseCommunicationService {

    private final EncounterService encounterService;
    private final ClinicalEntryService clinicalEntryService;
    private final ClinicalEntryPayloadParser payloadParser;
    private final ClinicalResponseMapper responseMapper;
    private final ObjectMapper objectMapper;

    public DoctorNurseCommunicationService(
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

    @Transactional(readOnly = true)
    public List<ClinicalEntryResponse> getFlagsForEncounter(UUID encounterId) {
        SecurityUtils.getAuthenticatedClinicalRole();

        ClinicalEncounter encounter = encounterService.getEncounter(encounterId);
        List<ClinicalEntry> flags = clinicalEntryService.getFlagsForEncounter(encounterId);

        return flags.stream()
                .map(flag -> responseMapper.toEntryResponse(flag, encounter.getPatientServiceId()))
                .toList();
    }

    @Transactional(readOnly = true)
    public ClinicalEntryResponse getFlag(UUID encounterId, UUID flagEntryId) {
        SecurityUtils.getAuthenticatedClinicalRole();

        ClinicalEncounter encounter = encounterService.getEncounter(encounterId);
        ClinicalEntry flag = clinicalEntryService.getEntry(flagEntryId);

        if (!flag.getEncounterId().equals(encounterId)) {
            throw new InvalidClinicalOperationException("Flag entry " + flagEntryId + " belongs to a different encounter");
        }
        if (flag.getEntryType() != EntryType.FLAG_FOR_DOCTOR) {
            throw new InvalidClinicalOperationException("Referenced entry " + flagEntryId + " is not of type FLAG_FOR_DOCTOR");
        }

        return responseMapper.toEntryResponse(flag, encounter.getPatientServiceId());
    }

    @Transactional
    public ClinicalEntryResponse respondToFlag(UUID encounterId, UUID flagEntryId, DoctorFlagResponseRequest request) {
        AuthorRole role = SecurityUtils.getAuthenticatedClinicalRole();
        if (role != AuthorRole.DOCTOR) {
            throw new UnauthorizedClinicalOperationException("Only DOCTOR role can respond to nurse flags");
        }

        ClinicalEncounter encounter = encounterService.getEncounter(encounterId);

        UUID targetFlagId = flagEntryId;
        if (targetFlagId == null && request != null) {
            targetFlagId = request.flagEntryId();
        }
        if (targetFlagId == null) {
            throw new InvalidClinicalOperationException("flagEntryId must not be null");
        }
        if (flagEntryId != null && request != null && request.flagEntryId() != null && !flagEntryId.equals(request.flagEntryId())) {
            throw new InvalidClinicalOperationException("Path flagEntryId " + flagEntryId + " does not match body flagEntryId " + request.flagEntryId());
        }

        ClinicalEntry flag = clinicalEntryService.getEntry(targetFlagId);
        if (!flag.getEncounterId().equals(encounterId)) {
            throw new InvalidClinicalOperationException("Flag entry " + targetFlagId + " belongs to a different encounter");
        }
        if (flag.getEntryType() != EntryType.FLAG_FOR_DOCTOR) {
            throw new InvalidClinicalOperationException("Referenced entry " + targetFlagId + " is not of type FLAG_FOR_DOCTOR");
        }

        if (request == null || !request.hasContent()) {
            throw new InvalidClinicalOperationException("Doctor response must not be blank");
        }

        EntryType type = (request.entryType() != null) ? request.entryType() : EntryType.CONSULTATION;
        if (!type.isDoctorType()) {
            throw new UnauthorizedClinicalOperationException("Role DOCTOR is not authorized to create nurse entry type " + type);
        }

        ObjectNode contentNode = buildResponseJsonNode(targetFlagId, type, request);
        ClinicalEntryPayload payload = payloadParser.parse(type, contentNode);
        ClinicalEntry created = clinicalEntryService.createEntry(encounterId, type, payload);

        return responseMapper.toEntryResponse(created, encounter.getPatientServiceId());
    }

    @Transactional(readOnly = true)
    public List<ClinicalEntryResponse> getResponsesForFlag(UUID encounterId, UUID flagEntryId) {
        SecurityUtils.getAuthenticatedClinicalRole();

        ClinicalEncounter encounter = encounterService.getEncounter(encounterId);
        ClinicalEntry flag = clinicalEntryService.getEntry(flagEntryId);

        if (!flag.getEncounterId().equals(encounterId)) {
            throw new InvalidClinicalOperationException("Flag entry " + flagEntryId + " belongs to a different encounter");
        }
        if (flag.getEntryType() != EntryType.FLAG_FOR_DOCTOR) {
            throw new InvalidClinicalOperationException("Referenced entry " + flagEntryId + " is not of type FLAG_FOR_DOCTOR");
        }

        List<ClinicalEntry> responses = clinicalEntryService.getResponsesForFlag(encounterId, flagEntryId);
        return responses.stream()
                .map(resp -> responseMapper.toEntryResponse(resp, encounter.getPatientServiceId()))
                .toList();
    }

    private ObjectNode buildResponseJsonNode(UUID flagEntryId, EntryType type, DoctorFlagResponseRequest request) {
        ObjectNode node;
        if (request.content() != null && request.content().isObject()) {
            node = ((ObjectNode) request.content()).deepCopy();
        } else {
            node = objectMapper.createObjectNode();
        }

        node.put("referencedFlagId", flagEntryId.toString());
        node.put("referencedEntryId", flagEntryId.toString());

        String responseText = request.response() != null ? request.response().trim() : null;
        if (responseText == null && request.message() != null) {
            responseText = request.message().trim();
        }
        if (responseText != null && !node.has("response")) {
            node.put("response", responseText);
        }

        if (request.instructions() != null && !node.has("instructions")) {
            node.put("instructions", request.instructions().trim());
        }

        if (request.plan() != null && !node.has("plan")) {
            node.put("plan", request.plan().trim());
        }

        if (request.notes() != null && !node.has("notes")) {
            node.put("notes", request.notes().trim());
        }

        switch (type) {
            case CONSULTATION -> {
                if (!node.has("chiefComplaint") && !node.has("reason")) {
                    node.put("reason", responseText != null ? responseText : "Response to nurse flag");
                }
            }
            case TREATMENT_PLAN -> {
                if (!node.has("plan")) {
                    node.put("plan", responseText != null ? responseText : "Treatment plan in response to nurse flag");
                }
            }
            case FOLLOW_UP -> {
                if (!node.has("instructions")) {
                    node.put("instructions", responseText != null ? responseText : "Follow-up instructions in response to nurse flag");
                }
            }
            case SOAP_NOTE -> {
                if (!node.has("subjective")) {
                    node.put("subjective", responseText != null ? responseText : "Response to nurse flag");
                }
                if (!node.has("objective")) {
                    node.put("objective", "Reviewed nurse flag " + flagEntryId);
                }
                if (!node.has("assessment")) {
                    node.put("assessment", "Clinical flag addressed");
                }
                if (!node.has("plan")) {
                    node.put("plan", request.plan() != null ? request.plan() : (responseText != null ? responseText : "Continue monitoring"));
                }
            }
            default -> {
                if (type == EntryType.FINDINGS && !node.has("clinicalFindings") && !node.has("physicalExam")) {
                    node.put("clinicalFindings", responseText != null ? responseText : "Reviewed flag findings");
                }
                if (type == EntryType.DIAGNOSIS && !node.has("diagnosis") && !node.has("primaryDiagnosis")) {
                    node.put("diagnosis", responseText != null ? responseText : "Assessment of flagged condition");
                }
            }
        }

        return node;
    }
}
