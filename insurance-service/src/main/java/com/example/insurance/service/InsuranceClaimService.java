package com.example.insurance.service;

import com.example.insurance.dto.InsuranceClaimDecisionDto;
import com.example.insurance.dto.InsuranceClaimRequestDto;
import com.example.insurance.entity.InsuranceClaim;
import com.example.insurance.repository.InsuranceClaimRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
public class InsuranceClaimService {

    private final InsuranceClaimRepository claimRepository;

    public InsuranceClaimService(InsuranceClaimRepository claimRepository) {
        this.claimRepository = claimRepository;
    }

    @Transactional(readOnly = true)
    public List<InsuranceClaim> listClaims(String status) {
        if (status != null && !status.isBlank()) {
            return claimRepository.findByStatusOrderByCreatedAtDesc(status.trim().toUpperCase());
        }
        return claimRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public InsuranceClaim submitClaim(InsuranceClaimRequestDto request) {
        InsuranceClaim claim = new InsuranceClaim();
        claim.setPatientId(request.patientId());
        claim.setPolicyNumber(request.policyNumber().trim());
        claim.setProvider(request.provider().trim());
        claim.setClaimType(request.claimType().trim().toUpperCase());
        claim.setClaimedAmount(request.claimedAmount());
        claim.setApprovedAmount(BigDecimal.ZERO);
        claim.setSettledAmount(BigDecimal.ZERO);
        claim.setStatus("SUBMITTED");
        claim.setClinicalSummary(request.clinicalSummary());
        return claimRepository.save(claim);
    }

    @Transactional
    public InsuranceClaim approvePreAuth(UUID claimId, InsuranceClaimDecisionDto decision) {
        InsuranceClaim claim = getClaim(claimId);
        BigDecimal approved = decision != null && decision.amount() != null
                ? decision.amount()
                : claim.getClaimedAmount();
        claim.setApprovedAmount(approved);
        claim.setStatus("PRE_AUTH_APPROVED");
        applyReviewer(claim, decision);
        return claimRepository.save(claim);
    }

    @Transactional
    public InsuranceClaim verifyClaim(UUID claimId, InsuranceClaimDecisionDto decision) {
        InsuranceClaim claim = getClaim(claimId);
        if (decision != null && decision.amount() != null) {
            claim.setApprovedAmount(decision.amount());
        } else if (claim.getApprovedAmount() == null || claim.getApprovedAmount().compareTo(BigDecimal.ZERO) == 0) {
            claim.setApprovedAmount(claim.getClaimedAmount());
        }
        claim.setStatus("VERIFIED");
        applyReviewer(claim, decision);
        return claimRepository.save(claim);
    }

    @Transactional
    public InsuranceClaim settleClaim(UUID claimId, InsuranceClaimDecisionDto decision) {
        InsuranceClaim claim = getClaim(claimId);
        BigDecimal fallback = (claim.getApprovedAmount() != null && claim.getApprovedAmount().compareTo(BigDecimal.ZERO) > 0)
                ? claim.getApprovedAmount()
                : claim.getClaimedAmount();
        BigDecimal settled = decision != null && decision.amount() != null ? decision.amount() : fallback;
        claim.setApprovedAmount(fallback);
        claim.setSettledAmount(settled);
        claim.setStatus("SETTLED");
        applyReviewer(claim, decision);
        return claimRepository.save(claim);
    }

    @Transactional
    public InsuranceClaim denyClaim(UUID claimId, InsuranceClaimDecisionDto decision) {
        InsuranceClaim claim = getClaim(claimId);
        claim.setApprovedAmount(BigDecimal.ZERO);
        claim.setSettledAmount(BigDecimal.ZERO);
        claim.setStatus("DENIED");
        applyReviewer(claim, decision);
        return claimRepository.save(claim);
    }

    private InsuranceClaim getClaim(UUID claimId) {
        return claimRepository.findById(claimId)
                .orElseThrow(() -> new EntityNotFoundException("Insurance claim not found: " + claimId));
    }

    private void applyReviewer(InsuranceClaim claim, InsuranceClaimDecisionDto decision) {
        if (decision == null) {
            return;
        }
        if (decision.reviewerStaffId() != null && !decision.reviewerStaffId().isBlank()) {
            claim.setReviewerStaffId(decision.reviewerStaffId().trim());
        }
        if (decision.reviewerNotes() != null && !decision.reviewerNotes().isBlank()) {
            claim.setReviewerNotes(decision.reviewerNotes().trim());
        }
    }
}
