package com.example.clinical.controller;

import com.example.clinical.domain.entity.DiagnosticReportDocument;
import com.example.clinical.dto.response.AuthorResponse;
import com.example.clinical.dto.response.DiagnosticPdfUploadResponse;
import com.example.clinical.dto.response.DiagnosticWorklistItemResponse;
import com.example.clinical.error.GlobalExceptionHandler;
import com.example.clinical.security.IdentityJwtAuthenticationFilter;
import com.example.clinical.security.IdentityJwtVerifier;
import com.example.clinical.service.LabDiagnosticsService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class LabDiagnosticsControllerTest {

    private static final String TEST_SECRET = "clinical-context-test-secret-with-more-than-32-bytes-and-64-bit-padding";

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        LabDiagnosticsService stubService = new LabDiagnosticsService(null, null, null, null, null, null, null, null) {
            @Override
            public List<DiagnosticWorklistItemResponse> getDiagnosticWorklist(
                    String orderKindFilter, String statusFilter, String priorityFilter) {
                return List.of(new DiagnosticWorklistItemResponse(
                        UUID.randomUUID(), UUID.randomUUID(), 1L, "LAB_ORDER", "LAB",
                        "CBC", "CBC-01", "STAT", "Rule out anemia", "ORDERED", Instant.now(),
                        new AuthorResponse(10L, "DOC-01", "DOCTOR"),
                        null, null, null, null, null, null
                ));
            }

            @Override
            public DiagnosticPdfUploadResponse uploadAndExtractDocument(UUID orderEntryId, MultipartFile file) {
                return new DiagnosticPdfUploadResponse(
                        UUID.randomUUID(), orderEntryId, "CBC.pdf", 1024L, "PDF_PARSER_FALLBACK",
                        "Normal blood count.", "Normal CBC.",
                        List.of(new DiagnosticPdfUploadResponse.ExtractedAnalyteDto(
                                "Hemoglobin", "14.2", "g/dL", "12.0 - 17.5", "NORMAL"
                        ))
                );
            }

            @Override
            public DiagnosticReportDocument getDocument(UUID documentId) {
                byte[] pdfBytes = "%PDF-1.4 test".getBytes();
                return new DiagnosticReportDocument(
                        UUID.randomUUID(), UUID.randomUUID(), "report.pdf",
                        MediaType.APPLICATION_PDF_VALUE, pdfBytes.length, pdfBytes,
                        401L, "LTC-01", Instant.now()
                );
            }
        };

        IdentityJwtVerifier verifier = new IdentityJwtVerifier(TEST_SECRET);
        IdentityJwtAuthenticationFilter jwtFilter = new IdentityJwtAuthenticationFilter(verifier);

        mockMvc = MockMvcBuilders.standaloneSetup(new LabDiagnosticsController(stubService))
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
    @DisplayName("GET /clinical/v1/diagnostics/worklist returns 200 for LAB_TECHNICIAN")
    void worklistAllowedForLabTech() throws Exception {
        mockMvc.perform(get("/clinical/v1/diagnostics/worklist")
                        .header("Authorization", "Bearer " + createToken("LAB_TECHNICIAN", "401", "LTC-01")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].requestedItem").value("CBC"))
                .andExpect(jsonPath("$[0].priority").value("STAT"));
    }

    @Test
    @DisplayName("GET /clinical/v1/diagnostics/worklist rejects PATIENT role with 403")
    void worklistForbiddenForPatient() throws Exception {
        mockMvc.perform(get("/clinical/v1/diagnostics/worklist")
                        .header("Authorization", "Bearer " + createToken("PATIENT", "8", "PT-2026-0001")))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GET /clinical/v1/diagnostics/worklist rejects unauthenticated requests with 403/401")
    void worklistUnauthorizedWithoutToken() throws Exception {
        mockMvc.perform(get("/clinical/v1/diagnostics/worklist"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("POST /clinical/v1/diagnostics/orders/{id}/document uploads PDF and returns extracted analytes")
    void uploadDocumentSuccess() throws Exception {
        UUID orderId = UUID.randomUUID();
        MockMultipartFile file = new MockMultipartFile(
                "file", "CBC.pdf", MediaType.APPLICATION_PDF_VALUE, "%PDF-1.4 sample".getBytes()
        );

        mockMvc.perform(multipart("/clinical/v1/diagnostics/orders/{orderEntryId}/document", orderId)
                        .file(file)
                        .header("Authorization", "Bearer " + createToken("LAB_TECHNICIAN", "401", "LTC-01")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fileName").value("CBC.pdf"))
                .andExpect(jsonPath("$.analytes[0].parameter").value("Hemoglobin"));
    }

    @Test
    @DisplayName("GET /clinical/v1/diagnostics/documents/{id} streams PDF bytes for PATIENT")
    void streamDocumentAllowedForPatient() throws Exception {
        UUID docId = UUID.randomUUID();
        mockMvc.perform(get("/clinical/v1/diagnostics/documents/{documentId}", docId)
                        .header("Authorization", "Bearer " + createToken("PATIENT", "8", "PT-2026-0001")))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Content-Disposition", "inline; filename=\"report.pdf\""));
    }
}
