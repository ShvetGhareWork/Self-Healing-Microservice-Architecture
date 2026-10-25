package com.example.clinical.repository;

import com.example.clinical.domain.entity.ClinicalOrder;

import java.util.UUID;

public interface ClinicalOrderRepository extends ImmutableRepository<ClinicalOrder, UUID> {
}
