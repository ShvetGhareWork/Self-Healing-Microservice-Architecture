package com.example.insurance.repository;

import com.example.insurance.entity.BillingAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BillingAccountRepository extends JpaRepository<BillingAccount, UUID> {
    List<BillingAccount> findByPatientIdOrderByCreatedAtDesc(Long patientId);
}
