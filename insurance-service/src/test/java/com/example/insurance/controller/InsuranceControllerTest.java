package com.example.insurance.controller;

import com.example.insurance.dto.InsuranceClaimDecisionDto;
import com.example.insurance.dto.InsuranceClaimRequestDto;
import com.example.insurance.entity.InsuranceClaim;
import com.example.insurance.service.InsuranceClaimService;
import com.example.insurance.service.InsuranceService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class InsuranceControllerTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        InsuranceService stubInsuranceService = new InsuranceService(null, null) {
            @Override
            public List<com.example.insurance.dto.InsuranceResponseDto> getAllInsurances() {
                return List.of();
            }
        };

        InsuranceClaimService stubClaimService = new InsuranceClaimService(null) {
            @Override
            public List<InsuranceClaim> listClaims(String status) {
                InsuranceClaim claim = new InsuranceClaim();
                claim.setId(UUID.randomUUID());
                claim.setPatientId(12L);
                claim.setPolicyNumber("POL-9988");
                claim.setProvider("Star Health");
                claim.setClaimType("PRE_AUTH");
                claim.setClaimedAmount(new BigDecimal("15000.00"));
                claim.setStatus("SUBMITTED");
                return List.of(claim);
            }

            @Override
            public InsuranceClaim submitClaim(InsuranceClaimRequestDto request) {
                InsuranceClaim claim = new InsuranceClaim();
                claim.setId(UUID.randomUUID());
                claim.setPatientId(request.patientId());
                claim.setPolicyNumber(request.policyNumber());
                claim.setProvider(request.provider());
                claim.setClaimType(request.claimType());
                claim.setClaimedAmount(request.claimedAmount());
                claim.setStatus("SUBMITTED");
                return claim;
            }

            @Override
            public InsuranceClaim settleClaim(UUID claimId, InsuranceClaimDecisionDto decision) {
                InsuranceClaim claim = new InsuranceClaim();
                claim.setId(claimId);
                claim.setPatientId(12L);
                claim.setPolicyNumber("POL-9988");
                claim.setProvider("Star Health");
                claim.setClaimType("INPATIENT_CLAIM");
                claim.setClaimedAmount(new BigDecimal("15000.00"));
                claim.setApprovedAmount(new BigDecimal("14000.00"));
                claim.setSettledAmount(decision.amount());
                claim.setStatus("SETTLED");
                return claim;
            }
        };

        mockMvc = MockMvcBuilders.standaloneSetup(new InsuranceController(stubInsuranceService, stubClaimService))
                .build();
    }

    @Test
    void listSubmitAndSettleClaims() throws Exception {
        mockMvc.perform(get("/insurance/v1/claims"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].policyNumber").value("POL-9988"))
                .andExpect(jsonPath("$[0].status").value("SUBMITTED"));

        String createBody = """
                {
                  "patientId": 12,
                  "policyNumber": "POL-9988",
                  "provider": "Star Health",
                  "claimType": "INPATIENT_CLAIM",
                  "claimedAmount": 15000.00,
                  "clinicalSummary": "Cardiac observation"
                }
                """;

        mockMvc.perform(post("/insurance/v1/claims")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SUBMITTED"));

        UUID claimId = UUID.randomUUID();
        String settleBody = """
                {
                  "amount": 14000.00,
                  "reviewerStaffId": "INS-2026-0001",
                  "reviewerNotes": "Approved and settled"
                }
                """;

        mockMvc.perform(post("/insurance/v1/claims/{claimId}/settle", claimId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(settleBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SETTLED"))
                .andExpect(jsonPath("$.settledAmount").value(14000.00));
    }
}
