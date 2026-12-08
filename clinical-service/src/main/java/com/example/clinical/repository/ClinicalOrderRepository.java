package com.example.clinical.repository;

import com.example.clinical.domain.entity.ClinicalOrder;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ClinicalOrderRepository extends ImmutableRepository<ClinicalOrder, UUID> {
    List<ClinicalOrder> findByEntryIdIn(Collection<UUID> entryIds);
}
