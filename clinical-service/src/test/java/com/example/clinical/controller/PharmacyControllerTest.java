package com.example.clinical.controller;

import com.example.clinical.dto.request.PharmacyDispenseRequest;
import com.example.clinical.dto.response.PharmacyWorklistItemResponse;
import com.example.clinical.error.GlobalExceptionHandler;
import com.example.clinical.security.IdentityJwtAuthenticationFilter;
import com.example.clinical.security.IdentityJwtVerifier;
import com.example.clinical.service.PharmacyService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PharmacyControllerTest {

    private static final String TEST_SECRET = "test-clinical-jwt-secret-key-at-least-32-bytes-long";

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        PharmacyService stubService = new PharmacyService(null, null, null, null, null, null) {
            @Override
            public List<PharmacyWorklistItemResponse> getPharmacyWorklist(String statusFilter) {
                return List.of(new PharmacyWorklistItemResponse(
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        12L,
                        "DOC-2026-0001",
                        Instant.now(),
                        "Augmentin 625 Duo Tablet",
                        "10023",
                        new BigDecimal("625"),
                        "mg",
                        "Oral",
                        "BID",
                        "5 days",
                        10023L,
                        "Augmentin 625 Duo Tablet",
                        new BigDecimal("223.00"),
                        "strip of 10 tablets",
                        false,
                        "PENDING",
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        0,
                        null
                ));
            }

            @Override
            public PharmacyWorklistItemResponse dispensePrescriptionItem(
                    PharmacyDispenseRequest request, Long userId, String staffId) {
                return new PharmacyWorklistItemResponse(
                        request.prescriptionItemId(),
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        12L,
                        "DOC-2026-0001",
                        Instant.now(),
                        "Augmentin 625 Duo Tablet",
                        "10023",
                        new BigDecimal("625"),
                        "mg",
                        "Oral",
                        "BID",
                        "5 days",
                        10023L,
                        "Augmentin 625 Duo Tablet",
                        new BigDecimal("223.00"),
                        "strip of 10 tablets",
                        false,
                        "DISPENSED",
                        UUID.randomUUID(),
                        request.quantityDispensed(),
                        request.batchNumber(),
                        staffId,
                        Instant.now(),
                        request.dispensationNotes(),
                        0,
                        null
                );
            }
        };

        IdentityJwtVerifier verifier = new IdentityJwtVerifier(TEST_SECRET);
        IdentityJwtAuthenticationFilter jwtFilter = new IdentityJwtAuthenticationFilter(verifier);
        mockMvc = MockMvcBuilders.standaloneSetup(new PharmacyController(stubService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .addFilters(jwtFilter)
                .build();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private String createToken(String role, String userId, String staffId) {
        return Jwts.builder()
                .subject(userId + "@example.test")
                .claim("userId", userId)
                .claim("staffId", staffId)
                .claim("roles", List.of(role))
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60000))
                .signWith(Keys.hmacShaKeyFor(TEST_SECRET.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }

    @Test
    void pharmacistCanFetchWorklistAndDispense() throws Exception {
        String token = createToken("PHARMACIST", "501", "PHM-2026-0001");

        mockMvc.perform(get("/clinical/v1/pharmacy/worklist")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].medicationDisplay").value("Augmentin 625 Duo Tablet"))
                .andExpect(jsonPath("$[0].dispensationStatus").value("PENDING"));

        UUID itemId = UUID.randomUUID();
        String body = """
                {
                  "prescriptionItemId": "%s",
                  "medicineCatalogId": 10023,
                  "quantityDispensed": 2,
                  "batchNumber": "BCH-2026-9911",
                  "dispensationNotes": "Verified dosage"
                }
                """.formatted(itemId);

        mockMvc.perform(post("/clinical/v1/pharmacy/dispense")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dispensationStatus").value("DISPENSED"))
                .andExpect(jsonPath("$.dispensedByStaffId").value("PHM-2026-0001"));
    }

    @Test
    void patientForbiddenFromPharmacyWorklist() throws Exception {
        String token = createToken("PATIENT", "8", "PT-2026-0001");
        mockMvc.perform(get("/clinical/v1/pharmacy/worklist")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }
}
