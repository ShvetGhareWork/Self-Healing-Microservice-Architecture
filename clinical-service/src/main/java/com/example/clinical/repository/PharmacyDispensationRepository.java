package com.example.clinical.repository;

import com.example.clinical.domain.entity.PharmacyDispensation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface PharmacyDispensationRepository extends JpaRepository<PharmacyDispensation, UUID> {
    Optional<PharmacyDispensation> findByPrescriptionItemId(UUID prescriptionItemId);
}
