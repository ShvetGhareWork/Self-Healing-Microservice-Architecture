package com.example.insurance.controller;

import com.example.insurance.dto.InsuranceClaimDecisionDto;
import com.example.insurance.dto.InsuranceClaimRequestDto;
import com.example.insurance.dto.InsuranceRequestDto;
import com.example.insurance.dto.InsuranceResponseDto;
import com.example.insurance.entity.BillingAccount;
import com.example.insurance.entity.GovernmentSchemeRecord;
import com.example.insurance.entity.InsuranceClaim;
import com.example.insurance.repository.BillingAccountRepository;
import com.example.insurance.repository.GovernmentSchemeRepository;
import com.example.insurance.service.InsuranceClaimService;
import com.example.insurance.service.InsuranceService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/insurance/v1")
public class InsuranceController {

    private final InsuranceService insuranceService;
    private final InsuranceClaimService claimService;
    private final GovernmentSchemeRepository schemeRepository;
    private final BillingAccountRepository billingAccountRepository;

    public InsuranceController(InsuranceService insuranceService, InsuranceClaimService claimService) {
        this(insuranceService, claimService, null, null);
    }

    @Autowired
    public InsuranceController(InsuranceService insuranceService,
                               InsuranceClaimService claimService,
                               GovernmentSchemeRepository schemeRepository,
                               BillingAccountRepository billingAccountRepository) {
        this.insuranceService = insuranceService;
        this.claimService = claimService;
        this.schemeRepository = schemeRepository;
        this.billingAccountRepository = billingAccountRepository;
    }

    @GetMapping("/policies")
    public ResponseEntity<List<InsuranceResponseDto>> getAllPolicies() {
        return ResponseEntity.ok(insuranceService.getAllInsurances());
    }

    @GetMapping("/policies/patient/{patientId}")
    public ResponseEntity<InsuranceResponseDto> getPatientPolicy(@PathVariable("patientId") Long patientId) {
        return ResponseEntity.ok(insuranceService.getInsuranceByPatientId(patientId));
    }

    @PostMapping("/policies")
    public ResponseEntity<InsuranceResponseDto> createPolicy(@Valid @RequestBody InsuranceRequestDto request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(insuranceService.createInsurance(request));
    }

    @GetMapping("/claims")
    public ResponseEntity<List<InsuranceClaim>> listClaims(
            @RequestParam(name = "status", required = false) String status) {
        return ResponseEntity.ok(claimService.listClaims(status));
    }

    @PostMapping("/claims")
    public ResponseEntity<InsuranceClaim> submitClaim(@Valid @RequestBody InsuranceClaimRequestDto request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(claimService.submitClaim(request));
    }

    @PostMapping("/claims/{claimId}/pre-auth")
    public ResponseEntity<InsuranceClaim> approvePreAuth(
            @PathVariable("claimId") UUID claimId,
            @RequestBody(required = false) InsuranceClaimDecisionDto decision) {
        return ResponseEntity.ok(claimService.approvePreAuth(claimId, decision));
    }

    @PostMapping("/claims/{claimId}/verify")
    public ResponseEntity<InsuranceClaim> verifyClaim(
            @PathVariable("claimId") UUID claimId,
            @RequestBody(required = false) InsuranceClaimDecisionDto decision) {
        return ResponseEntity.ok(claimService.verifyClaim(claimId, decision));
    }

    @PostMapping("/claims/{claimId}/settle")
    public ResponseEntity<InsuranceClaim> settleClaim(
            @PathVariable("claimId") UUID claimId,
            @RequestBody(required = false) InsuranceClaimDecisionDto decision) {
        return ResponseEntity.ok(claimService.settleClaim(claimId, decision));
    }

    @PostMapping("/claims/{claimId}/deny")
    public ResponseEntity<InsuranceClaim> denyClaim(
            @PathVariable("claimId") UUID claimId,
            @RequestBody(required = false) InsuranceClaimDecisionDto decision) {
        return ResponseEntity.ok(claimService.denyClaim(claimId, decision));
    }

    @GetMapping("/schemes/patient/{patientId}")
    public ResponseEntity<List<GovernmentSchemeRecord>> getPatientSchemes(@PathVariable("patientId") Long patientId) {
        return ResponseEntity.ok(schemeRepository == null ? List.of() : schemeRepository.findByPatientIdOrderByCreatedAtDesc(patientId));
    }

    @PostMapping("/schemes")
    public ResponseEntity<GovernmentSchemeRecord> saveScheme(@RequestBody GovernmentSchemeRecord record) {
        return ResponseEntity.status(HttpStatus.CREATED).body(schemeRepository.save(record));
    }

    @GetMapping("/billing-accounts/patient/{patientId}")
    public ResponseEntity<List<BillingAccount>> getPatientBillingAccounts(@PathVariable("patientId") Long patientId) {
        return ResponseEntity.ok(billingAccountRepository == null ? List.of() : billingAccountRepository.findByPatientIdOrderByCreatedAtDesc(patientId));
    }

    @PostMapping("/billing-accounts")
    public ResponseEntity<BillingAccount> saveBillingAccount(@RequestBody BillingAccount account) {
        return ResponseEntity.status(HttpStatus.CREATED).body(billingAccountRepository.save(account));
    }
}
