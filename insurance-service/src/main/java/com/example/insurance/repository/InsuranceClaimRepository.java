package com.example.insurance.repository;

import com.example.insurance.entity.InsuranceClaim;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface InsuranceClaimRepository extends JpaRepository<InsuranceClaim, UUID> {
    List<InsuranceClaim> findAllByOrderByCreatedAtDesc();
    List<InsuranceClaim> findByStatusOrderByCreatedAtDesc(String status);
    List<InsuranceClaim> findByPatientIdOrderByCreatedAtDesc(Long patientId);
}
