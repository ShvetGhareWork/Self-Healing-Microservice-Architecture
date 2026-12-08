package com.example.clinical.repository;

import com.example.clinical.domain.entity.ClinicalEncounter;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ClinicalEncounterRepository extends ImmutableRepository<ClinicalEncounter, UUID> {

    List<ClinicalEncounter> findByEncounterIdIn(Collection<UUID> encounterIds);

    Page<ClinicalEncounter> findByPatientServiceId(Long patientServiceId, Pageable pageable);

    List<ClinicalEncounter> findByPatientServiceIdOrderByCreatedAtDescEncounterIdAsc(Long patientServiceId);

    boolean existsByEncounterId(UUID encounterId);
}
