package com.example.clinical.repository;

import com.example.clinical.domain.entity.PrescriptionItem;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PrescriptionItemRepository extends ImmutableRepository<PrescriptionItem, UUID> {

    List<PrescriptionItem> findByPrescriptionEntryIdOrderByItemNumberAsc(UUID prescriptionEntryId);

    Optional<PrescriptionItem> findByPrescriptionEntryIdAndItemNumber(UUID prescriptionEntryId, Integer itemNumber);
}
