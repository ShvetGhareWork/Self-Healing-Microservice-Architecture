package com.example.clinical.controller;

import com.example.clinical.error.GlobalExceptionHandler;
import com.example.clinical.security.IdentityJwtAuthenticationFilter;
import com.example.clinical.security.IdentityJwtVerifier;
import com.example.clinical.service.ClinicalAlertService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ClinicalAlertControllerTest {

    private static final String TEST_SECRET = "test-clinical-jwt-secret-key-at-least-32-bytes-long";

    private MockMvc mockMvc;
    private ClinicalAlertService alertService;
    private SecretKey signingKey;

    @BeforeEach
    void setUp() {
        signingKey = Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8));
        IdentityJwtVerifier jwtVerifier = new IdentityJwtVerifier(TEST_SECRET);
        IdentityJwtAuthenticationFilter jwtFilter = new IdentityJwtAuthenticationFilter(jwtVerifier);
        alertService = new ClinicalAlertService();

        mockMvc = MockMvcBuilders
                .standaloneSetup(new ClinicalAlertController(alertService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .addFilters(jwtFilter)
                .build();
    }

    @AfterEach
    void tearDown() {
        org.springframework.security.core.context.SecurityContextHolder.clearContext();
        alertService.shutdown();
    }

    private String mintToken(String userId, String staffId, List<String> roles) {
        return Jwts.builder()
                .subject(userId + "@example.test")
                .claim("userId", userId)
                .claim("staffId", staffId)
                .claim("roles", roles)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 3600_000))
                .signWith(signingKey)
                .compact();
    }

    @Test
    void recentAlertsAccessibleToDoctorAndAcknowledgeUpdatesState() throws Exception {
        var event = alertService.publishAlert(
                "CRITICAL_LAB_RESULT",
                "CRITICAL",
                java.util.UUID.randomUUID(),
                java.util.UUID.randomUUID(),
                1L,
                "CRITICAL Lab Result Verified: Potassium",
                "Serum Potassium 6.8 mmol/L",
                "PAT-2026-0001",
                "PATHOLOGIST",
                List.of("DOCTOR", "NURSE")
        );

        String doctorJwt = mintToken("101", "DOC-2026-0001", List.of("DOCTOR"));

        mockMvc.perform(get("/clinical/v1/alerts/recent")
                        .header("Authorization", "Bearer " + doctorJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].alertType").value("CRITICAL_LAB_RESULT"))
                .andExpect(jsonPath("$[0].severity").value("CRITICAL"))
                .andExpect(jsonPath("$[0].acknowledged").value(false));

        mockMvc.perform(post("/clinical/v1/alerts/" + event.alertId() + "/acknowledge")
                        .header("Authorization", "Bearer " + doctorJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.acknowledged").value(true));
    }

    @Test
    void patientRoleForbiddenFromClinicalAlerts() throws Exception {
        String patientJwt = mintToken("202", "PT-2026-0001", List.of("PATIENT"));

        mockMvc.perform(get("/clinical/v1/alerts/recent")
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isForbidden());
    }

    @Test
    void streamEndpointAcceptsAuthenticatedLabTechnician() throws Exception {
        String labJwt = mintToken("303", "LTC-2026-0001", List.of("LAB_TECHNICIAN"));

        mockMvc.perform(get("/clinical/v1/alerts/stream")
                        .header("Authorization", "Bearer " + labJwt))
                .andExpect(status().isOk());
    }
}
