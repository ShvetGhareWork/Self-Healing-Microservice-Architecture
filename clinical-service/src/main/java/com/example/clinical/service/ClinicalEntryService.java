package com.example.clinical.service;

import com.example.clinical.domain.entity.ClinicalEntry;
import com.example.clinical.domain.entity.ClinicalEntryContent;
import com.example.clinical.domain.entity.ClinicalOrder;
import com.example.clinical.domain.entity.MedicationAdministration;
import com.example.clinical.domain.entity.Prescription;
import com.example.clinical.domain.entity.PrescriptionItem;
import com.example.clinical.domain.entity.VitalMeasurement;
import com.example.clinical.domain.enums.AuthorRole;
import com.example.clinical.domain.enums.EntryType;
import com.example.clinical.exception.InvalidClinicalOperationException;
import com.example.clinical.exception.LineageConflictException;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.exception.UnauthorizedClinicalOperationException;
import com.example.clinical.repository.ClinicalEncounterRepository;
import com.example.clinical.repository.ClinicalEntryContentRepository;
import com.example.clinical.repository.ClinicalEntryRepository;
import com.example.clinical.repository.ClinicalOrderRepository;
import com.example.clinical.repository.MedicationAdministrationRepository;
import com.example.clinical.repository.PrescriptionItemRepository;
import com.example.clinical.repository.PrescriptionRepository;
import com.example.clinical.repository.VitalMeasurementRepository;
import com.example.clinical.security.ClinicalPrincipal;
import com.example.clinical.security.SecurityUtils;
import com.example.clinical.service.payload.ClinicalEntryPayload;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
public class ClinicalEntryService {

    private static final Logger log = LoggerFactory.getLogger(ClinicalEntryService.class);
    private static final ObjectMapper ALERT_JSON_MAPPER = new ObjectMapper();

    private final ClinicalEncounterRepository encounterRepository;
    private final ClinicalEntryRepository entryRepository;
    private final ClinicalEntryContentRepository contentRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final PrescriptionItemRepository prescriptionItemRepository;
    private final ClinicalOrderRepository orderRepository;
    private final VitalMeasurementRepository vitalMeasurementRepository;
    private final MedicationAdministrationRepository medicationAdministrationRepository;
    private final ClinicalAlertService clinicalAlertService;

    public ClinicalEntryService(ClinicalEncounterRepository encounterRepository,
                                ClinicalEntryRepository entryRepository,
                                ClinicalEntryContentRepository contentRepository,
                                PrescriptionRepository prescriptionRepository,
                                PrescriptionItemRepository prescriptionItemRepository,
                                ClinicalOrderRepository orderRepository,
                                VitalMeasurementRepository vitalMeasurementRepository,
                                MedicationAdministrationRepository medicationAdministrationRepository) {
        this(encounterRepository, entryRepository, contentRepository, prescriptionRepository,
                prescriptionItemRepository, orderRepository, vitalMeasurementRepository,
                medicationAdministrationRepository, null);
    }

    @Autowired
    public ClinicalEntryService(ClinicalEncounterRepository encounterRepository,
                                ClinicalEntryRepository entryRepository,
                                ClinicalEntryContentRepository contentRepository,
                                PrescriptionRepository prescriptionRepository,
                                PrescriptionItemRepository prescriptionItemRepository,
                                ClinicalOrderRepository orderRepository,
                                VitalMeasurementRepository vitalMeasurementRepository,
                                MedicationAdministrationRepository medicationAdministrationRepository,
                                ClinicalAlertService clinicalAlertService) {
        this.encounterRepository = encounterRepository;
        this.entryRepository = entryRepository;
        this.contentRepository = contentRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.prescriptionItemRepository = prescriptionItemRepository;
        this.orderRepository = orderRepository;
        this.vitalMeasurementRepository = vitalMeasurementRepository;
        this.medicationAdministrationRepository = medicationAdministrationRepository;
        this.clinicalAlertService = clinicalAlertService;
    }

    /**
     * Creates and signs an original clinical entry with its atomic child payload.
     */
    @Transactional
    public ClinicalEntry createEntry(UUID encounterId, EntryType entryType, ClinicalEntryPayload payload) {
        return createEntry(encounterId, entryType, payload, null);
    }

    /**
     * Creates and signs an original clinical entry with principal context.
     */
    @Transactional
    public ClinicalEntry createEntry(UUID encounterId, EntryType entryType,
                                    ClinicalEntryPayload payload, ClinicalPrincipal principal) {
        Objects.requireNonNull(encounterId, "encounterId must not be null");
        Objects.requireNonNull(entryType, "entryType must not be null");
        Objects.requireNonNull(payload, "payload must not be null");

        // 1. Verify encounter exists
        if (!encounterRepository.existsById(encounterId)) {
            throw new ResourceNotFoundException("Encounter not found with id: " + encounterId);
        }

        // 2. Resolve actor principal and validate role matrix
        AuthorIdentity identity = resolveAuthorIdentity(principal);
        SecurityUtils.validateRoleForEntryType(identity.role(), entryType);

        // 3. Server-derived timestamps
        Instant recordedAt = Instant.now();
        Instant attestedAt = (identity.role() == AuthorRole.DOCTOR || identity.role() == AuthorRole.PATHOLOGIST) ? recordedAt : null;

        // 4. Create common immutable envelope
        ClinicalEntry entry = new ClinicalEntry(
                encounterId,
                entryType,
                identity.userId(),
                identity.staffId(),
                identity.role(),
                recordedAt,
                attestedAt,
                null,
                null,
                null
        );
        ClinicalEntry savedEntry = entryRepository.save(entry);

        // 5. Persist specialized child payload atomically
        persistChildPayload(savedEntry.getEntryId(), entryType, payload);

        // 6. Emit real-time clinical alerts for STAT orders and verified CRITICAL lab results
        emitAlertIfApplicable(savedEntry, payload);

        return savedEntry;
    }

    /**
     * Appends an immutable correction to a linear correction lineage.
     */
    @Transactional
    public ClinicalEntry appendCorrection(UUID rootEntryId,
                                           UUID expectedHeadEntryId,
                                           String correctionReason,
                                           ClinicalEntryPayload payload) {
        return appendCorrection(rootEntryId, expectedHeadEntryId, correctionReason, payload, null);
    }

    /**
     * Appends an immutable correction to a linear correction lineage with principal context.
     */
    @Transactional
    public ClinicalEntry appendCorrection(UUID rootEntryId,
                                           UUID expectedHeadEntryId,
                                           String correctionReason,
                                           ClinicalEntryPayload payload,
                                           ClinicalPrincipal principal) {
        Objects.requireNonNull(rootEntryId, "rootEntryId must not be null");
        Objects.requireNonNull(expectedHeadEntryId, "expectedHeadEntryId must not be null");
        Objects.requireNonNull(payload, "payload must not be null");

        if (correctionReason == null || correctionReason.isBlank()) {
            throw new InvalidClinicalOperationException("Correction reason must not be blank");
        }

        // 1. Verify root entry exists
        ClinicalEntry rootEntry = entryRepository.findById(rootEntryId)
                .orElseThrow(() -> new ResourceNotFoundException("Root entry not found with id: " + rootEntryId));

        if (rootEntry.isCorrection()) {
            throw new InvalidClinicalOperationException(
                    "Target entry " + rootEntryId + " is already a correction; corrections must target the original root entry"
            );
        }

        // 2. Verify expected head entry exists and belongs to the root lineage
        ClinicalEntry expectedHead = entryRepository.findById(expectedHeadEntryId)
                .orElseThrow(() -> new ResourceNotFoundException("Expected head entry not found with id: " + expectedHeadEntryId));

        if (!expectedHead.getEncounterId().equals(rootEntry.getEncounterId())) {
            throw new InvalidClinicalOperationException("Expected head entry belongs to a different encounter than root entry");
        }

        if (!expectedHeadEntryId.equals(rootEntryId)) {
            if (!rootEntryId.equals(expectedHead.getCorrectionRootEntryId())) {
                throw new LineageConflictException(
                        "Expected head entry " + expectedHeadEntryId + " does not belong to root entry " + rootEntryId
                );
            }
        }

        // 3. Stale head check: verify no subsequent correction already supersedes expectedHeadEntryId
        if (entryRepository.existsBySupersedesEntryId(expectedHeadEntryId)) {
            throw new LineageConflictException(
                    "Expected head entry " + expectedHeadEntryId + " is stale; it has already been superseded"
            );
        }

        // 4. Resolve author identity and verify same-author rule
        AuthorIdentity identity = resolveAuthorIdentity(principal);

        if (!identity.userId().equals(rootEntry.getAuthorUserId())) {
            throw new UnauthorizedClinicalOperationException(
                    "Only the original author (userId: " + rootEntry.getAuthorUserId() +
                    ") is permitted to correct this record; current actor userId: " + identity.userId()
            );
        }

        // 5. Verify role matches root entry category
        EntryType entryType = rootEntry.getEntryType();
        SecurityUtils.validateRoleForEntryType(identity.role(), entryType);

        if (identity.role() != rootEntry.getAuthorRole()) {
            throw new UnauthorizedClinicalOperationException(
                    "Correction role " + identity.role() + " does not match original author role " + rootEntry.getAuthorRole()
            );
        }

        // 6. Server-derived timestamps
        Instant recordedAt = Instant.now();
        Instant attestedAt = (identity.role() == AuthorRole.DOCTOR) ? recordedAt : null;

        // 7. Persist new immutable correction entry
        ClinicalEntry correctionEntry = new ClinicalEntry(
                rootEntry.getEncounterId(),
                entryType,
                identity.userId(),
                identity.staffId(),
                identity.role(),
                recordedAt,
                attestedAt,
                rootEntryId,
                expectedHeadEntryId,
                correctionReason.trim()
        );

        ClinicalEntry savedCorrection;
        try {
            savedCorrection = entryRepository.save(correctionEntry);
        } catch (DataIntegrityViolationException e) {
            throw new LineageConflictException("Concurrent correction detected; lineage head has moved: " + e.getMessage());
        }

        // 8. Persist specialized child payload for the correction
        persistChildPayload(savedCorrection.getEntryId(), entryType, payload);

        return savedCorrection;
    }

    @Transactional(readOnly = true)
    public ClinicalEntry getEntry(UUID entryId) {
        return entryRepository.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Clinical entry not found with id: " + entryId));
    }

    @Transactional(readOnly = true)
    public Page<ClinicalEntry> getTimelineForEncounter(UUID encounterId, Pageable pageable) {
        Objects.requireNonNull(encounterId, "encounterId must not be null");

        Pageable effectivePageable = pageable;
        if (effectivePageable == null || effectivePageable.getSort().isUnsorted()) {
            int pageNumber = effectivePageable != null ? effectivePageable.getPageNumber() : 0;
            int pageSize = effectivePageable != null ? effectivePageable.getPageSize() : 50;
            effectivePageable = PageRequest.of(pageNumber, pageSize,
                    Sort.by(Sort.Order.asc("recordedAt"), Sort.Order.asc("entryId")));
        }

        return entryRepository.findByEncounterId(encounterId, effectivePageable);
    }

    @Transactional(readOnly = true)
    public List<ClinicalEntry> getLineageForRoot(UUID rootEntryId) {
        ClinicalEntry root = getEntry(rootEntryId);
        List<ClinicalEntry> lineage = new ArrayList<>();
        lineage.add(root);
        lineage.addAll(entryRepository.findByCorrectionRootEntryIdOrderByRecordedAtAscEntryIdAsc(rootEntryId));
        return lineage;
    }

    @Transactional(readOnly = true)
    public List<ClinicalEntry> getFlagsForEncounter(UUID encounterId) {
        Objects.requireNonNull(encounterId, "encounterId must not be null");
        return entryRepository.findByEncounterIdAndEntryTypeOrderByRecordedAtAscEntryIdAsc(encounterId, EntryType.FLAG_FOR_DOCTOR);
    }

    @Transactional(readOnly = true)
    public List<ClinicalEntry> getResponsesForFlag(UUID encounterId, UUID flagEntryId) {
        Objects.requireNonNull(encounterId, "encounterId must not be null");
        Objects.requireNonNull(flagEntryId, "flagEntryId must not be null");

        List<ClinicalEntry> encounterEntries = entryRepository.findByEncounterIdOrderByRecordedAtAscEntryIdAsc(encounterId);
        List<ClinicalEntry> responses = new ArrayList<>();
        String flagIdStr = flagEntryId.toString();

        for (ClinicalEntry entry : encounterEntries) {
            if (entry.getAuthorRole() == AuthorRole.DOCTOR) {
                Optional<ClinicalEntryContent> contentOpt = contentRepository.findById(entry.getEntryId());
                if (contentOpt.isPresent()) {
                    String json = contentOpt.get().getContent();
                    if (json.contains(flagIdStr)) {
                        responses.add(entry);
                    }
                }
            }
        }
        return responses;
    }

    @Transactional(readOnly = true)
    public Optional<ClinicalEntryContent> getGenericContent(UUID entryId) {
        return contentRepository.findById(entryId);
    }

    @Transactional(readOnly = true)
    public Optional<ClinicalOrder> getClinicalOrder(UUID entryId) {
        return orderRepository.findById(entryId);
    }

    @Transactional(readOnly = true)
    public List<PrescriptionItem> getPrescriptionItems(UUID entryId) {
        return prescriptionItemRepository.findByPrescriptionEntryIdOrderByItemNumberAsc(entryId);
    }

    @Transactional(readOnly = true)
    public List<VitalMeasurement> getVitalMeasurements(UUID entryId) {
        return vitalMeasurementRepository.findByEntryIdOrderByObservedAtAscMeasurementIdAsc(entryId);
    }

    @Transactional(readOnly = true)
    public Optional<MedicationAdministration> getMedicationAdministration(UUID entryId) {
        return medicationAdministrationRepository.findById(entryId);
    }

    // ==========================================
    // Internal Helper Methods
    // ==========================================

    private AuthorIdentity resolveAuthorIdentity(ClinicalPrincipal principal) {
        if (principal != null) {
            Long userId;
            try {
                userId = Long.parseLong(principal.userId());
            } catch (NumberFormatException e) {
                userId = SecurityUtils.getAuthenticatedUserId();
            }
            String staffId = principal.staffId();
            AuthorRole role = resolveRole(principal.roles());
            return new AuthorIdentity(userId, staffId, role);
        }

        return new AuthorIdentity(
                SecurityUtils.getAuthenticatedUserId(),
                SecurityUtils.getAuthenticatedStaffId(),
                SecurityUtils.getValidatedClinicalRole()
        );
    }

    private AuthorRole resolveRole(Set<String> roles) {
        if (roles == null || roles.isEmpty()) {
            throw new UnauthorizedClinicalOperationException("No roles assigned to authenticated principal");
        }
        if (roles.contains("DOCTOR")) {
            return AuthorRole.DOCTOR;
        }
        if (roles.contains("NURSE")) {
            return AuthorRole.NURSE;
        }
        throw new UnauthorizedClinicalOperationException("Actor roles " + roles + " not permitted for clinical records");
    }

    private void persistChildPayload(UUID entryId, EntryType entryType, ClinicalEntryPayload payload) {
        switch (entryType) {
            case PRESCRIPTION -> {
                if (!(payload instanceof ClinicalEntryPayload.PrescriptionPayload rxPayload)) {
                    throw new InvalidClinicalOperationException("Payload must be PrescriptionPayload for PRESCRIPTION entry");
                }
                prescriptionRepository.save(new Prescription(entryId));
                if (rxPayload.items() != null) {
                    for (var itemCmd : rxPayload.items()) {
                        prescriptionItemRepository.save(new PrescriptionItem(
                                entryId,
                                itemCmd.itemNumber(),
                                itemCmd.medicationDisplay(),
                                itemCmd.catalogCode(),
                                itemCmd.doseValue(),
                                itemCmd.doseUnit(),
                                itemCmd.route(),
                                itemCmd.frequency(),
                                itemCmd.duration()
                        ));
                    }
                }
            }
            case LAB_ORDER, IMAGING_ORDER, PROCEDURE_ORDER -> {
                if (!(payload instanceof ClinicalEntryPayload.ClinicalOrderPayload orderPayload)) {
                    throw new InvalidClinicalOperationException("Payload must be ClinicalOrderPayload for " + entryType);
                }
                orderRepository.save(new ClinicalOrder(
                        entryId,
                        orderPayload.orderKind(),
                        orderPayload.requestedItem(),
                        orderPayload.catalogCode(),
                        orderPayload.priority(),
                        orderPayload.indication(),
                        orderPayload.details()
                ));
            }
            case VITALS -> {
                if (!(payload instanceof ClinicalEntryPayload.VitalsPayload vitalsPayload)) {
                    throw new InvalidClinicalOperationException("Payload must be VitalsPayload for VITALS entry");
                }
                if (vitalsPayload.measurements() != null) {
                    for (var measurement : vitalsPayload.measurements()) {
                        vitalMeasurementRepository.save(new VitalMeasurement(
                                entryId,
                                measurement.measurementType(),
                                measurement.numericValue(),
                                measurement.unit(),
                                measurement.observedAt()
                        ));
                    }
                }
            }
            case MEDICATION_ADMINISTRATION -> {
                if (!(payload instanceof ClinicalEntryPayload.MedicationAdministrationPayload medPayload)) {
                    throw new InvalidClinicalOperationException("Payload must be MedicationAdministrationPayload for MEDICATION_ADMINISTRATION");
                }
                medicationAdministrationRepository.save(new MedicationAdministration(
                        entryId,
                        medPayload.prescriptionItemId(),
                        medPayload.medicationDisplay(),
                        medPayload.doseValue(),
                        medPayload.doseUnit(),
                        medPayload.route(),
                        medPayload.administeredAt()
                ));
            }
            default -> {
                // Generic content entry (CONSULTATION, FINDINGS, DIAGNOSIS, SOAP_NOTE, NURSING_NOTE, FLAG_FOR_DOCTOR, etc.)
                if (!(payload instanceof ClinicalEntryPayload.GenericContentPayload genericPayload)) {
                    throw new InvalidClinicalOperationException("Payload must be GenericContentPayload for " + entryType);
                }
                contentRepository.save(new ClinicalEntryContent(entryId, genericPayload.jsonContent()));
            }
        }
    }

    private void emitAlertIfApplicable(ClinicalEntry savedEntry, ClinicalEntryPayload payload) {
        if (clinicalAlertService == null) {
            return;
        }
        try {
            EntryType entryType = savedEntry.getEntryType();
            Long patientId = encounterRepository.findById(savedEntry.getEncounterId())
                    .map(enc -> enc.getPatientServiceId())
                    .orElse(null);

            if ((entryType == EntryType.LAB_ORDER
                    || entryType == EntryType.IMAGING_ORDER
                    || entryType == EntryType.PROCEDURE_ORDER)
                    && payload instanceof ClinicalEntryPayload.ClinicalOrderPayload orderPayload
                    && "STAT".equalsIgnoreCase(orderPayload.priority())) {
                String summary = (orderPayload.indication() != null && !orderPayload.indication().isBlank())
                        ? orderPayload.indication()
                        : "Immediate STAT diagnostic/clinical execution requested.";
                clinicalAlertService.publishAlert(
                        "STAT_ORDER_DISPATCHED",
                        "STAT",
                        savedEntry.getEncounterId(),
                        savedEntry.getEntryId(),
                        patientId,
                        "STAT Order Dispatched: " + orderPayload.requestedItem(),
                        summary,
                        savedEntry.getAuthorStaffId(),
                        savedEntry.getAuthorRole().name(),
                        List.of("LAB_TECHNICIAN", "PATHOLOGIST", "NURSE", "DOCTOR")
                );
                return;
            }

            if (entryType == EntryType.PATHOLOGY_REPORT
                    && payload instanceof ClinicalEntryPayload.GenericContentPayload genericPayload) {
                JsonNode pathNode = parseJsonQuietly(genericPayload.jsonContent());
                if (isCriticalPathologyReport(savedEntry.getEncounterId(), pathNode)) {
                    String testName = pathNode != null && pathNode.hasNonNull("testName")
                            ? pathNode.get("testName").asText()
                            : "Diagnostic Lab Result";
                    String impression = pathNode != null && pathNode.hasNonNull("impression")
                            ? pathNode.get("impression").asText()
                            : "Pathologist verified a CRITICAL diagnostic result requiring immediate clinical review.";
                    clinicalAlertService.publishAlert(
                            "CRITICAL_LAB_RESULT",
                            "CRITICAL",
                            savedEntry.getEncounterId(),
                            savedEntry.getEntryId(),
                            patientId,
                            "CRITICAL Lab Result Verified: " + testName,
                            impression,
                            savedEntry.getAuthorStaffId(),
                            savedEntry.getAuthorRole().name(),
                            List.of("DOCTOR", "NURSE", "PATHOLOGIST")
                    );
                }
            }
        } catch (Exception ex) {
            log.warn("Failed to emit clinical alert for entryId={}: {}", savedEntry.getEntryId(), ex.getMessage());
        }
    }

    private JsonNode parseJsonQuietly(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) {
            return null;
        }
        try {
            return ALERT_JSON_MAPPER.readTree(rawJson);
        } catch (Exception ex) {
            return null;
        }
    }

    private boolean isCriticalPathologyReport(UUID encounterId, JsonNode pathNode) {
        if (pathNode != null) {
            if (pathNode.path("hasCriticalValue").asBoolean(false)
                    || pathNode.path("criticalAlert").asBoolean(false)
                    || pathNode.path("critical").asBoolean(false)) {
                return true;
            }
        }
        String orderEntryIdText = pathNode != null && pathNode.hasNonNull("orderEntryId")
                ? pathNode.get("orderEntryId").asText()
                : null;
        if (orderEntryIdText == null || orderEntryIdText.isBlank()) {
            return false;
        }
        List<ClinicalEntry> labResults = entryRepository
                .findByEncounterIdAndEntryTypeOrderByRecordedAtAscEntryIdAsc(encounterId, EntryType.LAB_RESULT);
        for (ClinicalEntry labResult : labResults) {
            Optional<ClinicalEntryContent> contentOpt = contentRepository.findById(labResult.getEntryId());
            if (contentOpt.isEmpty()) {
                continue;
            }
            JsonNode resNode = parseJsonQuietly(contentOpt.get().getContent());
            if (resNode == null) {
                continue;
            }
            String linkedOrderId = resNode.hasNonNull("orderEntryId") ? resNode.get("orderEntryId").asText() : "";
            if (!orderEntryIdText.equals(linkedOrderId)) {
                continue;
            }
            if (resNode.path("hasCriticalValue").asBoolean(false)) {
                return true;
            }
            JsonNode resultsArr = resNode.get("results");
            if (resultsArr != null && resultsArr.isArray()) {
                for (JsonNode row : resultsArr) {
                    if ("CRITICAL".equalsIgnoreCase(row.path("abnormalFlag").asText(""))) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    private record AuthorIdentity(Long userId, String staffId, AuthorRole role) {}
}
