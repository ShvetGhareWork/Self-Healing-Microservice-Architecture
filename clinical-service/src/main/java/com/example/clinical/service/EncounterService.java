package com.example.clinical.service;

import com.example.clinical.client.PatientServiceClient;
import com.example.clinical.domain.entity.ClinicalEncounter;
import com.example.clinical.exception.ResourceNotFoundException;
import com.example.clinical.repository.ClinicalEncounterRepository;
import com.example.clinical.security.ClinicalPrincipal;
import com.example.clinical.security.SecurityUtils;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

@Service
public class EncounterService {

    private final ClinicalEncounterRepository encounterRepository;
    private final PatientServiceClient patientServiceClient;

    public EncounterService(ClinicalEncounterRepository encounterRepository,
                            PatientServiceClient patientServiceClient) {
        this.encounterRepository = encounterRepository;
        this.patientServiceClient = patientServiceClient;
    }

    @Transactional
    public ClinicalEncounter createEncounter(Long patientServiceId, String externalReferences) {
        return createEncounter(patientServiceId, externalReferences, null);
    }

    @Transactional
    public ClinicalEncounter createEncounter(Long patientServiceId, String externalReferences, ClinicalPrincipal principal) {
        Objects.requireNonNull(patientServiceId, "patientServiceId must not be null");

        // 1. Verify patient existence in authoritative Patient Service
        patientServiceClient.verifyPatientExists(patientServiceId);

        // 2. Derive creator identity from verified principal
        Long createdByUserId;
        String createdByStaffId;

        if (principal != null) {
            try {
                createdByUserId = Long.parseLong(principal.userId());
            } catch (NumberFormatException e) {
                createdByUserId = SecurityUtils.getAuthenticatedUserId();
            }
            createdByStaffId = principal.staffId();
        } else {
            createdByUserId = SecurityUtils.getAuthenticatedUserId();
            createdByStaffId = SecurityUtils.getAuthenticatedStaffId();
        }

        // 3. Server-generated UTC timestamp
        Instant createdAt = Instant.now();

        // 4. Build and persist immutable encounter
        ClinicalEncounter encounter = new ClinicalEncounter(
                patientServiceId,
                externalReferences,
                createdByUserId,
                createdByStaffId,
                createdAt
        );

        return encounterRepository.save(encounter);
    }

    @Transactional(readOnly = true)
    public ClinicalEncounter getEncounter(UUID encounterId) {
        return encounterRepository.findById(encounterId)
                .orElseThrow(() -> new ResourceNotFoundException("Encounter not found with id: " + encounterId));
    }

    @Transactional(readOnly = true)
    public Page<ClinicalEncounter> listEncountersForPatient(Long patientServiceId, Pageable pageable) {
        Objects.requireNonNull(patientServiceId, "patientServiceId must not be null");

        Pageable effectivePageable = pageable;
        if (effectivePageable == null || effectivePageable.getSort().isUnsorted()) {
            int pageNumber = effectivePageable != null ? effectivePageable.getPageNumber() : 0;
            int pageSize = effectivePageable != null ? effectivePageable.getPageSize() : 20;
            effectivePageable = PageRequest.of(pageNumber, pageSize,
                    Sort.by(Sort.Order.desc("createdAt"), Sort.Order.asc("encounterId")));
        }

        return encounterRepository.findByPatientServiceId(patientServiceId, effectivePageable);
    }
}
