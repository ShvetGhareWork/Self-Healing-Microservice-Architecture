package com.example.clinical.repository;

import com.example.clinical.domain.entity.MedicationAdministration;

import java.util.List;
import java.util.UUID;

public interface MedicationAdministrationRepository extends ImmutableRepository<MedicationAdministration, UUID> {

    List<MedicationAdministration> findByPrescriptionItemId(UUID prescriptionItemId);
}
