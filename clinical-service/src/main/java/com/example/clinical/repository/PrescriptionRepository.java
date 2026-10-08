package com.example.clinical.repository;

import com.example.clinical.domain.entity.Prescription;

import java.util.UUID;

public interface PrescriptionRepository extends ImmutableRepository<Prescription, UUID> {
}
