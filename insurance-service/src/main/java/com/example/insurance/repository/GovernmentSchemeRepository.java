package com.example.insurance.repository;

import com.example.insurance.entity.GovernmentSchemeRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface GovernmentSchemeRepository extends JpaRepository<GovernmentSchemeRecord, UUID> {
    List<GovernmentSchemeRecord> findByPatientIdOrderByCreatedAtDesc(Long patientId);
}
