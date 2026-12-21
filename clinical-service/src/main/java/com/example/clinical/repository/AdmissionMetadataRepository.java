package com.example.clinical.repository;

import com.example.clinical.domain.entity.AdmissionMetadata;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AdmissionMetadataRepository extends JpaRepository<AdmissionMetadata, UUID> {
    Optional<AdmissionMetadata> findByEncounterId(UUID encounterId);
}
