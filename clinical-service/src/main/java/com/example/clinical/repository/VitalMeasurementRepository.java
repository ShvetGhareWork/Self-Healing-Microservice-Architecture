package com.example.clinical.repository;

import com.example.clinical.domain.entity.VitalMeasurement;

import java.util.List;
import java.util.UUID;

public interface VitalMeasurementRepository extends ImmutableRepository<VitalMeasurement, UUID> {

    List<VitalMeasurement> findByEntryIdOrderByObservedAtAscMeasurementIdAsc(UUID entryId);
}
